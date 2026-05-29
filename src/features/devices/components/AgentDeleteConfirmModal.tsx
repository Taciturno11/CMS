import { Trash2 } from "lucide-react";
import Button from "../../../components/ui/Button";
import type { Device } from "../types";

type AgentDeleteConfirmModalProps = {
  device: Device;
  onClose: () => void;
  onConfirm: () => void;
};

export default function AgentDeleteConfirmModal({ device, onClose, onConfirm }: AgentDeleteConfirmModalProps) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/35 px-4 py-6">
      <div className="w-full max-w-[460px] rounded-lg border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-red-50 text-red-700">
            <Trash2 className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-950">Eliminar agente</h3>
            <p className="mt-1 text-sm leading-5 text-slate-500">
              Se eliminara <span className="font-semibold text-slate-800">{device.enrollment_code || "Sin codigo"}</span> junto con sus pantallas detectadas, contenido asignado, heartbeats, eventos y configuracion local.
            </p>
          </div>
        </div>

        <div className="px-5 py-4">
          <p className="break-all rounded-md bg-slate-50 px-3 py-2 font-mono text-xs text-slate-500">{device.device_id}</p>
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
