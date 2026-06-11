import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { MaterialIcon } from "../../components/admin/adminShared";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Toast from "../../components/ui/Toast";
import {
  GAP_BETWEEN_SCREENS,
  SCREEN_PREVIEW_FLOOR_WIDTH,
  SCREEN_PREVIEW_MAX_WIDTH,
  WORKSPACE_EDGE_PADDING,
  WORKSPACE_HEADER_OFFSET,
  WORKSPACE_MIN_HEIGHT,
  WORKSPACE_VISIBLE_MIN_HEIGHT,
  compareOutputName,
  getBoardBounds,
  getCellFromLayout,
  getContentTargetLabels,
  getDefaultFitModeForContentType,
  getDefaultFitModeForMedia,
  getDetectedScreens,
  getDirectionFromDrag,
  getLayoutFromCell,
  getOrientationFromDimensions,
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
import IndividualScreenInspector from "../../features/devices/components/IndividualScreenInspector";
import IndividualScreenWorkspace from "../../features/devices/components/IndividualScreenWorkspace";
import MediaGalleryPanel from "../../features/devices/components/MediaGalleryPanel";
import TvLiveCaptureConfigPanel from "../../features/devices/components/TvLiveCaptureConfigPanel";
import TvLivePreviewPanel from "../../features/devices/components/TvLivePreviewPanel";
import VideowallPreviewPanel from "../../features/devices/components/VideowallPreviewPanel";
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
            <IndividualScreenWorkspace
              configuredCaptureIsMissing={configuredCapture?.is_detected === false}
              detectedScreensCount={detectedScreens.length}
              freeLayoutMetrics={freeLayoutMetrics}
              getContentFitMode={getContentFitMode}
              getContentItem={getContentItem}
              hasPendingLayoutSave={hasPendingLayoutSave}
              hasUnconfirmedScreens={hasUnconfirmedScreens}
              isEditingDistribution={isEditingDistribution}
              isTransmitting={isTransmitting}
              latestHardwareReport={latestHardwareReport}
              layoutScreens={layoutScreens}
              missingScreensCount={missingScreens.length}
              missingScreensWithContentCount={missingScreensWithContent.length}
              screenDragState={screenDragState}
              selectedTargetKey={selectedTargetKey}
              workspaceRef={workspaceRef}
              onCancelDistributionEdit={handleCancelDistributionEdit}
              onClearScreenDrag={clearScreenDrag}
              onRestoreDetectedDistribution={handleRestoreDetectedDistribution}
              onSaveScreenLayout={handleSaveScreenLayout}
              onScreenPointerDown={handleScreenPointerDown}
              onScreenPointerMove={handleScreenPointerMove}
              onScreenPointerUp={handleScreenPointerUp}
              onSelectTarget={setSelectedTargetKey}
              onSetEditingDistribution={setIsEditingDistribution}
              onTransmitContent={handleTransmitContent}
            />

            <IndividualScreenInspector
              hasSelectedOrientationMismatch={hasSelectedOrientationMismatch}
              isEditingDistribution={isEditingDistribution}
              selectedContentFitMode={selectedContentFitMode}
              selectedContentItem={selectedContentItem}
              selectedContentOrientation={selectedContentOrientation}
              selectedScreen={selectedScreen}
              selectedScreenOrientation={selectedScreenOrientation}
              onChooseContent={() => setStatusMessage("Elige contenido desde la galeria multimedia.")}
              onClearContent={handleClearContent}
              onFitModeChange={handleFitModeChange}
              onMoveSelectedScreen={handleMoveSelectedScreen}
              onRotationChange={handleRotationChange}
            />
          </div>
        ) : device.mode === "videowall" ? (
          <VideowallPreviewPanel
            bounds={bounds}
            detectedScreens={detectedScreens}
            device={device}
            getContentFitMode={getContentFitMode}
            getContentItem={getContentItem}
            hasWallOrderChanged={hasWallOrderChanged}
            isTransmitting={isTransmitting}
            selectedSwapIndex={selectedSwapIndex}
            virtualWallScreens={virtualWallScreens}
            onContentFitModeChange={handleFitModeChange}
            onTransmit={handleTransmitContent}
            onWallScreenClick={handleWallScreenClick}
          />
        ) : device.mode === "tv_live" ? (
          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_390px]">
            <div ref={setTvLivePreviewElement} className="min-w-0">
              <TvLivePreviewPanel
                detectedScreensCount={detectedScreens.length}
                device={device}
                getOverlayContentItem={() => getContentItem("overlay")}
                isTransmitting={isTransmitting}
                mediaItems={mediaItems}
                selectedPlaylistItem={selectedPlaylistItem}
                tvForm={tvForm}
                tvLivePublicationState={tvLivePublicationState}
                onTransmit={handleTransmitContent}
              />
            </div>
            <TvLiveCaptureConfigPanel
              device={device}
              hasTvLiveLocalChanges={hasTvLiveLocalChanges}
              isAddingPlaylistItem={isAddingPlaylistItem}
              isClientScope={isClientScope}
              panelHeightStyle={tvLivePanelHeightStyle}
              selectedPlaylistItem={selectedPlaylistItem}
              selectedPlaylistItemId={selectedPlaylistItemId}
              selectedPlaylistItemIndex={selectedPlaylistItemIndex}
              setIsAddingPlaylistItem={setIsAddingPlaylistItem}
              setSelectedPlaylistItemId={setSelectedPlaylistItemId}
              setStatusMessage={setStatusMessage}
              tvForm={tvForm}
              updatePlaylistItem={updatePlaylistItem}
              updateTvForm={updateTvForm}
              removePlaylistItem={removePlaylistItem}
              onDiscardLocalChanges={handleDiscardTvLiveLocalChanges}
              onSaveDraft={handleTvConfigSave}
            />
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

        <MediaGalleryPanel
          favoriteMediaUrls={favoriteMediaUrls}
          galleryTab={galleryTab}
          isAddingPlaylistItem={isAddingPlaylistItem}
          isTvLivePlaylistMode={tvForm.overlay_playlist_enabled && device.mode === "tv_live"}
          mediaItems={mediaItems}
          playlistContentUrls={tvForm.overlay_playlist_items.map((item) => item.content_url)}
          selectedContentUrl={selectedTargetKey ? getContentValue(selectedTargetKey) : ""}
          selectedPlaylistItem={selectedPlaylistItem}
          selectedTargetKey={selectedTargetKey}
          selectedTargetLabel={selectedTarget?.label}
          onSelectMedia={(item) => {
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
          onTabChange={setGalleryTab}
          onToggleFavorite={toggleFavoriteMedia}
        />
      </div>
    </section>
  );
}
