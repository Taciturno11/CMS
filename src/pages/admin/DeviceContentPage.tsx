import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { MaterialIcon } from "../../components/admin/adminShared";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Select from "../../components/ui/Select";
import Toast from "../../components/ui/Toast";
import { getDevice, updateDeviceContent, updateDeviceScreen, updateDeviceScreensLayout, updateDeviceTvConfig } from "../../features/devices/deviceApi";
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
};

type DraftScreenLayout = Record<string, { x: number; y: number }>;
type MoveDirection = "left" | "right" | "top" | "below";
type ScreenCell = {
  col: number;
  row: number;
};
type ScreenDragGesture = {
  outputName: string;
  pointerId: number;
  startX: number;
  startY: number;
};
type ScreenDragState = {
  outputName: string;
  deltaX: number;
  deltaY: number;
};
type MediaDimensions = {
  width: number;
  height: number;
};
type MediaOrientation = "landscape" | "portrait" | "square" | "unknown";
type ContentFitMode = "contain" | "cover" | "center";

const BOARD_CELL_WIDTH = 1920;
const BOARD_CELL_HEIGHT = 1080;
const DRAG_SNAP_THRESHOLD = 36;
const SCREEN_PREVIEW_MAX_WIDTH = 900;
const SCREEN_PREVIEW_FLOOR_WIDTH = 300;
const WORKSPACE_MIN_HEIGHT = 640;
const WORKSPACE_VISIBLE_MIN_HEIGHT = 620;
const WORKSPACE_HEADER_OFFSET = 86;
const WORKSPACE_EDGE_PADDING = 16;
const GAP_BETWEEN_SCREENS = 8;
const CONTENT_FIT_OPTIONS: Array<{ value: ContentFitMode; label: string; description: string }> = [
  { value: "contain", label: "Ajustar", description: "Muestra todo el contenido sin recortar." },
  { value: "cover", label: "Rellenar", description: "Llena la pantalla y puede recortar bordes." },
  { value: "center", label: "Centrar", description: "Centra la pieza y solo reduce si no entra." },
];
const MOVE_DIRECTIONS: Array<{ value: MoveDirection; label: string; icon: string }> = [
  { value: "left", label: "Izquierda", icon: "keyboard_arrow_left" },
  { value: "right", label: "Derecha", icon: "keyboard_arrow_right" },
  { value: "top", label: "Arriba", icon: "keyboard_arrow_up" },
  { value: "below", label: "Abajo", icon: "keyboard_arrow_down" },
];

function getContentTargetLabels(device: DeviceDetail) {
  if (device.mode === "videowall") {
    return [{ key: "videowall", label: "Videowall" }];
  }

  if (device.mode === "tv_live") {
    return [{ key: "overlay", label: "Overlay" }];
  }

  return device.screens.filter((screen) => screen.is_detected !== false).map((screen) => ({ key: screen.output_name, label: screen.output_name }));
}

function getDetectedScreens(device: DeviceDetail) {
  return device.screens.filter((screen) => screen.is_detected !== false);
}

