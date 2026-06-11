import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { MaterialIcon } from "../../components/admin/adminShared";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Select from "../../components/ui/Select";
import Toast from "../../components/ui/Toast";
import {
  CONTENT_FIT_OPTIONS,
  GAP_BETWEEN_SCREENS,
  MOVE_DIRECTIONS,
  SCREEN_PREVIEW_FLOOR_WIDTH,
  SCREEN_PREVIEW_MAX_WIDTH,
  WORKSPACE_EDGE_PADDING,
  WORKSPACE_HEADER_OFFSET,
  WORKSPACE_MIN_HEIGHT,
  WORKSPACE_VISIBLE_MIN_HEIGHT,
  compareOutputName,
  formatDate,
  getBoardBounds,
  getCellFromLayout,
  getContentTargetLabels,
  getDefaultFitModeForContentType,
  getDefaultFitModeForMedia,
  getDetectedScreens,
  getDirectionFromDrag,
  getLayoutFromCell,
  getOrientationFromDimensions,
  getObjectFitClass,
  getOrientationLabel,
  getScreenVisualOrientation,
  getToastTone,
  moveScreenInLayout,
  normalizeDraftLayoutToBase,
  normalizeScreenLayout,
  type ContentFitMode,
  type DraftScreenLayout,
  type MediaDimensions,
  type MediaOrientation,
  type MoveDirection,
  type ScreenDragGesture,
  type ScreenDragState,
} from "../../features/devices/deviceContentLayout";
import DeviceBlockedState from "../../features/devices/components/DeviceBlockedState";
import DeviceHardwareStatusPanel from "../../features/devices/components/DeviceHardwareStatusPanel";
import {
  getDevice,
  getMyDevice,
  getDeviceTvLiveEditorState,
  getMyDeviceTvLiveEditorState,
  updateDeviceContent,
  publishDeviceTvLive,
  saveDeviceTvLiveDraft,
  saveMyDeviceTvLiveDraft,
  discardDeviceTvLiveDraft,
  discardMyDeviceTvLiveDraft,
  updateDeviceScreen,
  updateDeviceScreensLayout,
  updateDeviceScreensOrder,
  updateMyDeviceContent,
  publishMyDeviceTvLive,
  updateMyDeviceScreen,
  updateMyDeviceScreensLayout,
  updateMyDeviceScreensOrder,
  type DeviceTvLiveEditorState,
  type PublishDeviceTvLivePayload,
  type TvLivePlaylistItemPayload,
} from "../../features/devices/deviceApi";
import { getBusinessModelLabel, getModeLabel } from "../../features/devices/agentUi";
import type { DeviceDetail, DeviceScreen, TvOverlayPosition, TvOverlayVisibilityMode } from "../../features/devices/types";
import { listMedia, uploadMedia } from "../../features/media/mediaApi";
import type { MediaItem } from "../../features/media/types";

type TvFormState = {
  input_source: string;
  input_width: number;
  input_height: number;
  input_framerate: number;
  overlay_enabled: boolean;
  overlay_position: TvOverlayPosition;
  overlay_size_percent: 20 | 25;
  overlay_left_percent: number;
  overlay_bottom_percent: number;
  visibility_mode: TvOverlayVisibilityMode;
  visible_seconds: number;
  hidden_seconds: number;
  transition_seconds: number;
  overlay_playlist_enabled: boolean;
  overlay_playlist_items: TvLivePlaylistItemPayload[];
};

const defaultTvForm: TvFormState = {
  input_source: "hdmi_capture_1",
  input_width: 1280,
  input_height: 720,
  input_framerate: 30,
  overlay_enabled: false,
  overlay_position: "bottom",
  overlay_size_percent: 25,
  overlay_left_percent: 20,
  overlay_bottom_percent: 25,
  visibility_mode: "permanent",
  visible_seconds: 120,
  hidden_seconds: 30,
  transition_seconds: 1,
  overlay_playlist_enabled: false,
  overlay_playlist_items: [],
};

function normalizeTvForm(input: Record<string, unknown> | null | undefined, captureSource?: string): TvFormState {
  const playlistItems = Array.isArray(input?.overlay_playlist_items)
    ? input.overlay_playlist_items.map((item, index) => {
        const value = item as Partial<TvLivePlaylistItemPayload> & { overlay_size_percent?: number };
        return {
          id: value.id || `playlist-${index + 1}`,
          position: value.position || "bottom",
          overlay_size_percent: value.overlay_size_percent === 20 ? 20 : 25,
          overlay_left_percent: Number(value.overlay_left_percent || 20),
          overlay_bottom_percent: Number(value.overlay_bottom_percent || 25),
          content_type: value.content_type || "image",
          content_url: value.content_url || "",
          content_name: value.content_name || "",
          fit_mode: value.fit_mode || "contain",
          duration_seconds: Number(value.duration_seconds || 15),
        } satisfies TvLivePlaylistItemPayload;
      })
    : [];

  return {
    ...defaultTvForm,
    ...input,
    input_source: typeof input?.input_source === "string" && input.input_source ? input.input_source : captureSource || defaultTvForm.input_source,
    overlay_size_percent: input?.overlay_size_percent === 20 ? 20 : 25,
    overlay_playlist_enabled: Boolean(input?.overlay_playlist_enabled),
    overlay_playlist_items: playlistItems,
  };
}

function normalizeTvLivePayloadForCompare(payload: PublishDeviceTvLivePayload): PublishDeviceTvLivePayload {
  const tvConfig = normalizeTvForm(payload.tv_config as unknown as Record<string, unknown>);
  const content = tvConfig.overlay_enabled && !tvConfig.overlay_playlist_enabled && payload.content
    ? {
        target_key: "overlay",
        content_type: payload.content.content_type,
        content_url: payload.content.content_url,
        content_name: payload.content.content_name || "",
        fit_mode: payload.content.fit_mode || (payload.content.content_type === "image" ? "contain" : "cover"),
      }
    : null;

  return {
    tv_config: tvConfig,
    content,
  };
}

type DeviceContentPageProps = {
  scope?: "admin" | "client";
};

