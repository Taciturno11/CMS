import { Trash2 } from "lucide-react";
import Button from "../../../components/ui/Button";
import type { Device, DeviceDetail } from "../types";

type AgentDeleteConfirmModalProps = {
  device: Device;
  detail?: DeviceDetail | null;
  isLoadingDetail?: boolean;
  onClose: () => void;
  onConfirm: () => void;
};

export default function AgentDeleteConfirmModal({ device, detail, isLoadingDetail = false, onClose, onConfirm }: AgentDeleteConfirmModalProps) {
  const screens = detail?.screens ?? [];
  const captureDevices = detail?.capture_devices ?? [];
  const assignments = detail?.content_assignments ?? [];
  const hasTvConfig = Boolean(detail?.tv_config);
  const agentTitle = device.player_id || device.enrollment_code || "Agente sin nombre";

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/35 px-4 py-6">
      <div className="w-full max-w-[560px] rounded-lg border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-red-50 text-red-700">
            <Trash2 className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-950">Eliminar agente</h3>
            <p className="mt-1 text-sm leading-5 text-slate-500">
              Se eliminara <span className="font-semibold text-slate-800">{agentTitle}</span> junto con todo lo que esta amarrado a este agente.
            </p>
          </div>
        </div>

        <div className="grid gap-3 px-5 py-4">
          <p className="break-all rounded-md bg-slate-50 px-3 py-2 font-mono text-xs text-slate-500">{device.device_id}</p>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-slate-600">Detalle que se eliminara</p>
            {isLoadingDetail ? (
              <p className="mt-2 text-sm font-semibold text-slate-500">Cargando dependencias del agente...</p>
            ) : (
              <div className="mt-3 grid gap-2 text-sm">
                <div className="flex items-center justify-between rounded-md bg-white px-3 py-2">
                  <span className="font-semibold text-slate-600">Pantallas detectadas</span>
                  <span className="font-extrabold text-slate-950">{screens.length}</span>
                </div>
                {screens.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {screens.map((screen) => (
                      <span key={screen.id} className="rounded-md border border-slate-200 bg-white px-2 py-1 font-mono text-[11px] font-bold text-slate-600">
                        {screen.output_name} · {screen.resolution || "sin resolucion"}
                      </span>
                    ))}
                  </div>
                ) : null}
                <div className="flex items-center justify-between rounded-md bg-white px-3 py-2">
                  <span className="font-semibold text-slate-600">Contenido asignado</span>
                  <span className="font-extrabold text-slate-950">{assignments.length}</span>
                </div>
                <div className="flex items-center justify-between rounded-md bg-white px-3 py-2">
                  <span className="font-semibold text-slate-600">Capturadoras</span>
                  <span className="font-extrabold text-slate-950">{captureDevices.length}</span>
                </div>
                <div className="flex items-center justify-between rounded-md bg-white px-3 py-2">
                  <span className="font-semibold text-slate-600">Configuracion TV</span>
                  <span className="font-extrabold text-slate-950">{hasTvConfig ? "Si" : "No"}</span>
                </div>
                <p className="rounded-md bg-white px-3 py-2 text-xs font-semibold leading-5 text-slate-500">
                  Tambien se eliminaran heartbeats, eventos y solicitudes de configuracion asociadas a este device.
                </p>
              </div>
            )}
          </div>

          <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-xs font-semibold leading-5 text-red-700">
            Accion destructiva. Si solo quieres dejar de usar este agente, mas adelante conviene implementar archivado en vez de borrado fisico.
          </p>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="danger" onClick={onConfirm}>
            Eliminar agente
          </Button>
        </div>
      </div>
    </div>
  );
}