function getBoardBounds(screens: DeviceScreen[]) {
  if (!screens.length) return { minX: 0, minY: 0, width: 1920, height: 1080 };
  const minX = Math.min(...screens.map((screen) => screen.x));
  const minY = Math.min(...screens.map((screen) => screen.y));
  const maxX = Math.max(...screens.map((screen) => screen.x + (screen.width > 0 ? screen.width : 1920)));
  const maxY = Math.max(...screens.map((screen) => screen.y + (screen.height > 0 ? screen.height : 1080)));

  return {
    minX,
    minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

function getScreenOrderName(outputName: string) {
  const match = outputName.match(/(\d+)$/);
  return {
    number: match ? Number(match[1]) : Number.MAX_SAFE_INTEGER,
    name: outputName,
  };
}

function compareOutputName(first: string, second: string) {
  const firstOrder = getScreenOrderName(first);
  const secondOrder = getScreenOrderName(second);

  if (firstOrder.number !== secondOrder.number) return firstOrder.number - secondOrder.number;
  return firstOrder.name.localeCompare(secondOrder.name);
}

function sortScreensByAgentPosition(screens: DeviceScreen[]) {
  return [...screens].sort((first, second) => first.y - second.y || first.x - second.x || compareOutputName(first.output_name, second.output_name));
}

function getScreenPosition(screen: DeviceScreen, source: "layout" | "detected") {
  return source === "detected"
    ? { x: screen.detected_x ?? screen.x, y: screen.detected_y ?? screen.y }
    : { x: screen.x, y: screen.y };
}

function getCellKey(cell: ScreenCell) {
  return `${cell.col}:${cell.row}`;
}

function getLayoutFromCell(cell: ScreenCell) {
  return {
    x: cell.col * BOARD_CELL_WIDTH,
    y: cell.row * BOARD_CELL_HEIGHT,
  };
}

function getCellFromLayout(position: { x: number; y: number }): ScreenCell {
  return {
    col: Math.round(position.x / BOARD_CELL_WIDTH),
    row: Math.round(position.y / BOARD_CELL_HEIGHT),
  };
}

function getNextFreeCell(occupiedCells: Set<string>): ScreenCell {
  for (let row = 0; row < 20; row += 1) {
    for (let col = 0; col < 20; col += 1) {
      const candidate = { col, row };
      if (!occupiedCells.has(getCellKey(candidate))) return candidate;
    }
  }

  return { col: occupiedCells.size, row: 0 };
}

function normalizeScreenLayout(screens: DeviceScreen[], source: "layout" | "detected" = "layout"): DraftScreenLayout {
  const occupiedPositions = new Set<string>();
  const result: DraftScreenLayout = {};
  const sourceScreens = screens.map((screen) => ({ ...screen, ...getScreenPosition(screen, source) }));
  const orderedScreens = sortScreensByAgentPosition(sourceScreens);
  const baseScreen = orderedScreens[0];

  if (!baseScreen) return result;

  const uniqueX = [...new Set(sourceScreens.map((screen) => screen.x))].sort((first, second) => first - second);
  const uniqueY = [...new Set(sourceScreens.map((screen) => screen.y))].sort((first, second) => first - second);
  const baseCol = Math.max(0, uniqueX.indexOf(baseScreen.x));
  const baseRow = Math.max(0, uniqueY.indexOf(baseScreen.y));

  result[baseScreen.output_name] = getLayoutFromCell({ col: 0, row: 0 });
  occupiedPositions.add(getCellKey({ col: 0, row: 0 }));

  orderedScreens
    .filter((screen) => screen.output_name !== baseScreen.output_name)
    .forEach((screen) => {
      const rawCol = uniqueX.indexOf(screen.x);
      const rawRow = uniqueY.indexOf(screen.y);
      const inferredCell = {
        col: rawCol >= 0 ? rawCol - baseCol : 0,
        row: rawRow >= 0 ? rawRow - baseRow : 0,
      };
      const needsFallback = occupiedPositions.has(getCellKey(inferredCell));
      const cell = needsFallback ? getNextFreeCell(occupiedPositions) : inferredCell;
      const position = getLayoutFromCell(cell);

      occupiedPositions.add(getCellKey(cell));
      result[screen.output_name] = position;
    });

  return result;
}

function normalizeDraftLayoutToBase(screens: DeviceScreen[], draftLayout: DraftScreenLayout): DraftScreenLayout {
  const occupiedCells = new Set<string>();
  const result: DraftScreenLayout = {};
  const orderedScreens = [...screens].sort((first, second) => compareOutputName(first.output_name, second.output_name));
  const cells = orderedScreens.map((screen) => getCellFromLayout(draftLayout[screen.output_name] ?? screen));
  const baseScreen = orderedScreens.find((screen) => screen.output_name === "HDMI-1") ?? orderedScreens[0];
  const baseCell = baseScreen ? getCellFromLayout(draftLayout[baseScreen.output_name] ?? baseScreen) : { col: 0, row: 0 };

  orderedScreens.forEach((screen) => {
    const draft = draftLayout[screen.output_name] ?? screen;
    const currentCell = getCellFromLayout(draft);
    const preferredCell = { col: currentCell.col - baseCell.col, row: currentCell.row - baseCell.row };
    const needsFallback = occupiedCells.has(getCellKey(preferredCell));
    const cell = needsFallback ? getNextFreeCell(occupiedCells) : preferredCell;

    occupiedCells.add(getCellKey(cell));
    result[screen.output_name] = getLayoutFromCell(cell);
  });

  return result;
}

function getOccupiedCells(screens: DeviceScreen[], draftLayout: DraftScreenLayout) {
  return screens.reduce<Map<string, string>>((result, screen) => {
    const draft = draftLayout[screen.output_name] ?? screen;
    result.set(getCellKey(getCellFromLayout(draft)), screen.output_name);
    return result;
  }, new Map());
}

function getNeighborCell(cell: ScreenCell, direction: MoveDirection): ScreenCell {
  return {
    col: cell.col + (direction === "left" ? -1 : direction === "right" ? 1 : 0),
    row: cell.row + (direction === "top" ? -1 : direction === "below" ? 1 : 0),
  };
}

function getDirectionFromDrag(deltaX: number, deltaY: number): MoveDirection | null {
  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);

  if (Math.max(absX, absY) < DRAG_SNAP_THRESHOLD) return null;
  if (absX >= absY) return deltaX < 0 ? "left" : "right";
  return deltaY < 0 ? "top" : "below";
}

function isValidScreenMove(screens: DeviceScreen[], draftLayout: DraftScreenLayout, outputName: string, targetCell: ScreenCell) {
  const occupiedCells = getOccupiedCells(screens, draftLayout);
  const targetOutput = occupiedCells.get(getCellKey(targetCell));
  const nextLayout = { ...draftLayout, [outputName]: getLayoutFromCell(targetCell) };

  return (!targetOutput || targetOutput === outputName) && isConnectedScreenLayout(screens, nextLayout);
}

function findConnectedTargetCell(screens: DeviceScreen[], draftLayout: DraftScreenLayout, outputName: string, direction: MoveDirection) {
  const currentScreen = screens.find((screen) => screen.output_name === outputName);
  if (!currentScreen) return null;

  const currentCell = getCellFromLayout(draftLayout[outputName] ?? currentScreen);
  const occupiedCells = getOccupiedCells(screens, draftLayout);
  const directCell = getNeighborCell(currentCell, direction);

  if (isValidScreenMove(screens, draftLayout, outputName, directCell)) {
    return directCell;
  }

  const candidates = screens
    .filter((screen) => screen.output_name !== outputName)
    .map((screen) => getNeighborCell(getCellFromLayout(draftLayout[screen.output_name] ?? screen), direction))
    .filter((cell) => {
      const targetOutput = occupiedCells.get(getCellKey(cell));
      return !targetOutput || targetOutput === outputName;
    })
    .filter((cell, index, cells) => cells.findIndex((candidate) => getCellKey(candidate) === getCellKey(cell)) === index)
    .filter((cell) => isValidScreenMove(screens, draftLayout, outputName, cell))
    .sort((first, second) => {
      const firstDistance = Math.abs(first.col - currentCell.col) + Math.abs(first.row - currentCell.row);
      const secondDistance = Math.abs(second.col - currentCell.col) + Math.abs(second.row - currentCell.row);
      return firstDistance - secondDistance || first.row - second.row || first.col - second.col;
    });

  return candidates[0] ?? null;
}

function moveScreenInLayout(screens: DeviceScreen[], draftLayout: DraftScreenLayout, outputName: string, direction: MoveDirection) {
  const currentScreen = screens.find((screen) => screen.output_name === outputName);
  if (!currentScreen) return { layout: draftLayout, moved: false, reason: "Pantalla no encontrada." };
  if (outputName === "HDMI-1") return { layout: draftLayout, moved: false, reason: "HDMI-1 es la pantalla origen y no se mueve." };

  const targetCell = findConnectedTargetCell(screens, draftLayout, outputName, direction);
  if (!targetCell) return { layout: draftLayout, moved: false, reason: "La pantalla debe permanecer conectada al grupo." };

  return { layout: { ...draftLayout, [outputName]: getLayoutFromCell(targetCell) }, moved: true, reason: "" };
}

function isConnectedScreenLayout(screens: DeviceScreen[], draftLayout: DraftScreenLayout) {
  const cells = screens.map((screen) => getCellFromLayout(draftLayout[screen.output_name] ?? screen));
  if (cells.length <= 1) return true;

  const cellKeys = new Set(cells.map(getCellKey));
  if (cellKeys.size !== cells.length) return false;
  const visited = new Set<string>();
  const queue = [cells[0]];

  while (queue.length) {
    const cell = queue.shift();
    if (!cell) continue;

    const key = getCellKey(cell);
    if (visited.has(key)) continue;
    visited.add(key);

    [
      { col: cell.col + 1, row: cell.row },
      { col: cell.col - 1, row: cell.row },
      { col: cell.col, row: cell.row + 1 },
      { col: cell.col, row: cell.row - 1 },
    ].forEach((neighbor) => {
      if (cellKeys.has(getCellKey(neighbor)) && !visited.has(getCellKey(neighbor))) {
        queue.push(neighbor);
      }
    });
  }

  return visited.size === cellKeys.size;
}

function formatDate(value: string | null) {
  if (!value) return "Sin registro";
  return new Intl.DateTimeFormat("es-PE", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function getToastTone(message: string) {
  return /^(No se pudo|Reubica|Coloca|Selecciona|No hay)/.test(message) ? "error" : "success";
}

function getOrientationFromDimensions(dimensions: MediaDimensions | undefined): MediaOrientation {
  if (!dimensions) return "unknown";
  if (dimensions.width === dimensions.height) return "square";
  return dimensions.width > dimensions.height ? "landscape" : "portrait";
}

function getScreenVisualOrientation(rotation: number): MediaOrientation {
  return rotation === 90 || rotation === 270 ? "portrait" : "landscape";
}

function getOrientationLabel(orientation: MediaOrientation) {
  if (orientation === "portrait") return "vertical";
  if (orientation === "landscape") return "horizontal";
  if (orientation === "square") return "cuadrado";
  return "sin detectar";
}

function getDefaultFitModeForMedia(item: MediaItem | undefined): ContentFitMode {
  return item?.type === "video" ? "cover" : "contain";
}

function getDefaultFitModeForContentType(contentType: "image" | "video"): ContentFitMode {
  return contentType === "video" ? "cover" : "contain";
}

function getObjectFitClass(fitMode: ContentFitMode) {
  if (fitMode === "cover") return "object-cover";
  if (fitMode === "center") return "object-scale-down";
  return "object-contain";
}

function getBlockedStateCopy(device: DeviceDetail) {
  const detectedScreens = getDetectedScreens(device);

  if (device.state === "provisioning") {
    return {
      icon: "link",
      title: "Agente pendiente de vinculacion",
      description: "Este agente aun no esta asociado a un cliente y una sede. Vinculalo antes de gestionar contenido.",
      badge: "Pendiente",
      tone: "amber",
    };
  }

  if (device.state === "ready" && detectedScreens.length === 0) {
    return {
      icon: "tv_off",
      title: "Inconsistencia detectada",
      description: "Este agente esta marcado como listo, pero no tiene pantallas detectadas. No se puede gestionar contenido hasta corregir el estado.",
      badge: "Listo sin pantallas",
      tone: "amber",
    };
  }

  if (device.state === "identify_screens" && detectedScreens.length === 0) {
    return {
      icon: "settings_input_hdmi",
      title: "Esperando pantallas detectadas",
      description: "El agente ya esta vinculado, pero aun no reporta salidas HDMI. Revisa que el Android Box este conectado y que el Agent este ejecutandose.",
      badge: "Esperando reporte HDMI",
      tone: "sky",
    };
  }

  return {
    icon: "settings_input_hdmi",
    title: "Falta confirmar pantallas",
    description: "Este agente ya reporto pantallas, pero aun no fue confirmado como listo. Confirma el agente para habilitar la gestion de contenido.",
    badge: "Pantallas detectadas",
    tone: "sky",
  };
}

export default function DeviceContentPage() {
  const navigate = useNavigate();
  const { deviceId = "" } = useParams();
  const [searchParams] = useSearchParams();
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const screenDragGestureRef = useRef<ScreenDragGesture | null>(null);
  const [workspaceWidth, setWorkspaceWidth] = useState(0);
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
  const [favoriteMediaUrls, setFavoriteMediaUrls] = useState<string[]>([]);
  const [mediaDimensionsByUrl, setMediaDimensionsByUrl] = useState<Record<string, MediaDimensions>>({});
  const [tvForm, setTvForm] = useState<TvFormState>(defaultTvForm);
  const [statusMessage, setStatusMessage] = useState("");
  const [isStatusLeaving, setIsStatusLeaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [screenDragState, setScreenDragState] = useState<ScreenDragState | null>(null);
  const [galleryTab, setGalleryTab] = useState<"favorites" | "images" | "videos">("images");
  const [isTransmitting, setIsTransmitting] = useState(false);

  const decodedDeviceId = decodeURIComponent(deviceId);
  const returnToScreens = searchParams.get("from") === "screens";
  const screensPath = `/admin/screens?deviceId=${encodeURIComponent(decodedDeviceId)}`;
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
    const [nextDevice, nextMedia] = await Promise.all([getDevice(decodedDeviceId), listMedia()]);
      setDevice(nextDevice);
      setMediaItems(nextMedia);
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
    if (!device?.tv_config) {
      setTvForm(defaultTvForm);
      return;
    }

    setTvForm({
      input_source: device.tv_config.input_source,
      input_width: device.tv_config.input_width,
      input_height: device.tv_config.input_height,
      input_framerate: device.tv_config.input_framerate,
      overlay_enabled: device.tv_config.overlay_enabled,
      overlay_position: device.tv_config.overlay_position,
      overlay_size_percent: device.tv_config.overlay_size_percent === 20 ? 20 : 25,
      overlay_left_percent: device.tv_config.overlay_left_percent,
      overlay_bottom_percent: device.tv_config.overlay_bottom_percent,
      visibility_mode: device.tv_config.visibility_mode,
      visible_seconds: device.tv_config.visible_seconds,
      hidden_seconds: device.tv_config.hidden_seconds,
      transition_seconds: device.tv_config.transition_seconds,
    });
  }, [device?.tv_config]);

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
    if (!device) {
      setDraftContentByTarget({});
      setDraftFitModeByTarget({});
      setDraftScreenLayout({});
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
  }, [device?.device_id, device?.content_assignments, device?.screens]);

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

    const saved = await updateDeviceContent(device.device_id, { assignments });
    if (!saved) {
      setStatusMessage("No se pudo guardar el contenido.");
      setIsTransmitting(false);
      return;
    }

    setDevice(await getDevice(device.device_id));
    setIsTransmitting(false);
    setStatusMessage("Configuración transmitida. El agente la recibirá al consultar su configuración.");
  }

  function handleClearContent(targetKey: string) {
    handleContentChange(targetKey, "");
  }

  async function handleRotationChange(screenId: string, rotationValue: string) {
    if (!device) return;

    const updated = await updateDeviceScreen(device.device_id, screenId, Number(rotationValue));
    if (!updated) {
      setStatusMessage("No se pudo guardar la rotacion.");
      return;
    }

    setDevice(await getDevice(device.device_id));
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

    const saved = await updateDeviceScreensLayout(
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
    setDevice(await getDevice(device.device_id));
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
    if (!device) return;

    const saved = await updateDeviceTvConfig(device.device_id, tvForm);
    if (!saved) {
      setStatusMessage("No se pudo guardar la configuracion TV.");
      return;
    }

    setStatusMessage("Configuracion TV actualizada.");
    setDevice(await getDevice(device.device_id));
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
  const hasDraftChanges = device
      ? contentTargets.some((target) => {
          const savedValue = device.content_assignments.find((assignment) => assignment.target_key === target.key)?.content_url || "";
          const savedFitMode = device.content_assignments.find((assignment) => assignment.target_key === target.key)?.fit_mode || getDefaultFitModeForMedia(getContentItem(target.key));
          return (draftContentByTarget[target.key] || "") !== savedValue || getContentFitMode(target.key) !== savedFitMode;
        })
      : false;
  if (isLoading) {
    return <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-500">Cargando pizarra...</p>;
  }

  if (!device) {
    return (
      <Card>
        <div className="text-center">
          <MaterialIcon className="text-4xl text-slate-400">error</MaterialIcon>
          <p className="mt-2 font-semibold text-slate-950">Agente no encontrado</p>
          <Button className="mt-4" onClick={() => navigate("/admin/players")}>Volver</Button>
        </div>
      </Card>
    );
  }

  if (device.state !== "ready" || detectedScreens.length === 0) {
    const blockedState = getBlockedStateCopy(device);

    return (
      <section className="grid gap-5">
        <Card className="border-dashed">
          <div className="mx-auto grid max-w-xl justify-items-center text-center">
            <div className={`grid h-14 w-14 place-items-center rounded-2xl ${blockedState.tone === "amber" ? "bg-amber-50 text-amber-700" : "bg-sky-50 text-sky-700"}`}>
              <MaterialIcon className="text-3xl">{blockedState.icon}</MaterialIcon>
            </div>
            <span className={`mt-4 rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-[0.14em] ${blockedState.tone === "amber" ? "bg-amber-100 text-amber-700" : "bg-sky-100 text-sky-700"}`}>
              {blockedState.badge}
            </span>
            <h2 className="mt-4 text-xl font-semibold tracking-tight text-slate-950">{blockedState.title}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">{blockedState.description}</p>
            <p className="mt-2 text-sm font-semibold text-slate-700">No se puede gestionar contenido hasta que el agente este listo.</p>
            <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-500">{device.enrollment_code || device.device_id}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Button variant={returnToScreens ? "primary" : undefined} onClick={() => navigate(screensPath)}>
                <MaterialIcon className="text-base">connected_tv</MaterialIcon>
                Volver a Pantallas
              </Button>
              <Button onClick={() => navigate("/admin/players")}>
                <MaterialIcon className="text-base">arrow_back</MaterialIcon>
                Volver a Agentes
              </Button>
              <Button onClick={() => void refresh()}>
                <MaterialIcon className="text-base">refresh</MaterialIcon>
                Actualizar
              </Button>
            </div>
          </div>
        </Card>
        {device.screens.length || device.capture_devices.length ? (
          <Card>
            <div className="grid gap-4 lg:grid-cols-2">
              <div>
                <h3 className="font-semibold text-slate-950">Pantallas reportadas</h3>
                <div className="mt-3 grid gap-2">
                  {device.screens.map((screen) => (
                    <div key={screen.id} className={`rounded-lg border px-3 py-2 text-sm ${screen.is_detected === false ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold">{screen.output_name}</span>
                        <span className="text-xs font-extrabold uppercase tracking-wide">{screen.is_detected === false ? "No detectada recientemente" : "Detectada"}</span>
                      </div>
                      <p className="mt-1 text-xs font-semibold opacity-80">Ultimo reporte: {formatDate(screen.last_reported_at)}</p>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="font-semibold text-slate-950">Capturadoras</h3>
                <div className="mt-3 grid gap-2">
                  {device.capture_devices.length ? (
                    device.capture_devices.map((captureDevice) => (
                      <div key={captureDevice.id} className={`rounded-lg border px-3 py-2 text-sm ${captureDevice.is_detected === false ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold">{captureDevice.capture_id}</span>
                          <span className="text-xs font-extrabold uppercase tracking-wide">{captureDevice.is_detected === false ? "Capturadora no detectada" : "Capturadora detectada"}</span>
                        </div>
                        <p className="mt-1 text-xs font-semibold opacity-80">Ultimo reporte: {formatDate(captureDevice.last_reported_at)}</p>
                      </div>
                    ))
                  ) : (
                    <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-sm font-semibold text-slate-500">Sin capturadoras reportadas.</p>
                  )}
                </div>
              </div>
            </div>
          </Card>
        ) : null}
      </section>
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
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <h3 className="font-semibold text-slate-950">Estado de pantallas</h3>
            <p className="mt-1 text-sm text-slate-500">El Agent reporta salidas HDMI mediante capabilities.</p>
            <div className="mt-3 grid gap-2">
              {device.screens.map((screen) => (
                <div key={screen.id} className={`rounded-lg border px-3 py-2 text-sm ${screen.is_detected === false ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold">
                      {screen.output_name} · {screen.resolution}
                    </span>
                    <span className="text-xs font-extrabold uppercase tracking-wide">{screen.is_detected === false ? "No detectada recientemente" : "Detectada"}</span>
                  </div>
                  <p className="mt-1 text-xs font-semibold opacity-80">Ultimo reporte: {formatDate(screen.last_reported_at)}</p>
                  {screen.is_detected === false ? <p className="mt-1 text-xs font-semibold">El Agent no reporto esta salida en el ultimo capabilities.</p> : null}
                </div>
              ))}
              {missingScreensWithContent.length ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold leading-5 text-amber-800">
                  Esta pantalla tiene contenido asignado, pero no fue reportada recientemente.
                </p>
              ) : null}
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-slate-950">Capturadoras</h3>
            <p className="mt-1 text-sm text-slate-500">Entradas de video para TV + publicidad.</p>
            <div className="mt-3 grid gap-2">
              {device.capture_devices.length ? (
                device.capture_devices.map((captureDevice) => (
                  <div key={captureDevice.id} className={`rounded-lg border px-3 py-2 text-sm ${captureDevice.is_detected === false ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold">{captureDevice.capture_id}</span>
                      <span className="text-xs font-extrabold uppercase tracking-wide">{captureDevice.is_detected === false ? "Capturadora no detectada" : "Capturadora detectada"}</span>
                    </div>
                    <p className="mt-1 text-xs font-semibold opacity-80">
                      {captureDevice.device_path || "Sin ruta"} {captureDevice.name ? `· ${captureDevice.name}` : ""}
                    </p>
                    <p className="mt-1 text-xs font-semibold opacity-80">Ultimo reporte: {formatDate(captureDevice.last_reported_at)}</p>
                  </div>
                ))
              ) : (
                <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-sm font-semibold text-slate-500">Sin capturadoras reportadas.</p>
              )}
              {configuredCapture && configuredCapture.is_detected === false ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold leading-5 text-amber-800">La capturadora configurada no fue detectada.</p>
              ) : null}
            </div>
          </div>
        </div>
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
        ) : (
          <Card className="p-0 shadow-sm">
            <div className="p-2.5">
              <div className="rounded-lg bg-slate-100 p-2.5">
                {device.mode === "tv_live" ? (
                  <div className="grid aspect-video min-h-[320px] place-items-center rounded-xl bg-slate-950 text-white shadow-inner">
                    <div className="text-center">
                      <MaterialIcon className="text-5xl text-slate-300">settings_input_hdmi</MaterialIcon>
                      <p className="mt-2 text-lg font-semibold">TV Live / Captura</p>
                      <p className="mt-1 text-sm text-slate-300">Overlay configurable desde el panel lateral.</p>
                    </div>
                  </div>
                ) : (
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
                    const content = device.mode === "videowall" ? getContentItem("videowall") : getContentItem(screen.output_name);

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
                )}
              </div>
            </div>
          </Card>
        )}

        {device.mode === "tv_live" ? (
          <Card>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold text-slate-950">TV + publicidad</h3>
                <p className="mt-1 text-sm text-slate-500">Configura la capturadora HDMI y el banner opcional que recibira el agente.</p>
              </div>
              <Button variant="primary" onClick={handleTvConfigSave}>
                <MaterialIcon className="text-base">save</MaterialIcon>
                Guardar configuracion
              </Button>
            </div>

            <div className="grid gap-4 lg:grid-cols-[1fr_1.25fr]">
              <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <h4 className="text-sm font-semibold text-slate-900">Fuente de video</h4>
                <label className="grid gap-1.5">
                  <span className="text-xs font-semibold text-slate-600">Source</span>
                  <input
                    className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                    value={tvForm.input_source}
                    onChange={(event) => updateTvForm("input_source", event.target.value)}
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="grid gap-1.5">
                    <span className="text-xs font-semibold text-slate-600">Width</span>
                    <input
                      className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                      min={1}
                      type="number"
                      value={tvForm.input_width}
                      onChange={(event) => updateTvForm("input_width", Number(event.target.value))}
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <span className="text-xs font-semibold text-slate-600">Height</span>
                    <input
                      className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                      min={1}
                      type="number"
                      value={tvForm.input_height}
                      onChange={(event) => updateTvForm("input_height", Number(event.target.value))}
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <span className="text-xs font-semibold text-slate-600">FPS</span>
                    <input
                      className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                      min={1}
                      type="number"
                      value={tvForm.input_framerate}
                      onChange={(event) => updateTvForm("input_framerate", Number(event.target.value))}
                    />
                  </label>
                </div>
              </div>

              <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h4 className="text-sm font-semibold text-slate-900">Overlay / banner</h4>
                  <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
                    <input
                      className="h-4 w-4 accent-blue-600"
                      type="checkbox"
                      checked={tvForm.overlay_enabled}
                      onChange={(event) => updateTvForm("overlay_enabled", event.target.checked)}
                    />
                    Activado
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="grid gap-1.5">
                    <span className="text-xs font-semibold text-slate-600">Posicion</span>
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
                  <label className="grid gap-1.5">
                    <span className="text-xs font-semibold text-slate-600">Tamano</span>
                    <Select
                      value={String(tvForm.overlay_size_percent)}
                      options={[
                        { value: "20", label: "20%" },
                        { value: "25", label: "25%" },
                      ]}
                      onChange={(value) => updateTvForm("overlay_size_percent", Number(value) === 20 ? 20 : 25)}
                    />
                  </label>
                  <label className="grid gap-1.5">
                    <span className="text-xs font-semibold text-slate-600">Visibilidad</span>
                    <Select
                      value={tvForm.visibility_mode}
                      options={[
                        { value: "permanent", label: "Permanente" },
                        { value: "timed", label: "Por tiempos" },
                      ]}
                      onChange={(value) => updateTvForm("visibility_mode", value as TvOverlayVisibilityMode)}
                    />
                  </label>
                </div>

                {tvForm.overlay_position === "L" ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="grid gap-1.5">
                      <span className="text-xs font-semibold text-slate-600">Left percent</span>
                      <input
                        className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                        min={1}
                        type="number"
                        value={tvForm.overlay_left_percent}
                        onChange={(event) => updateTvForm("overlay_left_percent", Number(event.target.value))}
                      />
                    </label>
                    <label className="grid gap-1.5">
                      <span className="text-xs font-semibold text-slate-600">Bottom percent</span>
                      <input
                        className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                        min={1}
                        type="number"
                        value={tvForm.overlay_bottom_percent}
                        onChange={(event) => updateTvForm("overlay_bottom_percent", Number(event.target.value))}
                      />
                    </label>
                  </div>
                ) : null}

                {tvForm.visibility_mode === "timed" ? (
                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="grid gap-1.5">
                      <span className="text-xs font-semibold text-slate-600">Visible seg.</span>
                      <input
                        className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                        min={1}
                        type="number"
                        value={tvForm.visible_seconds}
                        onChange={(event) => updateTvForm("visible_seconds", Number(event.target.value))}
                      />
                    </label>
                    <label className="grid gap-1.5">
                      <span className="text-xs font-semibold text-slate-600">Oculto seg.</span>
                      <input
                        className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                        min={1}
                        type="number"
                        value={tvForm.hidden_seconds}
                        onChange={(event) => updateTvForm("hidden_seconds", Number(event.target.value))}
                      />
                    </label>
                    <label className="grid gap-1.5">
                      <span className="text-xs font-semibold text-slate-600">Transicion seg.</span>
                      <input
                        className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                        min={1}
                        type="number"
                        value={tvForm.transition_seconds}
                        onChange={(event) => updateTvForm("transition_seconds", Number(event.target.value))}
                      />
                    </label>
                  </div>
                ) : null}
              </div>
            </div>
          </Card>
        ) : null}

        <Card className="p-4 shadow-sm">
          <div className="mb-3">
            <h3 className="font-semibold text-slate-950">Galeria multimedia</h3>
          </div>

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
                  const isAssigned = selectedTargetKey ? getContentValue(selectedTargetKey) === item.url : false;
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
                          {isAssigned ? (selectedTarget?.label || "Asignado") : "Elegir"}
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
