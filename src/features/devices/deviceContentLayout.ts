import type { DeviceDetail, DeviceScreen } from "./types";
import type { MediaItem } from "../media/types";

export type DraftScreenLayout = Record<string, { x: number; y: number }>;
export type MoveDirection = "left" | "right" | "top" | "below";
export type ScreenCell = {
  col: number;
  row: number;
};
export type ScreenDragGesture = {
  outputName: string;
  pointerId: number;
  startX: number;
  startY: number;
};
export type ScreenDragState = {
  outputName: string;
  deltaX: number;
  deltaY: number;
};
export type MediaDimensions = {
  width: number;
  height: number;
};
export type MediaOrientation = "landscape" | "portrait" | "square" | "unknown";
export type ContentFitMode = "contain" | "cover" | "center";

export const BOARD_CELL_WIDTH = 1920;
export const BOARD_CELL_HEIGHT = 1080;
export const DRAG_SNAP_THRESHOLD = 36;
export const SCREEN_PREVIEW_MAX_WIDTH = 900;
export const SCREEN_PREVIEW_FLOOR_WIDTH = 300;
export const WORKSPACE_MIN_HEIGHT = 640;
export const WORKSPACE_VISIBLE_MIN_HEIGHT = 620;
export const WORKSPACE_HEADER_OFFSET = 86;
export const WORKSPACE_EDGE_PADDING = 16;
export const GAP_BETWEEN_SCREENS = 8;
export const CONTENT_FIT_OPTIONS: Array<{ value: ContentFitMode; label: string; description: string }> = [
  { value: "contain", label: "Ajustar", description: "Muestra todo el contenido sin recortar." },
  { value: "cover", label: "Rellenar", description: "Llena la pantalla y puede recortar bordes." },
  { value: "center", label: "Centrar", description: "Centra la pieza y solo reduce si no entra." },
];
export const MOVE_DIRECTIONS: Array<{ value: MoveDirection; label: string; icon: string }> = [
  { value: "left", label: "Izquierda", icon: "keyboard_arrow_left" },
  { value: "right", label: "Derecha", icon: "keyboard_arrow_right" },
  { value: "top", label: "Arriba", icon: "keyboard_arrow_up" },
  { value: "below", label: "Abajo", icon: "keyboard_arrow_down" },
];

export function getContentTargetLabels(device: DeviceDetail) {
  if (device.mode === "videowall") {
    return [{ key: "videowall", label: "Videowall" }];
  }

  if (device.mode === "tv_live") {
    return [{ key: "overlay", label: "Overlay" }];
  }

  return device.screens.filter((screen) => screen.is_detected !== false).map((screen) => ({ key: screen.output_name, label: screen.output_name }));
}

export function getDetectedScreens(device: DeviceDetail) {
  return device.screens.filter((screen) => screen.is_detected !== false);
}