export default function DeviceContentPage({ scope = "admin" }: DeviceContentPageProps) {
  const navigate = useNavigate();
  const { deviceId = "" } = useParams();
  const [searchParams] = useSearchParams();
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const screenDragGestureRef = useRef<ScreenDragGesture | null>(null);
  const [tvLivePreviewElement, setTvLivePreviewElement] = useState<HTMLDivElement | null>(null);
  const [workspaceWidth, setWorkspaceWidth] = useState(0);
  const [tvLivePreviewHeight, setTvLivePreviewHeight] = useState(0);
  const [device, setDevice] = useState<DeviceDetail | null>(null);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [selectedTargetKey, setSelectedTargetKey] = useState("");
  const [draftContentByTarget, setDraftContentByTarget] = useState<Record<string, string>>({});
  const [draftFitModeByTarget, setDraftFitModeByTarget] = useState<Record<string, ContentFitMode>>({});
  const [draftScreenLayout, setDraftScreenLayout] = useState<DraftScreenLayout>({});
  const [isEditingDistribution, setIsEditingDistribution] = useState(false);
  const [hasPendingLayoutSave, setHasPendingLayoutSave] = useState(false);

  useEffect(() => {
    const element = workspaceRef.current;
    if (!element) return;

    const updateWidth = () => setWorkspaceWidth(element.clientWidth);
    updateWidth();

    const observer = new ResizeObserver(updateWidth);
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!tvLivePreviewElement) return;

    const updateHeight = () => setTvLivePreviewHeight(tvLivePreviewElement.offsetHeight);
    updateHeight();

    const observer = new ResizeObserver(updateHeight);
    observer.observe(tvLivePreviewElement);

    return () => observer.disconnect();
  }, [tvLivePreviewElement]);
  const [favoriteMediaUrls, setFavoriteMediaUrls] = useState<string[]>([]);
  const [mediaDimensionsByUrl, setMediaDimensionsByUrl] = useState<Record<string, MediaDimensions>>({});
  const [tvForm, setTvForm] = useState<TvFormState>(defaultTvForm);
  const [tvLiveEditorState, setTvLiveEditorState] = useState<DeviceTvLiveEditorState | null>(null);
  const [selectedPlaylistItemId, setSelectedPlaylistItemId] = useState("");
  const [isAddingPlaylistItem, setIsAddingPlaylistItem] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [isStatusLeaving, setIsStatusLeaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [screenDragState, setScreenDragState] = useState<ScreenDragState | null>(null);
  const [galleryTab, setGalleryTab] = useState<"favorites" | "images" | "videos">("images");
  const [isTransmitting, setIsTransmitting] = useState(false);
  const [draftWallOrder, setDraftWallOrder] = useState<string[]>([]);
  const [selectedSwapIndex, setSelectedSwapIndex] = useState<number | null>(null);

  const decodedDeviceId = decodeURIComponent(deviceId);
  const isClientScope = scope === "client";
  const readDevice = isClientScope ? getMyDevice : getDevice;
  const readTvLiveEditorState = isClientScope ? getMyDeviceTvLiveEditorState : getDeviceTvLiveEditorState;
  const saveDeviceContent = isClientScope ? updateMyDeviceContent : updateDeviceContent;
  const saveDeviceScreen = isClientScope ? updateMyDeviceScreen : updateDeviceScreen;
  const saveDeviceScreensLayout = isClientScope ? updateMyDeviceScreensLayout : updateDeviceScreensLayout;
  const saveDeviceScreensOrder = isClientScope ? updateMyDeviceScreensOrder : updateDeviceScreensOrder;
  const publishDeviceTvLiveConfig = isClientScope ? publishMyDeviceTvLive : publishDeviceTvLive;
  const saveTvLiveDraftRequest = isClientScope ? saveMyDeviceTvLiveDraft : saveDeviceTvLiveDraft;
  const discardTvLiveDraftRequest = isClientScope ? discardMyDeviceTvLiveDraft : discardDeviceTvLiveDraft;
  const backPath = isClientScope ? "/client/locations" : "/admin/players";
  const backLabel = isClientScope ? "Volver a Mis sedes" : "Volver a Agentes";
  const returnToScreens = searchParams.get("from") === "screens";
  const screensPath = isClientScope ? "/client/locations" : `/admin/screens?deviceId=${encodeURIComponent(decodedDeviceId)}`;
  const screensLabel = isClientScope ? "Volver a Mis sedes" : "Volver a Pantallas";
  const detectedScreens = useMemo(() => (device ? getDetectedScreens(device) : []), [device]);
  const missingScreens = useMemo(() => device?.screens.filter((screen) => screen.is_detected === false) ?? [], [device]);
  const bounds = useMemo(() => getBoardBounds(detectedScreens), [detectedScreens]);
  const contentTargets = useMemo(() => (device ? getContentTargetLabels(device) : []), [device]);
  const missingScreensWithContent = useMemo(() => {
    if (!device) return [];
    const assignedTargets = new Set(device.content_assignments.map((assignment) => assignment.target_key));
    return missingScreens.filter((screen) => assignedTargets.has(screen.output_name));
  }, [device, missingScreens]);
  const configuredCapture = useMemo(() => {
    if (!device?.tv_config?.input_source) return null;
    return device.capture_devices.find((captureDevice) => captureDevice.capture_id === device.tv_config?.input_source) ?? null;
  }, [device]);
  async function refresh() {
    if (!decodedDeviceId) return;
    setIsLoading(true);
    try {
      const [nextDevice, nextMedia] = await Promise.all([readDevice(decodedDeviceId), listMedia()]);
      setDevice(nextDevice);
      setMediaItems(nextMedia);
      if (nextDevice?.mode === "tv_live") {
        setTvLiveEditorState(await readTvLiveEditorState(decodedDeviceId));
      } else {
        setTvLiveEditorState(null);
      }
    } catch {
      // no-op
    }
    setIsLoading(false);
  }

  useEffect(() => {
    void refresh();
  }, [decodedDeviceId]);

  useEffect(() => {
    const imageItems = mediaItems.filter((item) => item.type === "image" && !mediaDimensionsByUrl[item.url]);
    if (!imageItems.length) return;

    let isMounted = true;

    imageItems.forEach((item) => {
      const image = new Image();
      image.onload = () => {
        if (!isMounted || !image.naturalWidth || !image.naturalHeight) return;
        setMediaDimensionsByUrl((current) => {
          if (current[item.url]) return current;
          return {
            ...current,
            [item.url]: {
              width: image.naturalWidth,
              height: image.naturalHeight,
            },
          };
        });
      };
      image.src = item.url;
    });

    return () => {
      isMounted = false;
    };
  }, [mediaItems, mediaDimensionsByUrl]);

  useEffect(() => {
    if (!statusMessage) return;
    setIsStatusLeaving(false);

    const timeoutId = window.setTimeout(() => {
      setIsStatusLeaving(true);
    }, 2800);

    return () => window.clearTimeout(timeoutId);
  }, [statusMessage]);

  useEffect(() => {
    if (!statusMessage || !isStatusLeaving) return;

    const timeoutId = window.setTimeout(() => {
      setStatusMessage("");
      setIsStatusLeaving(false);
    }, 240);

    return () => window.clearTimeout(timeoutId);
  }, [statusMessage, isStatusLeaving]);

  useEffect(() => {
    if (!device) {
      setTvForm(defaultTvForm);
      return;
    }

    if (device.mode === "tv_live") {
      if (tvLiveEditorState) {
        setTvForm(normalizeTvForm(tvLiveEditorState.draft.tv_config, device.capture_devices[0]?.capture_id));
        return;
      }

      if (!device.tv_config) {
        setTvForm(normalizeTvForm(null, device.capture_devices[0]?.capture_id));
        return;
      }
    }

    if (!device.tv_config) {
      setTvForm(normalizeTvForm(null, device.capture_devices[0]?.capture_id));
      return;
    }

    setTvForm(normalizeTvForm(device.tv_config, device.capture_devices[0]?.capture_id));
  }, [device, tvLiveEditorState]);

  useEffect(() => {
    if (!contentTargets.length) {
      setSelectedTargetKey("");
      return;
    }

    setSelectedTargetKey((current) => {
      if (current && contentTargets.some((target) => target.key === current)) return current;
      return contentTargets[0].key;
    });
  }, [contentTargets]);

  useEffect(() => {
    if (!tvForm.overlay_playlist_items.length) {
      setSelectedPlaylistItemId("");
      return;
    }

    setSelectedPlaylistItemId((current) =>
      current && tvForm.overlay_playlist_items.some((item) => item.id === current)
        ? current
        : tvForm.overlay_playlist_items[0].id,
    );
  }, [tvForm.overlay_playlist_items]);

  useEffect(() => {
    if (!device) {
      setDraftContentByTarget({});
      setDraftFitModeByTarget({});
      setDraftScreenLayout({});
      setDraftWallOrder([]);
      setSelectedSwapIndex(null);
      return;
    }

    if (device.mode === "tv_live" && tvLiveEditorState) {
      setDraftContentByTarget(tvLiveEditorState.draft.content ? { overlay: tvLiveEditorState.draft.content.content_url } : {});
      setDraftFitModeByTarget(tvLiveEditorState.draft.content ? { overlay: tvLiveEditorState.draft.content.fit_mode } : {});
      const nextScreenLayout = normalizeScreenLayout(getDetectedScreens(device));
      setDraftScreenLayout(nextScreenLayout);
      setHasPendingLayoutSave(false);
      setDraftWallOrder([]);
      setSelectedSwapIndex(null);
      return;
    }

    setDraftContentByTarget(
      device.content_assignments.reduce<Record<string, string>>((result, assignment) => {
        result[assignment.target_key] = assignment.content_url;
        return result;
      }, {}),
    );
    setDraftFitModeByTarget(
      device.content_assignments.reduce<Record<string, ContentFitMode>>((result, assignment) => {
        result[assignment.target_key] = assignment.fit_mode || getDefaultFitModeForContentType(assignment.content_type);
        return result;
      }, {}),
    );
    const nextScreenLayout = normalizeScreenLayout(getDetectedScreens(device));
    setDraftScreenLayout(nextScreenLayout);
    setHasPendingLayoutSave(false);
    const sortedOutputs = [...getDetectedScreens(device)]
      .sort((a, b) => a.y - b.y || a.x - b.x || compareOutputName(a.output_name, b.output_name))
      .map((s) => s.output_name);
    setDraftWallOrder(sortedOutputs);
    setSelectedSwapIndex(null);
  }, [device?.device_id, device?.mode, device?.content_assignments, device?.screens, tvLiveEditorState]);

  const layoutScreens = useMemo(() => {
    if (!device) return [];
    return detectedScreens
      .map((screen) => ({
        ...screen,
        x: draftScreenLayout[screen.output_name]?.x ?? screen.x,
        y: draftScreenLayout[screen.output_name]?.y ?? screen.y,
      }))
      .sort((first, second) => first.y - second.y || first.x - second.x || compareOutputName(first.output_name, second.output_name));
  }, [detectedScreens, device, draftScreenLayout]);
  const freeLayoutMetrics = useMemo(() => {
    const positions = new Map<string, { left: number; top: number }>();
    const cells = layoutScreens.map((screen) => ({
      outputName: screen.output_name,
      cell: getCellFromLayout(screen),
    }));

    if (!cells.length) {
      return {
        positions,
        groupWidth: 0,
        groupHeight: 0,
        width: "100%",
        height: WORKSPACE_VISIBLE_MIN_HEIGHT,
        previewWidth: SCREEN_PREVIEW_MAX_WIDTH,
        previewHeight: Math.round((SCREEN_PREVIEW_MAX_WIDTH * 9) / 16),
      };
    }

    const minCol = Math.min(...cells.map(({ cell }) => cell.col));
    const maxCol = Math.max(...cells.map(({ cell }) => cell.col));
    const minRow = Math.min(...cells.map(({ cell }) => cell.row));
    const maxRow = Math.max(...cells.map(({ cell }) => cell.row));
    const columnCount = maxCol - minCol + 1;
    const rowCount = maxRow - minRow + 1;
    const availableWidth = Math.max(360, workspaceWidth || 0);
    const usableWidth = Math.max(280, availableWidth - WORKSPACE_EDGE_PADDING * 2);
    const usableHeight = Math.max(320, WORKSPACE_VISIBLE_MIN_HEIGHT - WORKSPACE_HEADER_OFFSET - WORKSPACE_EDGE_PADDING);
    const totalGapX = Math.max(0, columnCount - 1) * GAP_BETWEEN_SCREENS;
    const totalGapY = Math.max(0, rowCount - 1) * GAP_BETWEEN_SCREENS;
    const horizontalPreviewLimit = (usableWidth - totalGapX) / Math.max(1, columnCount);
    const verticalPreviewLimit = ((usableHeight - totalGapY) / Math.max(1, rowCount)) * (16 / 9);
    const previewLimit = Math.floor(Math.min(horizontalPreviewLimit, verticalPreviewLimit));
    const previewWidth = Math.max(
      SCREEN_PREVIEW_FLOOR_WIDTH,
      Math.min(SCREEN_PREVIEW_MAX_WIDTH, previewLimit),
    );
    const previewHeight = Math.round((previewWidth * 9) / 16);
    const groupWidth = columnCount * previewWidth + totalGapX;
    const groupHeight = rowCount * previewHeight + totalGapY;

    cells.forEach(({ outputName, cell }) => {
      const localX = (cell.col - minCol) * (previewWidth + GAP_BETWEEN_SCREENS);
      const localY = (cell.row - minRow) * (previewHeight + GAP_BETWEEN_SCREENS);

      positions.set(outputName, { left: localX, top: localY });
    });

    const height = Math.max(WORKSPACE_MIN_HEIGHT, WORKSPACE_HEADER_OFFSET + groupHeight + WORKSPACE_EDGE_PADDING * 2);

    return { positions, groupWidth, groupHeight, width: "100%", height, previewWidth, previewHeight };
  }, [layoutScreens, workspaceWidth]);
  const hasUnconfirmedScreens = detectedScreens.some((screen) => !screen.is_confirmed);
  const virtualWallScreens = useMemo(() => {
    if (device?.mode !== "videowall" || !draftWallOrder.length) return detectedScreens;

    const screenMap = new Map(detectedScreens.map((s) => [s.output_name, s]));
    const result: DeviceScreen[] = [];
    let x = 0;

    for (const outputName of draftWallOrder) {
      const screen = screenMap.get(outputName);
      if (screen) {
        result.push({ ...screen, x, y: 0 });
        x += screen.width;
      }
    }

    return result;
  }, [device, detectedScreens, draftWallOrder]);
  const hasWallOrderChanged = useMemo(() => {
    if (device?.mode !== "videowall" || !draftWallOrder.length) return false;

    const naturalOrder = [...detectedScreens]
      .sort((a, b) => a.y - b.y || a.x - b.x || compareOutputName(a.output_name, b.output_name))
      .map((s) => s.output_name)
      .join(",");
    return detectedScreens.length > 0 && draftWallOrder.join(",") !== naturalOrder;
  }, [device, detectedScreens, draftWallOrder]);
  function getContentValue(targetKey: string) {
    return draftContentByTarget[targetKey] || "";
  }

  function getContentItem(targetKey: string) {
    const url = getContentValue(targetKey);
    return mediaItems.find((item) => item.url === url);
  }

  function getContentFitMode(targetKey: string) {
    return draftFitModeByTarget[targetKey] || getDefaultFitModeForMedia(getContentItem(targetKey));
  }

  function buildTvLivePayload(): PublishDeviceTvLivePayload {
    const overlayItem = getContentItem("overlay");

    return {
      tv_config: tvForm,
      content: tvForm.overlay_enabled && !tvForm.overlay_playlist_enabled && overlayItem
        ? {
            target_key: "overlay",
            content_type: overlayItem.type,
            content_url: overlayItem.url,
            content_name: overlayItem.name,
            fit_mode: draftFitModeByTarget.overlay || getDefaultFitModeForMedia(overlayItem),
          }
        : null,
    };
  }

  function getTvLivePlaylistValidationMessage(items: TvLivePlaylistItemPayload[]) {
    if (!items.length) {
      return "Agrega al menos un item a la playlist antes de transmitir.";
    }

    const hasInvalidContent = items.some(
      (item) => (item.content_type !== "image" && item.content_type !== "video") || !item.content_url.trim(),
    );

    if (hasInvalidContent) {
      return "Cada item de la playlist debe tener una imagen o video valido.";
    }

    const hasInvalidDuration = items.some((item) => !Number.isFinite(Number(item.duration_seconds)) || Number(item.duration_seconds) <= 0);

    if (hasInvalidDuration) {
      return "Cada item de la playlist debe tener una duracion mayor a 0.";
    }

    return "";
  }

  function updatePlaylistItems(updater: (items: TvLivePlaylistItemPayload[]) => TvLivePlaylistItemPayload[]) {
    setTvForm((current) => ({
      ...current,
      overlay_playlist_items: updater(current.overlay_playlist_items),
    }));
  }

  function addPlaylistItem(media: MediaItem) {
    const item: TvLivePlaylistItemPayload = {
      id: `playlist-${Date.now()}`,
      position: "bottom",
      overlay_size_percent: 20,
      overlay_left_percent: 20,
      overlay_bottom_percent: 25,
      content_type: media.type,
      content_url: media.url,
      content_name: media.name,
      fit_mode: getDefaultFitModeForMedia(media),
      duration_seconds: 15,
    };

    updatePlaylistItems((items) => [...items, item]);
    setSelectedPlaylistItemId(item.id);
    setIsAddingPlaylistItem(false);
    setStatusMessage("Item agregado a la playlist. Presiona Transmitir para publicarlo.");
  }

  function updatePlaylistItem(itemId: string, patch: Partial<TvLivePlaylistItemPayload>) {
    updatePlaylistItems((items) => items.map((item) => (item.id === itemId ? { ...item, ...patch } : item)));
  }

  function replacePlaylistItemContent(itemId: string, media: MediaItem) {
    updatePlaylistItem(itemId, {
      content_type: media.type,
      content_url: media.url,
      content_name: media.name,
      fit_mode: getDefaultFitModeForMedia(media),
    });
    setIsAddingPlaylistItem(false);
    setStatusMessage("Contenido del item actualizado. Guarda el borrador para conservar el cambio.");
  }

  function removePlaylistItem(itemId: string) {
    updatePlaylistItems((items) => items.filter((item) => item.id !== itemId));
    setIsAddingPlaylistItem(false);
    setStatusMessage("Item eliminado de la playlist.");
  }

  function isTvLiveSnapshotEqual(first: PublishDeviceTvLivePayload, second: PublishDeviceTvLivePayload) {
    return JSON.stringify(normalizeTvLivePayloadForCompare(first)) === JSON.stringify(normalizeTvLivePayloadForCompare(second));
  }

  function applyTvLiveEditorState(nextState: DeviceTvLiveEditorState) {
    setTvLiveEditorState(nextState);
    setTvForm(normalizeTvForm(nextState.draft.tv_config as unknown as Record<string, unknown>, device?.capture_devices[0]?.capture_id));
    setDraftContentByTarget(nextState.draft.content ? { overlay: nextState.draft.content.content_url } : {});
    setDraftFitModeByTarget(nextState.draft.content ? { overlay: nextState.draft.content.fit_mode } : {});
  }

  function getMediaOrientation(item: MediaItem | undefined): MediaOrientation {
    if (!item) return "unknown";
    if (item.type === "video") return "unknown";
    return getOrientationFromDimensions(mediaDimensionsByUrl[item.url]);
  }

  function handleContentChange(targetKey: string, mediaUrl: string) {
    const media = mediaItems.find((item) => item.url === mediaUrl);

    setDraftContentByTarget((current) => ({
      ...current,
      [targetKey]: mediaUrl,
    }));
    setDraftFitModeByTarget((current) => {
      if (!mediaUrl) {
        const next = { ...current };
        delete next[targetKey];
        return next;
      }

      return {
        ...current,
        [targetKey]: current[targetKey] || getDefaultFitModeForMedia(media),
      };
    });
    setStatusMessage("Cambio pendiente. Presiona Transmitir para enviarlo.");
  }

  function handleFitModeChange(targetKey: string, fitMode: ContentFitMode) {
    setDraftFitModeByTarget((current) => ({
      ...current,
      [targetKey]: fitMode,
    }));
    setStatusMessage("Modo de ajuste pendiente. Presiona Transmitir para enviarlo.");
  }

  async function handleTransmitContent() {
    if (!device || isTransmitting) return;

    if (device.state !== "ready") {
      setStatusMessage("El agente todavía no está listo para transmitir.");
      return;
    }

    const detectedScreensList = getDetectedScreens(device);
    if (!detectedScreensList.length) {
      setStatusMessage("No hay pantallas detectadas para transmitir.");
      return;
    }

    if (hasPendingLayoutSave) {
      setStatusMessage("Confirma la distribución antes de transmitir.");
      return;
    }

    const validTargets = new Set(contentTargets.map((target) => target.key));
    const assignments = Object.entries(draftContentByTarget)
      .filter(([targetKey, mediaUrl]) => validTargets.has(targetKey) && mediaUrl)
      .map(([targetKey, mediaUrl]) => {
        const media = mediaItems.find((item) => item.url === mediaUrl);
        return media
            ? {
                target_key: targetKey,
                content_type: media.type,
                content_url: media.url,
                content_name: media.name,
                fit_mode: draftFitModeByTarget[targetKey] || getDefaultFitModeForMedia(media),
              }
            : null;
      })
      .filter((assignment): assignment is NonNullable<typeof assignment> => Boolean(assignment));

    if (device.mode === "tv_live") {
      const tvLivePayload = buildTvLivePayload();

      if (tvLivePayload.tv_config.overlay_enabled && tvLivePayload.tv_config.overlay_playlist_enabled) {
        const playlistError = getTvLivePlaylistValidationMessage(tvLivePayload.tv_config.overlay_playlist_items);
        if (playlistError) {
          setStatusMessage(playlistError);
          return;
        }
      }

      if (tvLivePayload.tv_config.overlay_enabled && !tvLivePayload.tv_config.overlay_playlist_enabled && !tvLivePayload.content) {
        setStatusMessage("Selecciona una imagen o video para el overlay antes de transmitir.");
        return;
      }

      setIsTransmitting(true);

      const published = await publishDeviceTvLiveConfig(device.device_id, tvLivePayload);

      if (!published) {
        setStatusMessage("No se pudo publicar TV Live.");
        setIsTransmitting(false);
        return;
      }

      const [nextDevice, nextEditorState] = await Promise.all([readDevice(device.device_id), readTvLiveEditorState(device.device_id)]);
      setDevice(nextDevice);
      if (nextEditorState) {
        applyTvLiveEditorState(nextEditorState);
      }
      setIsTransmitting(false);
      setStatusMessage("Configuracion y contenido transmitidos correctamente.");
      return;
    }

    if (!assignments.length) {
      setStatusMessage("Asigna contenido a al menos una pantalla antes de transmitir.");
      return;
    }

    const allTargetsHaveContent = contentTargets.every((target) =>
      assignments.some((a) => a.target_key === target.key),
    );

    if (!allTargetsHaveContent) {
      setStatusMessage("Algunas pantallas no tienen contenido asignado. Se transmitirá el contenido disponible.");
    }

    setIsTransmitting(true);

    const saved = await saveDeviceContent(device.device_id, { assignments });
    if (!saved) {
      setStatusMessage("No se pudo guardar el contenido.");
      setIsTransmitting(false);
      return;
    }

    if (hasWallOrderChanged) {
      const orderSaved = await saveDeviceScreensOrder(device.device_id, draftWallOrder);
      if (!orderSaved) {
        setStatusMessage("No se pudo guardar el orden del videowall.");
        setIsTransmitting(false);
        return;
      }
    }

    setDevice(await readDevice(device.device_id));
    setIsTransmitting(false);
    setStatusMessage("Configuración transmitida. El agente la recibirá al consultar su configuración.");
  }

  function handleClearContent(targetKey: string) {
    handleContentChange(targetKey, "");
  }

  function handleWallScreenClick(index: number) {
    if (selectedSwapIndex === null) {
      setSelectedSwapIndex(index);
    } else if (selectedSwapIndex === index) {
      setSelectedSwapIndex(null);
    } else {
      setDraftWallOrder((prev) => {
        const next = [...prev];
        [next[selectedSwapIndex], next[index]] = [next[index], next[selectedSwapIndex]];
        return next;
      });
      setSelectedSwapIndex(null);
    }
  }

  async function handleRotationChange(screenId: string, rotationValue: string) {
    if (!device) return;

    const updated = await saveDeviceScreen(device.device_id, screenId, Number(rotationValue));
    if (!updated) {
      setStatusMessage("No se pudo guardar la rotacion.");
      return;
    }

    setDevice(await readDevice(device.device_id));
  }

  function moveScreenByOutput(outputName: string, direction: MoveDirection) {
    if (!isEditingDistribution) {
      setStatusMessage("Activa Editar distribucion para mover pantallas.");
      return;
    }

    const result = moveScreenInLayout(detectedScreens, draftScreenLayout, outputName, direction);
    if (!result.moved) {
      setStatusMessage(result.reason);
      return;
    }

    setDraftScreenLayout(result.layout);
    setHasPendingLayoutSave(true);
    setStatusMessage("Layout pendiente. Presiona Guardar layout.");
  }

  function handleMoveSelectedScreen(direction: MoveDirection) {
    if (!selectedScreen) {
      setStatusMessage("Selecciona una pantalla disponible.");
      return;
    }

    moveScreenByOutput(selectedScreen.output_name, direction);
  }

  function handleScreenPointerDown(event: PointerEvent<HTMLDivElement>, outputName: string) {
    setSelectedTargetKey(outputName);

    if (!isEditingDistribution) return;

    event.currentTarget.setPointerCapture(event.pointerId);
    screenDragGestureRef.current = {
      outputName,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
    };
    setScreenDragState({ outputName, deltaX: 0, deltaY: 0 });
  }

  function clearScreenDrag(event?: PointerEvent<HTMLDivElement>) {
    const gesture = screenDragGestureRef.current;
    if (event && gesture && event.currentTarget.hasPointerCapture(gesture.pointerId)) {
      event.currentTarget.releasePointerCapture(gesture.pointerId);
    }

    screenDragGestureRef.current = null;
    setScreenDragState(null);
  }

  function handleScreenPointerMove(event: PointerEvent<HTMLDivElement>) {
    const gesture = screenDragGestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;

    setScreenDragState({
      outputName: gesture.outputName,
      deltaX: event.clientX - gesture.startX,
      deltaY: event.clientY - gesture.startY,
    });
  }

  function handleScreenPointerUp(event: PointerEvent<HTMLDivElement>) {
    const gesture = screenDragGestureRef.current;
    if (!gesture) return;

    clearScreenDrag(event);
    const direction = getDirectionFromDrag(event.clientX - gesture.startX, event.clientY - gesture.startY);
    if (!direction) return;

    moveScreenByOutput(gesture.outputName, direction);
  }

  async function handleSaveScreenLayout() {
    if (!device) return;

    const saved = await saveDeviceScreensLayout(
      device.device_id,
      (() => {
        const normalizedLayout = normalizeDraftLayoutToBase(detectedScreens, draftScreenLayout);

        return detectedScreens.map((screen) => ({
          output_name: screen.output_name,
          x: normalizedLayout[screen.output_name]?.x ?? 0,
          y: normalizedLayout[screen.output_name]?.y ?? 0,
        }));
      })(),
    );

    if (!saved) {
      setStatusMessage("No se pudo guardar el layout de pantallas.");
      return;
    }

    setStatusMessage("Layout de pantallas guardado.");
    setDevice(await readDevice(device.device_id));
    setIsEditingDistribution(false);
    setHasPendingLayoutSave(false);
  }

  function handleCancelDistributionEdit() {
    if (!device) return;
    setDraftScreenLayout(normalizeScreenLayout(getDetectedScreens(device)));
    setIsEditingDistribution(false);
    setHasPendingLayoutSave(false);
  }

  function handleRestoreDetectedDistribution() {
    if (!device) return;
    setDraftScreenLayout(normalizeScreenLayout(getDetectedScreens(device), "detected"));
    setIsEditingDistribution(true);
    setStatusMessage("Distribucion detectada restaurada. Confirma para guardarla.");
  }

  async function handleTvConfigSave() {
    if (!device || device.mode !== "tv_live") return;

    const nextState = await saveTvLiveDraftRequest(device.device_id, buildTvLivePayload());
    if (!nextState) {
      setStatusMessage("No se pudo guardar el borrador.");
      return;
    }

    applyTvLiveEditorState(nextState);
    setStatusMessage("Borrador guardado. No se ha transmitido al agente.");
  }

  async function handleDiscardTvLiveDraft() {
    if (!device || device.mode !== "tv_live") return;

    const nextState = await discardTvLiveDraftRequest(device.device_id);
    if (!nextState) {
      setStatusMessage("No se pudo descartar el borrador.");
      return;
    }

    applyTvLiveEditorState(nextState);
    setStatusMessage("Borrador descartado. Volviste a la configuracion publicada.");
  }

  function handleDiscardTvLiveLocalChanges() {
    if (!tvLiveEditorState) return;

    applyTvLiveEditorState(tvLiveEditorState);
    setStatusMessage("Cambios descartados. Volviste al ultimo borrador guardado.");
  }

  function updateTvForm<K extends keyof TvFormState>(key: K, value: TvFormState[K]) {
    setTvForm((current) => ({ ...current, [key]: value }));
  }

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    const uploaded = await uploadMedia(file);
    if (!uploaded) {
      setStatusMessage("No se pudo subir el archivo.");
      return;
    }

    setMediaItems(await listMedia());
    setStatusMessage("Archivo subido.");
    if (imageInputRef.current) imageInputRef.current.value = "";
    if (videoInputRef.current) videoInputRef.current.value = "";
  }

  function toggleFavoriteMedia(url: string) {
    setFavoriteMediaUrls((current) => (current.includes(url) ? current.filter((item) => item !== url) : [...current, url]));
  }

  const selectedTarget = contentTargets.find((target) => target.key === selectedTargetKey);
  const selectedScreen = layoutScreens.find((screen) => screen.output_name === selectedTargetKey) ?? null;
  const selectedPlaylistItem = tvForm.overlay_playlist_items.find((item) => item.id === selectedPlaylistItemId) ?? tvForm.overlay_playlist_items[0] ?? null;
  const selectedPlaylistItemIndex = selectedPlaylistItem
    ? tvForm.overlay_playlist_items.findIndex((item) => item.id === selectedPlaylistItem.id)
    : -1;
  const selectedContentItem = selectedTargetKey ? getContentItem(selectedTargetKey) : undefined;
  const selectedContentFitMode = selectedTargetKey ? getContentFitMode(selectedTargetKey) : "contain";
  const selectedScreenRotation = ((selectedScreen?.rotation || 0) % 360 + 360) % 360;
  const selectedScreenOrientation = getScreenVisualOrientation(selectedScreenRotation);
  const selectedContentOrientation = getMediaOrientation(selectedContentItem);
  const hasSelectedOrientationMismatch = Boolean(
    selectedScreen &&
      selectedContentItem?.type === "image" &&
      selectedContentOrientation !== "unknown" &&
      selectedContentOrientation !== "square" &&
      selectedContentOrientation !== selectedScreenOrientation,
  );
  const latestHardwareReport = device
    ? [...device.screens.map((screen) => screen.last_reported_at), ...device.capture_devices.map((captureDevice) => captureDevice.last_reported_at)]
        .filter((value): value is string => Boolean(value))
        .sort((first, second) => new Date(second).getTime() - new Date(first).getTime())[0] ?? null
    : null;
  const currentTvLivePayload = device?.mode === "tv_live" ? buildTvLivePayload() : null;
  const hasTvLiveLocalChanges = Boolean(
    currentTvLivePayload && tvLiveEditorState && !isTvLiveSnapshotEqual(currentTvLivePayload, tvLiveEditorState.draft),
  );
  const tvLivePublicationState = hasTvLiveLocalChanges
    ? {
        label: "Cambios sin guardar",
        className: "border-amber-200 bg-amber-50 text-amber-800",
      }
    : tvLiveEditorState?.has_unpublished_changes
      ? {
          label: "Borrador guardado",
          className: "border-sky-200 bg-sky-50 text-sky-800",
        }
      : {
          label: "Publicado",
          className: "border-emerald-200 bg-emerald-50 text-emerald-800",
        };
  const tvLivePanelHeightStyle = tvLivePreviewHeight
    ? ({ "--tv-live-preview-height": `${tvLivePreviewHeight}px` } as CSSProperties & Record<"--tv-live-preview-height", string>)
    : undefined;

  if (isLoading) {
    return <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-500">Cargando pizarra...</p>;
  }

  if (!device) {
    return (
      <Card>
        <div className="text-center">
          <MaterialIcon className="text-4xl text-slate-400">error</MaterialIcon>
          <p className="mt-2 font-semibold text-slate-950">Agente no encontrado</p>
          <Button className="mt-4" onClick={() => navigate(backPath)}>Volver</Button>
        </div>
      </Card>
    );
  }

  if (device.state !== "ready" || detectedScreens.length === 0) {
    return (
      <DeviceBlockedState
        device={device}
        returnToScreens={returnToScreens}
        screensPath={screensPath}
        screensLabel={screensLabel}
        agentsPath={backPath}
        agentsLabel={backLabel}
        onRefresh={refresh}
      />
    );
  }

  return (
    <section className="grid gap-5">
      <input ref={imageInputRef} className="hidden" type="file" accept="image/*" onChange={(event) => handleUpload(event.target.files?.[0])} />
      <input ref={videoInputRef} className="hidden" type="file" accept="video/*" onChange={(event) => handleUpload(event.target.files?.[0])} />

      {statusMessage ? (
        <Toast
          message={statusMessage}
          tone={getToastTone(statusMessage)}
          isLeaving={isStatusLeaving}
          onClose={() => setIsStatusLeaving(true)}
        />
      ) : null}

      <div className="hidden">
        <DeviceHardwareStatusPanel
          screens={device.screens}
          captureDevices={device.capture_devices}
          missingScreensWithContent={missingScreensWithContent}
          configuredCapture={configuredCapture}
          screenTitle="Estado de pantallas"
          screenDescription="El Agent reporta salidas HDMI mediante capabilities."
          captureDescription="Entradas de video para TV + publicidad."
          showScreenResolution
          showCaptureDetails
        />
      </div>

      <div className="grid gap-5">
        {device.mode === "individual" ? (
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_320px]">
            <Card
              className="overflow-hidden bg-slate-100 p-0 shadow-sm"
              style={{
                backgroundImage:
                  "linear-gradient(to right, rgba(15,23,42,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.06) 1px, transparent 1px)",
                backgroundSize: "32px 32px",
              }}
            >
              <div
                ref={workspaceRef}
                className="min-h-[560px] overflow-y-auto overflow-x-hidden md:min-h-[620px]"
              >
                {layoutScreens.length ? (
                  <div
                    className="relative"
                    style={{
                      width: "100%",
                      minWidth: "100%",
                      minHeight: Math.max(freeLayoutMetrics.height, WORKSPACE_VISIBLE_MIN_HEIGHT),
                    }}
                  >
                    <div className="relative z-10 grid gap-2 px-3 py-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-[11px] font-extrabold text-slate-800">
                          {detectedScreens.length} pantallas
                        </span>
                        {latestHardwareReport ? <span className="text-xs font-semibold text-slate-500">{formatDate(latestHardwareReport)}</span> : null}
                        {missingScreens.length ? <span className="rounded-full bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-700">{missingScreens.length} no detectadas</span> : null}
                        <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/70 px-3 py-1.5 text-[11px] font-bold text-slate-600 backdrop-blur-sm">
                          <MaterialIcon className="text-base">open_with</MaterialIcon>
                          {isEditingDistribution ? "Modo edicion" : "Distribucion detectada"}
                        </span>
                        {hasUnconfirmedScreens ? (
                          <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-800">
                            El agente reporto cambios en las pantallas detectadas
                          </span>
                        ) : null}
                        {missingScreensWithContent.length || configuredCapture?.is_detected === false ? (
                          <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-800">Revisar hardware</span>
                        ) : null}
                      </div>
                      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end">
                        {isEditingDistribution ? (
                          <>
                            <Button className="px-2.5 py-1.5 text-[11px]" variant="primary" onClick={handleSaveScreenLayout}>
                              <MaterialIcon className="text-base">save</MaterialIcon>
                              Guardar
                            </Button>
                            <Button className="px-2.5 py-1.5 text-[11px]" onClick={handleCancelDistributionEdit}>
                              Cancelar
                            </Button>
                            <Button className="col-span-2 px-2.5 py-1.5 text-[11px] sm:col-span-1" onClick={handleRestoreDetectedDistribution}>
                              Restaurar
                            </Button>
                          </>
                        ) : (
                          <>
                            <Button className="px-2.5 py-1.5 text-[11px]" variant="primary" disabled={isTransmitting} onClick={handleTransmitContent}>
                              <MaterialIcon className={`text-base ${isTransmitting ? "animate-spin" : ""}`}>{isTransmitting ? "sync" : "cast"}</MaterialIcon>
                              {isTransmitting ? "Transmitiendo..." : "Transmitir"}
                            </Button>
                            {hasPendingLayoutSave ? (
                              <Button className="px-2.5 py-1.5 text-[11px]" variant="primary" onClick={handleSaveScreenLayout}>
                                <MaterialIcon className="text-base">task_alt</MaterialIcon>
                                Confirmar
                              </Button>
                            ) : null}
                            <Button className="px-2.5 py-1.5 text-[11px]" onClick={() => setIsEditingDistribution(true)}>
                              Editar
                            </Button>
                            {hasUnconfirmedScreens ? (
                              <Button className="col-span-2 px-2.5 py-1.5 text-[11px] sm:col-span-1" onClick={handleRestoreDetectedDistribution}>
                                Restaurar
                              </Button>
                            ) : null}
                          </>
                        )}
                      </div>
                    </div>
                    <div className="pointer-events-none absolute inset-0 rounded-xl border border-slate-300/50 bg-white/10" />
                    <div
                      className="flex items-center justify-center"
                      style={{
                        minHeight: Math.max(
                          WORKSPACE_VISIBLE_MIN_HEIGHT - WORKSPACE_HEADER_OFFSET,
                          freeLayoutMetrics.groupHeight + WORKSPACE_EDGE_PADDING * 2,
                        ),
                      }}
                    >
                      <div
                        className="relative"
                        style={{
                          width: freeLayoutMetrics.groupWidth,
                          height: freeLayoutMetrics.groupHeight,
                        }}
                      >
                        {layoutScreens.map((screen) => {
                          const position = freeLayoutMetrics.positions.get(screen.output_name) ?? { left: 0, top: 0 };
                          const content = getContentItem(screen.output_name);
                          const isSelected = selectedTargetKey === screen.output_name;
                          const dragState = screenDragState?.outputName === screen.output_name ? screenDragState : null;
                          const isDragging = Boolean(dragState);
                          const placeholderIcon = content?.type === "video" ? "videocam" : "image";
                          const rotation = ((screen.rotation || 0) % 360 + 360) % 360;
                          const fitMode = getContentFitMode(screen.output_name);
                          const isQuarterTurn = rotation === 90 || rotation === 270;
                          const usesRotatedImageCanvas = content?.type === "image" && isQuarterTurn;
                          const contentLayerStyle = usesRotatedImageCanvas
                            ? {
                                width: freeLayoutMetrics.previewHeight,
                                height: freeLayoutMetrics.previewWidth,
                                left: Math.round((freeLayoutMetrics.previewWidth - freeLayoutMetrics.previewHeight) / 2),
                                top: Math.round((freeLayoutMetrics.previewHeight - freeLayoutMetrics.previewWidth) / 2),
                                transform: `rotate(${-rotation}deg)`,
                                transformOrigin: "center center",
                              }
                            : {
                                inset: 0,
                              };

                          return (
                            <div
                              key={screen.id}
                              className={`group absolute grid place-items-center text-left ${isEditingDistribution ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"} ${isDragging ? "scale-[0.98] opacity-80" : ""} transition`}
                              role="button"
                              tabIndex={0}
                              style={{
                                left: position.left,
                                top: position.top,
                                width: freeLayoutMetrics.previewWidth,
                                height: freeLayoutMetrics.previewHeight,
                                touchAction: "none",
                                transform: dragState ? `translate(${dragState.deltaX}px, ${dragState.deltaY}px) scale(1.03)` : undefined,
                                transformOrigin: "center center",
                                zIndex: isDragging ? 20 : isSelected ? 10 : 1,
                              }}
                              onPointerDown={(event) => handleScreenPointerDown(event, screen.output_name)}
                              onPointerMove={handleScreenPointerMove}
                              onPointerUp={handleScreenPointerUp}
                              onPointerCancel={clearScreenDrag}
                              onLostPointerCapture={clearScreenDrag}
                              onClick={() => setSelectedTargetKey(screen.output_name)}
                              onKeyDown={(event) => {
                                if (event.key === "Enter" || event.key === " ") setSelectedTargetKey(screen.output_name);
                              }}
                            >
                              <div
                                className={`relative overflow-hidden rounded-lg bg-slate-900 shadow-[0_18px_38px_rgba(15,23,42,0.20)] ${
                                  isSelected
                                    ? "ring-2 ring-blue-500 ring-offset-1 ring-offset-slate-100"
                                    : "ring-1 ring-slate-900/10 group-hover:ring-2 group-hover:ring-blue-300"
                                }`}
                                style={{
                                  width: freeLayoutMetrics.previewWidth,
                                  height: freeLayoutMetrics.previewHeight,
                                  transform: `rotate(${rotation}deg)`,
                                  transformOrigin: "center center",
                                }}
                              >
                                <div className="absolute" style={contentLayerStyle}>
                                  {content?.type === "image" ? <img className={`h-full w-full ${getObjectFitClass(fitMode)} opacity-95`} src={content.url} alt="" draggable={false} /> : null}
                                  {content?.type === "video" ? <video className={`h-full w-full ${getObjectFitClass(fitMode)} opacity-95`} src={content.url} muted loop autoPlay playsInline /> : null}
                                  {!content ? (
                                    <div className="absolute inset-0 grid place-items-center text-white/35">
                                      <MaterialIcon className="text-5xl">{placeholderIcon}</MaterialIcon>
                                    </div>
                                  ) : null}
                                </div>
                                <span className={`absolute left-2 top-2 inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-bold text-white backdrop-blur-sm ${isSelected ? "bg-blue-600/90" : "bg-black/60"}`}>
                                  <span className={`h-1.5 w-1.5 rounded-full ${screen.is_detected === false ? "bg-amber-300" : "bg-emerald-400"}`} />
                                  {screen.output_name}
                                </span>
                                {isEditingDistribution ? (
                                  <span className="pointer-events-none absolute right-2 top-2 rounded bg-black/45 px-2 py-1 text-[10px] font-bold text-white/80 opacity-0 transition group-hover:opacity-100">
                                    Arrastra
                                  </span>
                                ) : null}
                                <span className="pointer-events-none absolute inset-0 rounded-lg border border-white/0 transition group-hover:border-white/20" />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid min-h-[360px] place-items-center rounded-lg border border-dashed border-slate-300 bg-white/45 text-center text-sm font-semibold text-slate-600">
                    Sin pantallas detectadas para componer.
                  </div>
                )}
              </div>
            </Card>

            <Card className="overflow-hidden p-0 shadow-sm xl:self-start">
              <div className="flex items-start justify-between gap-2 border-b border-slate-200 bg-white px-3 py-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">Inspector</p>
                  <h3 className="mt-0.5 truncate text-base font-bold text-slate-950">
                    {selectedScreen?.output_name || "Selecciona una pantalla"}
                  </h3>
                  <p className="mt-0.5 text-[11px] font-semibold text-slate-500">Rotacion, ubicacion y contenido.</p>
                </div>
                {selectedScreen ? (
                  <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide ${selectedScreen.is_detected === false ? "border-amber-200 bg-amber-50 text-amber-800" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>
                    {selectedScreen.is_detected === false ? "No detectada" : "Detectada"}
                  </span>
                ) : null}
              </div>

              {selectedScreen ? (
                <div className="grid gap-3 p-3">
                  <div className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Resolucion</p>
                      <p className="mt-0.5 font-mono text-xs font-bold text-slate-950">{selectedScreen.resolution}</p>
                    </div>
                    <div className="border-t border-slate-200 pt-2">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Contenido</p>
                      <p className="mt-0.5 truncate text-xs font-bold text-blue-700">{selectedContentItem?.name || "Sin contenido"}</p>
                      {selectedContentItem?.type === "image" ? (
                        <p className={`mt-1 text-[11px] font-semibold ${hasSelectedOrientationMismatch ? "text-amber-700" : "text-slate-500"}`}>
                          Imagen {getOrientationLabel(selectedContentOrientation)} en pantalla {getOrientationLabel(selectedScreenOrientation)}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  {selectedContentItem ? (
                    <div className="grid gap-2 rounded-lg border border-slate-200 bg-white p-3">
                      <label className="grid gap-1.5">
                        <span className="text-xs font-bold text-slate-700">Ajuste de contenido</span>
                        <Select
                          value={selectedContentFitMode}
                          options={CONTENT_FIT_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
                          onChange={(value) => handleFitModeChange(selectedScreen.output_name, value as ContentFitMode)}
                        />
                      </label>
                      <p className="text-[11px] font-medium leading-4 text-slate-500">
                        {CONTENT_FIT_OPTIONS.find((option) => option.value === selectedContentFitMode)?.description}
                      </p>
                    </div>
                  ) : null}

                  <div className="grid gap-3 rounded-lg border border-slate-200 bg-white p-3">
                    <label className="grid gap-1.5">
                      <span className="text-xs font-bold text-slate-700">Rotacion</span>
                      <Select
                        value={String(selectedScreen.rotation || 0)}
                        options={[
                          { value: "0", label: "0 grados (Horizontal)" },
                          { value: "90", label: "90 grados (Vertical)" },
                          { value: "180", label: "180 grados" },
                          { value: "270", label: "270 grados" },
                        ]}
                        onChange={(value) => handleRotationChange(selectedScreen.id, value)}
                      />
                    </label>

                    <div className="grid gap-1.5">
                      <span className="text-xs font-bold text-slate-700">Mover pantalla</span>
                      {isEditingDistribution ? (
                        <div className="grid grid-cols-2 gap-2">
                          {MOVE_DIRECTIONS.map((direction) => (
                            <button
                              key={direction.value}
                              className="inline-flex items-center justify-center rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-[11px] font-bold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                              type="button"
                              title={direction.label}
                              onClick={() => handleMoveSelectedScreen(direction.value)}
                            >
                              {direction.label}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-[11px] font-semibold leading-4 text-slate-500">
                          En modo revision no se puede mover. Usa Editar distribucion para corregir ubicaciones.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid content-start gap-2 rounded-lg border border-slate-200 bg-white p-3">
                    <button className="inline-flex items-center justify-center rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 transition hover:bg-blue-100" type="button" onClick={() => setStatusMessage("Elige contenido desde la galeria multimedia.")}>
                      Escoger contenido
                    </button>
                    <button className="inline-flex items-center justify-center rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 transition hover:bg-red-100 disabled:opacity-50" type="button" disabled={!selectedContentItem} onClick={() => handleClearContent(selectedScreen.output_name)}>
                      Quitar contenido
                    </button>
                    <p className="text-[11px] font-medium leading-4 text-slate-500">
                      {isEditingDistribution
                        ? "No se permiten pantallas aisladas. Al guardar, HDMI-1 queda como origen del JSON del Agent."
                        : "Puedes asignar contenido sin editar la distribucion fisica."}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-3 text-xs font-semibold text-slate-500">Selecciona una pantalla de la pizarra.</div>
              )}
            </Card>
          </div>
        ) : device.mode === "videowall" ? (
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
            <Card className="overflow-hidden bg-slate-100 p-0 shadow-sm">
              <div className="relative z-10 grid gap-2 px-3 py-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-white">{getBusinessModelLabel(device.business_model)}</span>
                  <span className="rounded-full border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700">{getModeLabel(device.mode)}</span>
                  <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-extrabold text-slate-800">{detectedScreens.length} pantallas</span>
                  {hasWallOrderChanged ? (
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">Orden pendiente</span>
                  ) : null}
                </div>
                <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end">
                  <Button className="px-2.5 py-1.5 text-[11px]" variant="primary" disabled={isTransmitting} onClick={handleTransmitContent}>
                    <MaterialIcon className={`text-base ${isTransmitting ? "animate-spin" : ""}`}>{isTransmitting ? "sync" : "cast"}</MaterialIcon>
                    {isTransmitting ? "Transmitiendo..." : "Transmitir"}
                  </Button>
                </div>
              </div>
              <div className="p-2.5">
                <div className="rounded-lg bg-slate-100 p-2.5">
                  <div
                    className="relative mx-auto w-full"
                    style={{
                      aspectRatio: `${bounds.width} / ${bounds.height}`,
                      maxHeight: "68vh",
                    }}
                  >
                    {virtualWallScreens.length > 0 ? (
                      <div
                        className="relative mx-auto w-full"
                        style={{
                          aspectRatio: `${bounds.width} / ${bounds.height}`,
                          maxHeight: "68vh",
                        }}
                      >
                        <div className="absolute inset-0 overflow-hidden rounded-lg bg-slate-900 shadow-[0_18px_38px_rgba(15,23,42,0.20)]">
                          {(() => {
                            const videowallItem = getContentItem("videowall");
                            return videowallItem?.type === "image" ? (
                              <img
                                className={`h-full w-full ${getObjectFitClass(getContentFitMode("videowall"))}`}
                                src={videowallItem.url}
                                alt=""
                                draggable={false}
                              />
                            ) : videowallItem?.type === "video" ? (
                              <video
                                className={`h-full w-full ${getObjectFitClass(getContentFitMode("videowall"))}`}
                                src={videowallItem.url}
                                muted
                                loop
                                autoPlay
                                playsInline
                              />
                            ) : (
                              <div className="grid h-full place-items-center text-center text-white/35">
                                <div>
                                  <MaterialIcon className="text-5xl">connected_tv</MaterialIcon>
                                  <p className="mt-2 text-sm font-semibold">Sin contenido asignado</p>
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                        {virtualWallScreens.map((screen, index) => {
                          const left = ((screen.x - bounds.minX) / bounds.width) * 100;
                          const top = ((screen.y - bounds.minY) / bounds.height) * 100;
                          const width = (screen.width / bounds.width) * 100;
                          const height = (screen.height / bounds.height) * 100;
                          const isSelected = selectedSwapIndex === index;

                          return (
                            <div
                              key={screen.id}
                              className="absolute"
                              style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }}
                            >
                              <div
                                className={`relative h-full w-full cursor-pointer transition ${isSelected ? "ring-2 ring-blue-500 ring-offset-1 ring-offset-slate-100" : ""}`}
                                onClick={() => handleWallScreenClick(index)}
                              >
                                <span className="pointer-events-none absolute inset-0 border border-slate-700/50 transition group-hover:border-white/30" />
                                <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                                  {screen.output_name}
                                </span>
                                <span className="absolute bottom-1.5 right-1.5 grid h-5 w-5 place-items-center rounded-full bg-blue-600 text-[9px] font-extrabold text-white shadow-lg">
                                  {index + 1}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            </Card>
            <Card className="h-fit p-3">
              <div className="grid gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">Videowall</p>
                  <h3 className="mt-0.5 text-sm font-bold text-slate-950">Configuracion del muro</h3>
                </div>
                <div className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Grid</p>
                    <p className="mt-0.5 font-mono text-xs font-bold text-slate-950">{bounds.width} x {bounds.height}</p>
                    <p className="text-[11px] text-slate-500">
                      Filas: {bounds.height > 0 ? Math.round(bounds.height / (detectedScreens[0]?.height || 1080)) : 1}, Columnas:{" "}
                      {bounds.width > 0 ? Math.round(bounds.width / (detectedScreens[0]?.width || 1920)) : 1}
                    </p>
                  </div>
                  <div className="border-t border-slate-200 pt-2">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Orden</p>
                    <p className="mt-0.5 text-[11px] text-slate-600">Click 2 pantallas para intercambiarlas</p>
                  </div>
                </div>
                <div className="border-t border-slate-200 pt-1">
                  <label className="grid gap-1.5">
                    <span className="text-xs font-bold text-slate-700">Ajuste de contenido</span>
                    <Select
                      value={getContentFitMode("videowall")}
                      options={CONTENT_FIT_OPTIONS.map((opt) => ({ value: opt.value, label: opt.label }))}
                      onChange={(value) => handleFitModeChange("videowall", value as ContentFitMode)}
                    />
                  </label>
                  <p className="mt-1 text-[11px] font-medium leading-4 text-slate-500">
                    {CONTENT_FIT_OPTIONS.find((o) => o.value === getContentFitMode("videowall"))?.description}
                  </p>
                </div>
              </div>
            </Card>
          </div>
        ) : device.mode === "tv_live" ? (
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_390px]">
            <div ref={setTvLivePreviewElement} className="min-w-0">
              <Card className="overflow-hidden bg-slate-100 p-0 shadow-sm">
                <div className="relative z-10 grid gap-2 px-3 py-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-white">{getBusinessModelLabel(device.business_model)}</span>
                    <span className="rounded-full border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700">{getModeLabel(device.mode)}</span>
                    <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-[11px] font-extrabold text-slate-800">{detectedScreens.length} pantallas</span>
                    <span className={`rounded-full border px-2.5 py-1 text-[11px] font-extrabold ${tvLivePublicationState.className}`}>
                      {tvLivePublicationState.label}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end">
                    <Button className="px-2.5 py-1.5 text-[11px]" variant="primary" disabled={isTransmitting} onClick={handleTransmitContent}>
                      <MaterialIcon className={`text-base ${isTransmitting ? "animate-spin" : ""}`}>{isTransmitting ? "sync" : "cast"}</MaterialIcon>
                      {isTransmitting ? "Transmitiendo..." : "Transmitir"}
                    </Button>
                  </div>
                </div>
              <div className="p-2.5">
                <div className="rounded-lg bg-slate-100 p-2.5">
                  <div className="relative m-auto w-[960px] max-w-full aspect-video overflow-hidden rounded-lg bg-slate-950 shadow-[0_18px_38px_rgba(15,23,42,0.20)]">
                    <div
                      className="absolute grid place-items-center text-white"
                      style={
                        tvForm.overlay_enabled && tvForm.overlay_position === "L"
                          ? {
                              left: `${tvForm.overlay_left_percent}%`,
                              top: "0%",
                              width: `${100 - tvForm.overlay_left_percent}%`,
                              height: `${100 - tvForm.overlay_bottom_percent}%`,
                            }
                          : { inset: 0 }
                      }
                    >
                      <div className="text-center">
                        <MaterialIcon className="text-5xl text-slate-300">settings_input_hdmi</MaterialIcon>
                        <p className="mt-2 text-lg font-semibold">TV Live</p>
                        <p className="mt-1 text-sm text-slate-300">Configuracion del overlay en el panel derecho -&gt;</p>
                      </div>
                    </div>

                    {tvForm.overlay_enabled ? (
                      (() => {
                        const playlistPreviewContent = selectedPlaylistItem
                          ? mediaItems.find((item) => item.url === selectedPlaylistItem.content_url) ?? {
                              url: selectedPlaylistItem.content_url,
                              name: selectedPlaylistItem.content_name,
                              type: selectedPlaylistItem.content_type,
                              size: 0,
                            }
                          : null;
                        const overlayContent = tvForm.overlay_playlist_enabled ? playlistPreviewContent : getContentItem("overlay");
                        const sizePct = tvForm.overlay_playlist_enabled ? selectedPlaylistItem?.overlay_size_percent ?? 20 : tvForm.overlay_size_percent;
                        const leftPct = tvForm.overlay_playlist_enabled ? selectedPlaylistItem?.overlay_left_percent ?? 20 : tvForm.overlay_left_percent;
                        const bottomPct = tvForm.overlay_playlist_enabled ? selectedPlaylistItem?.overlay_bottom_percent ?? 25 : tvForm.overlay_bottom_percent;
                        const overlayPosition = tvForm.overlay_playlist_enabled ? selectedPlaylistItem?.position ?? "bottom" : tvForm.overlay_position;
                        const commonClasses = "absolute z-10 overflow-hidden border-2 border-dashed border-blue-400/60 bg-blue-600/15 backdrop-blur-[2px] transition-all duration-200";
                        const contentClasses = "h-full w-full object-cover opacity-80";

                        if (overlayPosition === "bottom") {
                          return (
                            <div className={`${commonClasses} bottom-0 left-0 right-0`} style={{ height: `${sizePct}%` }}>
                              {overlayContent?.type === "image" ? <img className={contentClasses} src={overlayContent.url} alt="" /> : null}
                              {overlayContent?.type === "video" ? <video className={contentClasses} src={overlayContent.url} muted autoPlay loop playsInline /> : null}
                              <span className="absolute left-2 top-1.5 rounded bg-blue-600/80 px-1.5 py-0.5 text-[10px] font-bold text-white">Overlay</span>
                            </div>
                          );
                        }

                        if (overlayPosition === "top") {
                          return (
                            <div className={`${commonClasses} left-0 right-0 top-0`} style={{ height: `${sizePct}%` }}>
                              {overlayContent?.type === "image" ? <img className={contentClasses} src={overlayContent.url} alt="" /> : null}
                              {overlayContent?.type === "video" ? <video className={contentClasses} src={overlayContent.url} muted autoPlay loop playsInline /> : null}
                              <span className="absolute left-2 bottom-1.5 rounded bg-blue-600/80 px-1.5 py-0.5 text-[10px] font-bold text-white">Overlay</span>
                            </div>
                          );
                        }

                        if (overlayPosition === "left") {
                          return (
                            <div className={`${commonClasses} bottom-0 left-0 top-0`} style={{ width: `${sizePct}%` }}>
                              {overlayContent?.type === "image" ? <img className={contentClasses} src={overlayContent.url} alt="" /> : null}
                              {overlayContent?.type === "video" ? <video className={contentClasses} src={overlayContent.url} muted autoPlay loop playsInline /> : null}
                              <span className="absolute right-1.5 top-1.5 rounded bg-blue-600/80 px-1.5 py-0.5 text-[10px] font-bold text-white">Overlay</span>
                            </div>
                          );
                        }

                        if (overlayPosition === "right") {
                          return (
                            <div className={`${commonClasses} bottom-0 right-0 top-0`} style={{ width: `${sizePct}%` }}>
                              {overlayContent?.type === "image" ? <img className={contentClasses} src={overlayContent.url} alt="" /> : null}
                              {overlayContent?.type === "video" ? <video className={contentClasses} src={overlayContent.url} muted autoPlay loop playsInline /> : null}
                              <span className="absolute left-1.5 top-1.5 rounded bg-blue-600/80 px-1.5 py-0.5 text-[10px] font-bold text-white">Overlay</span>
                            </div>
                          );
                        }

                        if (overlayPosition === "L") {
                          const lClipPath = `polygon(0% 0%, ${leftPct}% 0%, ${leftPct}% ${100 - bottomPct}%, 100% ${100 - bottomPct}%, 100% 100%, 0% 100%)`;
                          const lOverlayClasses = "absolute inset-0 z-10 pointer-events-none overflow-hidden border-2 border-dashed border-blue-400/60 bg-blue-600/15 transition-all duration-200";

                          return (
                            <div className={lOverlayClasses} style={{ clipPath: lClipPath }}>
                              {overlayContent?.type === "image" ? <img className={contentClasses} src={overlayContent.url} alt="" /> : null}
                              {overlayContent?.type === "video" ? <video className={contentClasses} src={overlayContent.url} muted autoPlay loop playsInline /> : null}
                              <span className="absolute left-2 top-1.5 z-10 rounded bg-blue-600/80 px-1.5 py-0.5 text-[10px] font-bold text-white">Overlay</span>
                            </div>
                          );
                        }

                        return null;
                      })()
                    ) : null}
                  </div>
                </div>
              </div>
            </Card>
            </div>
            <Card
              className="flex flex-col overflow-hidden p-3.5 xl:h-[var(--tv-live-preview-height)] xl:max-h-[var(--tv-live-preview-height)]"
              style={tvLivePanelHeightStyle}
            >
              <div className="min-h-0 flex-1">
                <div className="grid h-full content-start gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-slate-950">Configuracion de captura</h3>
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-500">TV Live</span>
                </div>
                {!isClientScope ? (
                  <div className="grid min-w-0 grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs sm:grid-cols-[minmax(0,1fr)_70px_70px_58px]">
                    <div className="min-w-0">
                      <span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">Source</span>
                      <div className="mt-1 min-w-0 truncate rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold text-slate-700">
                        {device.capture_devices.length > 0
                          ? (() => {
                              const cd = device.capture_devices.find((d) => d.capture_id === tvForm.input_source) ?? device.capture_devices[0];
                              return cd.name || "Capturadora detectada";
                            })()
                          : tvForm.input_source}
                      </div>
                    </div>
                    <label className="min-w-0">
                      <span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">Width</span>
                      <input
                        className="mt-1 w-full min-w-0 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                        min={1} type="number" value={tvForm.input_width}
                        onChange={(event) => updateTvForm("input_width", Number(event.target.value))}
                      />
                    </label>
                    <label className="min-w-0">
                      <span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">Height</span>
                      <input
                        className="mt-1 w-full min-w-0 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                        min={1} type="number" value={tvForm.input_height}
                        onChange={(event) => updateTvForm("input_height", Number(event.target.value))}
                      />
                    </label>
                    <label className="min-w-0">
                      <span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">FPS</span>
                      <input
                        className="mt-1 w-full min-w-0 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                        min={1} type="number" value={tvForm.input_framerate}
                        onChange={(event) => updateTvForm("input_framerate", Number(event.target.value))}
                      />
                    </label>
                  </div>
                ) : null}
                <div className="grid gap-2.5 rounded-lg border border-slate-200 bg-white p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-700">Overlay / banner</span>
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
                      <input className="h-4 w-4 accent-blue-600" type="checkbox" checked={tvForm.overlay_enabled} onChange={(event) => updateTvForm("overlay_enabled", event.target.checked)} />
                      Activado
                    </label>
                  </div>
                  <div className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2 text-xs sm:grid-cols-[minmax(0,1fr)_76px_84px]">
                    <label className="inline-flex min-w-0 items-center gap-2 px-1 font-bold text-slate-700">
                      <input className="h-4 w-4 accent-blue-600" type="checkbox" checked={tvForm.overlay_playlist_enabled} onChange={(event) => updateTvForm("overlay_playlist_enabled", event.target.checked)} />
                      <span className="truncate">Playlist</span>
                    </label>
                    {tvForm.overlay_playlist_enabled ? (
                      <>
                        <label className="grid min-w-0 gap-0.5">
                          <span className="text-[10px] font-bold text-slate-700">Oculto</span>
                          <input className="w-full min-w-0 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100" min={0} type="number" value={tvForm.hidden_seconds} onChange={(event) => updateTvForm("hidden_seconds", Number(event.target.value))} />
                        </label>
                        <label className="grid min-w-0 gap-0.5">
                          <span className="truncate text-[10px] font-bold text-slate-700">Transicion</span>
                          <input className="w-full min-w-0 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100" min={0} type="number" value={tvForm.transition_seconds} onChange={(event) => updateTvForm("transition_seconds", Number(event.target.value))} />
                        </label>
                      </>
                    ) : null}
                  </div>

                  {!tvForm.overlay_playlist_enabled ? (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="grid gap-1">
                          <span className="text-[11px] font-bold text-slate-700">Posicion</span>
                          <Select
                            value={tvForm.overlay_position}
                            options={[
                              { value: "bottom", label: "Bottom" },
                              { value: "top", label: "Top" },
                              { value: "left", label: "Left" },
                              { value: "right", label: "Right" },
                              { value: "L", label: "Forma L" },
                            ]}
                            onChange={(value) => updateTvForm("overlay_position", value as TvOverlayPosition)}
                          />
                        </label>
                        {tvForm.overlay_position !== "L" ? (
                          <label className="grid gap-1">
                            <span className="text-[11px] font-bold text-slate-700">Tamano</span>
                            <Select
                              value={String(tvForm.overlay_size_percent)}
                              options={[{ value: "20", label: "20%" }, { value: "25", label: "25%" }]}
                              onChange={(value) => updateTvForm("overlay_size_percent", Number(value) === 20 ? 20 : 25)}
                            />
                          </label>
                        ) : null}
                      </div>
                      <label className="grid gap-1">
                        <span className="text-[11px] font-bold text-slate-700">Visibilidad</span>
                        <Select
                          value={tvForm.visibility_mode}
                          options={[{ value: "permanent", label: "Permanente" }, { value: "timed", label: "Por tiempos" }]}
                          onChange={(value) => updateTvForm("visibility_mode", value as TvOverlayVisibilityMode)}
                        />
                      </label>
                      {tvForm.overlay_position === "L" ? (
                        <div className="grid min-w-0 grid-cols-[repeat(2,minmax(0,1fr))] gap-2">
                          <label className="grid min-w-0 gap-1">
                            <span className="text-[11px] font-bold text-slate-700">Left %</span>
                            <input className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100" min={1} max={50} type="number" value={tvForm.overlay_left_percent} onChange={(event) => updateTvForm("overlay_left_percent", Number(event.target.value))} />
                          </label>
                          <label className="grid min-w-0 gap-1">
                            <span className="text-[11px] font-bold text-slate-700">Bottom %</span>
                            <input className="w-full rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100" min={1} max={50} type="number" value={tvForm.overlay_bottom_percent} onChange={(event) => updateTvForm("overlay_bottom_percent", Number(event.target.value))} />
                          </label>
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <div className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-slate-700">Items de playlist</span>
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-white px-2 py-0.5 text-[10px] font-bold text-slate-500">{tvForm.overlay_playlist_items.length}</span>
                          <button
                            className={`rounded px-2 py-0.5 text-[10px] font-bold transition ${
                              isAddingPlaylistItem ? "bg-blue-600 text-white" : "bg-white text-blue-700 hover:bg-blue-50"
                            }`}
                            type="button"
                            onClick={() => {
                              setIsAddingPlaylistItem(true);
                              setStatusMessage("Elige una imagen o video de la galeria para agregarlo como nuevo item.");
                            }}
                          >
                            Agregar item
                          </button>
                        </div>
                      </div>
                      {tvForm.overlay_playlist_items.length ? (
                        <div className={`flex gap-2 pb-1 ${tvForm.overlay_playlist_items.length > 3 ? "overflow-x-auto" : "overflow-x-visible"}`}>
                          {tvForm.overlay_playlist_items.map((item, index) => (
                            <button
                              key={item.id}
                              className={`relative min-w-[78px] max-w-[78px] rounded-md border px-1.5 py-1.5 pr-2 text-left text-[10px] transition ${
                                selectedPlaylistItemId === item.id
                                  ? "border-blue-300 bg-blue-50 text-blue-800 shadow-sm"
                                  : "border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:bg-white"
                              }`}
                              type="button"
                              onClick={() => {
                                setSelectedPlaylistItemId(item.id);
                                setIsAddingPlaylistItem(false);
                              }}
                            >
                              <span className="absolute right-1 top-1 text-[9px] font-black leading-none text-slate-500">
                                {item.duration_seconds}s
                              </span>
                              <span className="block pr-7 text-[9px] font-black uppercase tracking-wide">#{index + 1}</span>
                              <span className="mt-0.5 block truncate font-bold" title={item.content_name || item.content_url}>
                                {item.content_name || item.content_url}
                              </span>
                              <span className="mt-1 grid gap-0.5 text-[9px] font-bold">
                                <span className="truncate rounded bg-slate-100 px-1 py-0.5">{item.position}</span>
                              </span>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p className="rounded border border-dashed border-slate-200 bg-white p-2 text-[11px] font-semibold text-slate-500">
                          Agrega imagenes o videos desde la galeria para armar la playlist.
                        </p>
                      )}
                      {selectedPlaylistItem ? (
                        <div className="grid gap-1.5 rounded-md border border-slate-200 bg-white p-1.5">
                          <div className="flex items-center justify-between gap-2 leading-none">
                            <span className="truncate text-[11px] font-bold text-slate-700">
                              Item #{selectedPlaylistItemIndex >= 0 ? selectedPlaylistItemIndex + 1 : 1}
                            </span>
                            <button className="shrink-0 text-[10px] font-bold text-red-600 hover:text-red-700" type="button" onClick={() => removePlaylistItem(selectedPlaylistItem.id)}>
                              Eliminar
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <label className="grid gap-0.5">
                              <span className="text-[10px] font-bold text-slate-700">Posicion</span>
                              <Select
                                className="app-select-compact"
                                value={selectedPlaylistItem.position}
                                options={[
                                  { value: "bottom", label: "Bottom" },
                                  { value: "top", label: "Top" },
                                  { value: "left", label: "Left" },
                                  { value: "right", label: "Right" },
                                  { value: "L", label: "Forma L" },
                                ]}
                                onChange={(value) => updatePlaylistItem(selectedPlaylistItem.id, { position: value as TvOverlayPosition })}
                              />
                            </label>
                            {selectedPlaylistItem.position !== "L" ? (
                              <label className="grid gap-0.5">
                                <span className="text-[10px] font-bold text-slate-700">Tamano</span>
                                <Select
                                  className="app-select-compact"
                                  value={String(selectedPlaylistItem.overlay_size_percent)}
                                  options={[{ value: "20", label: "20%" }, { value: "25", label: "25%" }]}
                                  onChange={(value) => updatePlaylistItem(selectedPlaylistItem.id, { overlay_size_percent: Number(value) === 20 ? 20 : 25 })}
                                />
                              </label>
                            ) : null}
                          </div>
                          {selectedPlaylistItem.position === "L" ? (
                            <div className="grid grid-cols-2 gap-1.5">
                              <label className="grid gap-0.5">
                                <span className="text-[10px] font-bold text-slate-700">Left %</span>
                                <input className="w-full rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium" min={1} max={50} type="number" value={selectedPlaylistItem.overlay_left_percent} onChange={(event) => updatePlaylistItem(selectedPlaylistItem.id, { overlay_left_percent: Number(event.target.value) })} />
                              </label>
                              <label className="grid gap-0.5">
                                <span className="text-[10px] font-bold text-slate-700">Bottom %</span>
                                <input className="w-full rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium" min={1} max={50} type="number" value={selectedPlaylistItem.overlay_bottom_percent} onChange={(event) => updatePlaylistItem(selectedPlaylistItem.id, { overlay_bottom_percent: Number(event.target.value) })} />
                              </label>
                            </div>
                          ) : null}
                          <div className="grid grid-cols-2 gap-1.5">
                            <label className="grid gap-0.5">
                              <span className="text-[10px] font-bold text-slate-700">Duracion</span>
                              <input className="w-full rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium" min={1} type="number" value={selectedPlaylistItem.duration_seconds} onChange={(event) => updatePlaylistItem(selectedPlaylistItem.id, { duration_seconds: Number(event.target.value) })} />
                            </label>
                            <label className="grid gap-0.5">
                              <span className="text-[10px] font-bold text-slate-700">Ajuste</span>
                              <Select
                                className="app-select-compact"
                                value={selectedPlaylistItem.fit_mode}
                                options={CONTENT_FIT_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
                                onChange={(value) => updatePlaylistItem(selectedPlaylistItem.id, { fit_mode: value as ContentFitMode })}
                              />
                            </label>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  )}
                  {!tvForm.overlay_playlist_enabled && tvForm.visibility_mode === "timed" ? (
                    <div className="grid grid-cols-[repeat(3,minmax(0,1fr))] gap-2">
                      <label className="grid min-w-0 gap-1">
                        <span className="text-[11px] font-bold text-slate-700">Visible</span>
                        <input className="w-full min-w-0 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100" min={1} type="number" value={tvForm.visible_seconds} onChange={(event) => updateTvForm("visible_seconds", Number(event.target.value))} />
                      </label>
                      <label className="grid min-w-0 gap-1">
                        <span className="text-[11px] font-bold text-slate-700">Oculto</span>
                        <input className="w-full min-w-0 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100" min={0} type="number" value={tvForm.hidden_seconds} onChange={(event) => updateTvForm("hidden_seconds", Number(event.target.value))} />
                      </label>
                      <label className="grid min-w-0 gap-1">
                        <span className="truncate text-[11px] font-bold text-slate-700">Transicion</span>
                        <input className="w-full min-w-0 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100" min={0} type="number" value={tvForm.transition_seconds} onChange={(event) => updateTvForm("transition_seconds", Number(event.target.value))} />
                      </label>
                    </div>
                  ) : null}
                </div>
                <div className={`grid ${hasTvLiveLocalChanges ? "grid-cols-2 gap-1.5" : "grid-cols-1 gap-2"}`}>
                  <Button className={`w-full text-xs ${hasTvLiveLocalChanges ? "gap-1 px-2 py-1.5" : ""}`} variant="primary" onClick={handleTvConfigSave}>
                    <MaterialIcon className={hasTvLiveLocalChanges ? "text-sm" : "text-base"}>save</MaterialIcon>
                    Guardar borrador
                  </Button>
                  {hasTvLiveLocalChanges ? (
                    <button
                      className="inline-flex w-full items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold text-slate-600 transition hover:border-sky-200 hover:bg-sky-50 hover:text-sky-700"
                      type="button"
                      onClick={handleDiscardTvLiveLocalChanges}
                    >
                      <MaterialIcon className="text-sm">undo</MaterialIcon>
                      Descartar cambios
                    </button>
                  ) : null}
                </div>
                </div>
              </div>
            </Card>
          </div>
        ) : (
          <Card className="p-0 shadow-sm">
            <div className="p-2.5">
              <div className="rounded-lg bg-slate-100 p-2.5">
                <div
                  className="relative mx-auto w-full"
                  style={{
                    aspectRatio: `${bounds.width} / ${bounds.height}`,
                    maxHeight: "68vh",
                  }}
                >
                  {detectedScreens.map((screen) => {
                    const left = ((screen.x - bounds.minX) / bounds.width) * 100;
                    const top = ((screen.y - bounds.minY) / bounds.height) * 100;
                    const width = (screen.width / bounds.width) * 100;
                    const height = (screen.height / bounds.height) * 100;
                    const content = getContentItem(screen.output_name);

                    return (
                      <div
                        key={screen.id}
                        className="absolute rounded-xl bg-slate-950 p-[clamp(6px,0.8vw,14px)] shadow-[0_18px_45px_rgba(15,23,42,0.25)]"
                        style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }}
                      >
                        <div className="relative h-full overflow-hidden rounded-lg border border-slate-700 bg-slate-900">
                          {content?.type === "image" ? <img className="h-full w-full object-cover" style={{ transform: `rotate(${screen.rotation || 0}deg)` }} src={content.url} alt="" /> : null}
                          {content?.type === "video" ? <video className="h-full w-full object-cover" style={{ transform: `rotate(${screen.rotation || 0}deg)` }} src={content.url} muted loop autoPlay playsInline /> : null}
                          {!content ? (
                            <div className="grid h-full place-items-center text-center text-white">
                              <div>
                                <MaterialIcon className="text-3xl text-slate-400">connected_tv</MaterialIcon>
                                <p className="mt-1 text-sm font-semibold">{screen.output_name}</p>
                                <p className="mt-0.5 text-xs text-slate-400">{screen.resolution}</p>
                              </div>
                            </div>
                          ) : null}
                          <span className="absolute left-2 top-2 rounded bg-black/65 px-2 py-1 text-xs font-semibold text-white">{screen.output_name}</span>
                          <span className="absolute bottom-2 right-2 rounded bg-black/55 px-2 py-1 text-[11px] font-semibold text-slate-100">{screen.resolution} / {screen.rotation || 0}deg</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </Card>
        )}

        <Card className="min-w-0 p-4 shadow-sm">
          <div className="mb-3 flex gap-1.5">
            {[
              { key: "favorites" as const, label: "Favoritos", icon: "star" },
              { key: "images" as const, label: "Imagenes", icon: "image" },
              { key: "videos" as const, label: "Videos", icon: "movie" },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                  galleryTab === tab.key
                    ? "border-blue-200 bg-blue-50 text-blue-700"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                }`}
                onClick={() => setGalleryTab(tab.key)}
              >
                <MaterialIcon className="text-sm">{tab.icon}</MaterialIcon>
                {tab.label}
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">
                  {tab.key === "favorites"
                    ? favoriteMediaUrls.length
                    : mediaItems.filter((item) => tab.key === "images" ? item.type === "image" : item.type === "video").length}
                </span>
              </button>
            ))}
          </div>

          {(() => {
            const activeItems = galleryTab === "favorites"
              ? mediaItems.filter((item) => favoriteMediaUrls.includes(item.url))
              : galleryTab === "images"
              ? mediaItems.filter((item) => item.type === "image")
              : mediaItems.filter((item) => item.type === "video");

            if (!activeItems.length) {
              return (
                <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-500">
                  No hay contenido en {galleryTab === "favorites" ? "favoritos" : galleryTab === "images" ? "imagenes" : "videos"}.
                </div>
              );
            }

            return (
              <div className="flex gap-3 overflow-x-auto pb-2">
                {activeItems.map((item) => {
                  const isAssigned = tvForm.overlay_playlist_enabled && device.mode === "tv_live"
                    ? tvForm.overlay_playlist_items.some((playlistItem) => playlistItem.content_url === item.url)
                    : selectedTargetKey ? getContentValue(selectedTargetKey) === item.url : false;
                  const isFavorite = galleryTab !== "favorites" && favoriteMediaUrls.includes(item.url);

                  return (
                    <article
                      key={`${galleryTab}-${item.url}`}
                      className={`group w-52 shrink-0 overflow-hidden rounded-lg border bg-white text-left shadow-sm transition hover:border-blue-300 hover:shadow-md ${
                        isAssigned ? "border-blue-500 ring-2 ring-blue-100" : "border-slate-200"
                      }`}
                    >
                      <button
                        className="block w-full text-left"
                        type="button"
                        onClick={() => {
                          if (device.mode === "tv_live" && tvForm.overlay_playlist_enabled) {
                            if (isAddingPlaylistItem || !selectedPlaylistItem) {
                              addPlaylistItem(item);
                            } else {
                              replacePlaylistItemContent(selectedPlaylistItem.id, item);
                            }
                            return;
                          }

                          if (!selectedTargetKey) {
                            setStatusMessage("Selecciona una pantalla antes de asignar contenido.");
                            return;
                          }
                          handleContentChange(selectedTargetKey, item.url);
                        }}
                      >
                        <div className="aspect-video overflow-hidden bg-slate-900">
                          {item.type === "image" ? <img className="h-full w-full object-cover transition group-hover:scale-[1.02]" src={item.url} alt="" /> : null}
                          {item.type === "video" ? <video className="h-full w-full object-cover" src={item.url} muted loop playsInline /> : null}
                        </div>
                        <div className="flex items-center justify-between gap-1 p-2">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-slate-900">{item.name}</p>
                            <p className="mt-0.5 text-[10px] font-medium text-slate-500">{item.type === "video" ? "Video" : "Imagen"}</p>
                          </div>
                          {galleryTab !== "favorites" ? (
                            <button
                              type="button"
                              className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs transition ${
                                isFavorite ? "text-amber-500" : "text-slate-300 hover:text-amber-400"
                              }`}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleFavoriteMedia(item.url);
                              }}
                              title={isFavorite ? "Quitar de favoritos" : "Agregar a favoritos"}
                            >
                              <MaterialIcon className="text-sm">{isFavorite ? "star" : "star_border"}</MaterialIcon>
                            </button>
                          ) : null}
                        </div>
                      </button>
                      <div className="border-t border-slate-100 px-2 py-1">
                        <span className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${isAssigned ? "bg-blue-50 text-blue-700" : "bg-slate-100 text-slate-500"}`}>
                          {tvForm.overlay_playlist_enabled && device.mode === "tv_live"
                            ? isAssigned ? "En playlist" : isAddingPlaylistItem || !selectedPlaylistItem ? "Agregar" : "Reemplazar"
                            : isAssigned ? (selectedTarget?.label || "Asignado") : "Elegir"}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            );
          })()}
        </Card>
      </div>
    </section>
  );
}
