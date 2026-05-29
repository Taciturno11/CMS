# Flujo: Gestionar contenido (modo individual)

## 1. Ruta de navegacion

**PlayersPage.tsx → DeviceContentPage.tsx**

Desde `AgentCard`:

```
onManageContent={(deviceId) => navigate(`/admin/screens/device/${encodeURIComponent(deviceId)}`)}
```

Ruta definida en `App.tsx:126`:

```tsx
<Route path="screens/device/:deviceId" element={<DeviceContentPage />} />
```

---

## 2. Layout responsivo de la pizarra + inspector

El layout se activa solo cuando `device.mode === "individual"` (`DeviceContentPage.tsx:689`).

**Estructura principal** (`DeviceContentPage.tsx:690`):

```tsx
<div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_320px]">
```

| Breakpoint | Ancho minimo | Columnas |
|------------|-------------|----------|
| Default (< 1280px) | - | **1 columna** (apilado vertical) |
| `xl` (>= 1280px) | 1280px | `[1fr, 300px]` |
| `2xl` (>= 1536px) | 1536px | `[1fr, 320px]` |

---

## 3. Composicion visual

```
xl:grid-cols-[minmax(0,1fr)_300px]

+------------------------------------------+
|                                          |
|  +------------------------+ +----------+ |
|  |       PIZARRA          | |INSPECTOR | |
|  |   (Canvas de HDMI)     | |          | |
|  |                        | |xl:self-  | |
|  |  min-h-[560px]         | |start     | |
|  |  md:min-h-[620px]      | |          | |
|  |                        | |• Resol.  | |
|  |  overflow-y-auto       | |• Cont.   | |
|  |  overflow-x-hidden     | |• Rotac.  | |
|  |                        | |• Mover   | |
|  +------------------------+ +----------+ |
|                                          |
+------------------------------------------+
```

---

## 4. Componentes clave

| Componente | Archivo | Rol |
|-----------|---------|-----|
| `Card` (pizarra) | `DeviceContentPage.tsx:691-882` | Canvas con grid background, mide ancho via `ResizeObserver` |
| `Card` (inspector) | `DeviceContentPage.tsx:884-990` | Panel lateral con `xl:self-start` para que no se estire |
| `freeLayoutMetrics` | `DeviceContentPage.tsx:273-324` | Calcula posiciones/previews de cada HDMI |
| `Toast` | `DeviceContentPage.tsx:665-672` | Feedback de status |
| Galeria multimedia | `DeviceContentPage.tsx:1225-1330` | Abajo del layout en single column |

---

## 5. Flujo de datos

```
PlayersPage
  |
  v navigate("/admin/screens/device/:deviceId")
DeviceContentPage
  |
  v useEffect -> refresh()
  |  +-- getDevice(deviceId) -> DeviceDetail
  |  +-- listMedia() -> MediaItem[]
  |
  v setDevice(nextDevice)
  |
  v content_assignments -> draftContentByTarget / draftFitModeByTarget
  |
  v screens -> draftScreenLayout (normalizeScreenLayout)
  |
  +-- Transmitir -> updateDeviceContent()
  +-- Rotacion  -> updateDeviceScreen()
  +-- Layout    -> updateDeviceScreensLayout()
```

---

## 6. Dependencias extraidas en la refactorizacion

| Archivo | Contenido |
|---------|-----------|
| `src/features/devices/deviceContentLayout.ts` | Toda la logica de layout: `normalizeScreenLayout`, `moveScreenInLayout`, `freeLayoutMetrics`, helpers, constantes |
| `src/features/devices/components/DeviceBlockedState.tsx` | Estado bloqueado (device no listo) |
| `src/features/devices/components/DeviceHardwareStatusPanel.tsx` | Panel de estado de hardware (screens + capturadoras) |

---

## 7. Puntos criticos para que funcione

1. **Breakpoint `xl` (1280px)**: El sidebar + contenido deben tener al menos 1280px para que el layout de 2 columnas se active. Por debajo, el inspector se apila abajo de la pizarra.

2. **`minmax(0, 1fr)`**: La pizarra ocupa el espacio restante. Si el contenedor padre no tiene un ancho definido, `1fr` puede desbordar.

3. **`overflow-x-hidden`** en la pizarra (line 701): Evita scroll horizontal dentro del canvas.

4. **`xl:self-start`** en el inspector (line 884): Evita que el Card del inspector se estire al alto de la pizarra.

5. **`ResizeObserver`** en `workspaceRef` (line 101-112): Actualiza `workspaceWidth` para que `freeLayoutMetrics` recalcule previews correctamente.