export function getBoardBounds(screens: DeviceScreen[]) {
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

export function getScreenOrderName(outputName: string) {
  const match = outputName.match(/(\d+)$/);
  return {
    number: match ? Number(match[1]) : Number.MAX_SAFE_INTEGER,
    name: outputName,
  };
}

export function compareOutputName(first: string, second: string) {
  const firstOrder = getScreenOrderName(first);
  const secondOrder = getScreenOrderName(second);

  if (firstOrder.number !== secondOrder.number) return firstOrder.number - secondOrder.number;
  return firstOrder.name.localeCompare(secondOrder.name);
}

export function sortScreensByAgentPosition(screens: DeviceScreen[]) {
  return [...screens].sort((first, second) => first.y - second.y || first.x - second.x || compareOutputName(first.output_name, second.output_name));
}

export function getScreenPosition(screen: DeviceScreen, source: "layout" | "detected") {
  return source === "detected"
    ? { x: screen.detected_x ?? screen.x, y: screen.detected_y ?? screen.y }
    : { x: screen.x, y: screen.y };
}

export function getCellKey(cell: ScreenCell) {
  return `${cell.col}:${cell.row}`;
}

export function getLayoutFromCell(cell: ScreenCell) {
  return {
    x: cell.col * BOARD_CELL_WIDTH,
    y: cell.row * BOARD_CELL_HEIGHT,
  };
}

export function getCellFromLayout(position: { x: number; y: number }): ScreenCell {
  return {
    col: Math.round(position.x / BOARD_CELL_WIDTH),
    row: Math.round(position.y / BOARD_CELL_HEIGHT),
  };
}

export function getNextFreeCell(occupiedCells: Set<string>): ScreenCell {
  for (let row = 0; row < 20; row += 1) {
    for (let col = 0; col < 20; col += 1) {
      const candidate = { col, row };
      if (!occupiedCells.has(getCellKey(candidate))) return candidate;
    }
  }

  return { col: occupiedCells.size, row: 0 };
}

export function normalizeScreenLayout(screens: DeviceScreen[], source: "layout" | "detected" = "layout"): DraftScreenLayout {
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

export function normalizeDraftLayoutToBase(screens: DeviceScreen[], draftLayout: DraftScreenLayout): DraftScreenLayout {
  const occupiedCells = new Set<string>();
  const result: DraftScreenLayout = {};
  const orderedScreens = [...screens].sort((first, second) => compareOutputName(first.output_name, second.output_name));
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

export function getOccupiedCells(screens: DeviceScreen[], draftLayout: DraftScreenLayout) {
  return screens.reduce<Map<string, string>>((result, screen) => {
    const draft = draftLayout[screen.output_name] ?? screen;
    result.set(getCellKey(getCellFromLayout(draft)), screen.output_name);
    return result;
  }, new Map());
}

export function getNeighborCell(cell: ScreenCell, direction: MoveDirection): ScreenCell {
  return {
    col: cell.col + (direction === "left" ? -1 : direction === "right" ? 1 : 0),
    row: cell.row + (direction === "top" ? -1 : direction === "below" ? 1 : 0),
  };
}

export function getDirectionFromDrag(deltaX: number, deltaY: number): MoveDirection | null {
  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);

  if (Math.max(absX, absY) < DRAG_SNAP_THRESHOLD) return null;
  if (absX >= absY) return deltaX < 0 ? "left" : "right";
  return deltaY < 0 ? "top" : "below";
}

export function isValidScreenMove(screens: DeviceScreen[], draftLayout: DraftScreenLayout, outputName: string, targetCell: ScreenCell) {
  const occupiedCells = getOccupiedCells(screens, draftLayout);
  const targetOutput = occupiedCells.get(getCellKey(targetCell));
  const nextLayout = { ...draftLayout, [outputName]: getLayoutFromCell(targetCell) };

  return (!targetOutput || targetOutput === outputName) && isConnectedScreenLayout(screens, nextLayout);
}

export function findConnectedTargetCell(screens: DeviceScreen[], draftLayout: DraftScreenLayout, outputName: string, direction: MoveDirection) {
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

export function moveScreenInLayout(screens: DeviceScreen[], draftLayout: DraftScreenLayout, outputName: string, direction: MoveDirection) {
  const currentScreen = screens.find((screen) => screen.output_name === outputName);
  if (!currentScreen) return { layout: draftLayout, moved: false, reason: "Pantalla no encontrada." };
  if (outputName === "HDMI-1") return { layout: draftLayout, moved: false, reason: "HDMI-1 es la pantalla origen y no se mueve." };

  const targetCell = findConnectedTargetCell(screens, draftLayout, outputName, direction);
  if (!targetCell) return { layout: draftLayout, moved: false, reason: "La pantalla debe permanecer conectada al grupo." };

  return { layout: { ...draftLayout, [outputName]: getLayoutFromCell(targetCell) }, moved: true, reason: "" };
}

export function isConnectedScreenLayout(screens: DeviceScreen[], draftLayout: DraftScreenLayout) {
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

export function formatDate(value: string | null) {
  if (!value) return "Sin registro";
  return new Intl.DateTimeFormat("es-PE", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

export function getToastTone(message: string) {
  return /^(No se pudo|Reubica|Coloca|Selecciona|No hay)/.test(message) ? "error" : "success";
}

export function getOrientationFromDimensions(dimensions: MediaDimensions | undefined): MediaOrientation {
  if (!dimensions) return "unknown";
  if (dimensions.width === dimensions.height) return "square";
  return dimensions.width > dimensions.height ? "landscape" : "portrait";
}

export function getScreenVisualOrientation(rotation: number): MediaOrientation {
  return rotation === 90 || rotation === 270 ? "portrait" : "landscape";
}

export function getOrientationLabel(orientation: MediaOrientation) {
  if (orientation === "portrait") return "vertical";
  if (orientation === "landscape") return "horizontal";
  if (orientation === "square") return "cuadrado";
  return "sin detectar";
}

export function getDefaultFitModeForMedia(item: MediaItem | undefined): ContentFitMode {
  return item?.type === "video" ? "cover" : "contain";
}

export function getDefaultFitModeForContentType(contentType: "image" | "video"): ContentFitMode {
  return contentType === "video" ? "cover" : "contain";
}

export function getObjectFitClass(fitMode: ContentFitMode) {
  if (fitMode === "cover") return "object-cover";
  if (fitMode === "center") return "object-scale-down";
  return "object-contain";
}

export function getBlockedStateCopy(device: DeviceDetail) {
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
