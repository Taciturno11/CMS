import type { DeviceCaptureDevice, DeviceScreen } from "../types";
import { formatDate } from "../deviceContentLayout";

type DeviceHardwareStatusPanelProps = {
  screens: DeviceScreen[];
  captureDevices: DeviceCaptureDevice[];
  missingScreensWithContent?: DeviceScreen[];
  configuredCapture?: DeviceCaptureDevice | null;
  screenTitle?: string;
  screenDescription?: string;
  captureDescription?: string;
  showScreenResolution?: boolean;
  showCaptureDetails?: boolean;
};

export default function DeviceHardwareStatusPanel({
  screens,
  captureDevices,
  missingScreensWithContent = [],
  configuredCapture,
  screenTitle = "Pantallas reportadas",
  screenDescription,
  captureDescription,
  showScreenResolution = false,
  showCaptureDetails = false,
}: DeviceHardwareStatusPanelProps) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div>
        <h3 className="font-semibold text-slate-950">{screenTitle}</h3>
        {screenDescription ? <p className="mt-1 text-sm text-slate-500">{screenDescription}</p> : null}
        <div className="mt-3 grid gap-2">
          {screens.map((screen) => (
            <div key={screen.id} className={`rounded-lg border px-3 py-2 text-sm ${screen.is_detected === false ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold">
                  {screen.output_name}
                  {showScreenResolution ? ` · ${screen.resolution}` : ""}
                </span>
                <span className="text-xs font-extrabold uppercase tracking-wide">{screen.is_detected === false ? "No detectada recientemente" : "Detectada"}</span>
              </div>
              <p className="mt-1 text-xs font-semibold opacity-80">Ultimo reporte: {formatDate(screen.last_reported_at)}</p>
              {screen.is_detected === false && showScreenResolution ? <p className="mt-1 text-xs font-semibold">El Agent no reporto esta salida en el ultimo capabilities.</p> : null}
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
        {captureDescription ? <p className="mt-1 text-sm text-slate-500">{captureDescription}</p> : null}
        <div className="mt-3 grid gap-2">
          {captureDevices.length ? (
            captureDevices.map((captureDevice) => (
              <div key={captureDevice.id} className={`rounded-lg border px-3 py-2 text-sm ${captureDevice.is_detected === false ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold">{captureDevice.name || "Capturadora"}</span>
                  <span className="text-xs font-extrabold uppercase tracking-wide">{captureDevice.is_detected === false ? "Capturadora no detectada" : "Capturadora detectada"}</span>
                </div>
                {showCaptureDetails ? (
                  <p className="mt-1 text-xs font-semibold opacity-80">
                    {captureDevice.device_path || "Sin ruta"} {captureDevice.name ? `· ${captureDevice.name}` : ""}
                  </p>
                ) : null}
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
  );
}
