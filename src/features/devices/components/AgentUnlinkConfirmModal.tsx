import { Unlink2 } from "lucide-react";
import Button from "../../../components/ui/Button";
import type { Device } from "../types";

type AgentUnlinkConfirmModalProps = {
  device: Device;
  onClose: () => void;
  onConfirm: () => void;
};

export default function AgentUnlinkConfirmModal({ device, onClose, onConfirm }: AgentUnlinkConfirmModalProps) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/35 px-4 py-6">
      <div className="w-full max-w-[460px] rounded-lg border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-700">
            <Unlink2 className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-950">Desvincular agente</h3>
            <p className="mt-1 text-sm leading-5 text-slate-500">
              El agente volvera a pendiente. Se quitara su cliente, sede, nombre interno, pantallas detectadas y configuracion de contenido.
            </p>
          </div>
        </div>

        <div className="px-5 py-4">
          <p className="rounded-md bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700">
            {device.player_id || device.enrollment_code || "Agente sin nombre"}
          </p>
          <p className="mt-2 break-all rounded-md bg-slate-50 px-3 py-2 font-mono text-xs text-slate-500">{device.device_id}</p>
          <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-xs font-semibold leading-5 text-amber-800">
            No se elimina el agente ni su historial. El Agent podra vincularse nuevamente con el mismo enrollment code.
          </p>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="danger" onClick={onConfirm}>
            Desvincular agente
          </Button>
        </div>
      </div>
    </div>
  );
}
