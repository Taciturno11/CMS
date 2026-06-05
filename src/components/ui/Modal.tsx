import type { ReactNode } from "react";
import { MaterialIcon } from "../admin/adminShared";

type ModalProps = {
  title: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
  maxWidth?: string;
};

export default function Modal({ title, description, children, onClose, maxWidth = "max-w-3xl" }: ModalProps) {
  return (
    <div className="app-modal-backdrop fixed inset-0 z-50 grid place-items-center bg-slate-950/35 px-4 py-6">
      <div className={`app-modal max-h-[92vh] w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl ${maxWidth}`}>
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="font-semibold text-slate-950">{title}</h3>
            {description ? <p className="mt-1 text-sm text-slate-500">{description}</p> : null}
          </div>
          <button
            className="grid h-9 w-9 place-items-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            type="button"
            onClick={onClose}
            title="Cerrar"
          >
            <MaterialIcon className="text-lg">close</MaterialIcon>
          </button>
        </div>
        <div className="max-h-[calc(92vh-74px)] overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}
