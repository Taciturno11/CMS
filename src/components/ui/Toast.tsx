import { MaterialIcon } from "../admin/adminShared";

type ToastProps = {
  message: string;
  tone?: "success" | "error";
  isLeaving?: boolean;
  onClose: () => void;
};

export default function Toast({ message, tone = "success", isLeaving = false, onClose }: ToastProps) {
  const toneClasses =
    tone === "success"
      ? "border-emerald-200 bg-emerald-50/95 text-emerald-800"
      : "border-red-200 bg-red-50/95 text-red-800";
  const iconClasses = tone === "success" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700";
  const icon = tone === "success" ? "check_circle" : "error";

  return (
    <div className={`fixed right-5 top-5 z-[70] w-[min(360px,calc(100vw-2rem))] ${isLeaving ? "toast-exit" : "toast-enter"}`}>
      <div className={`flex items-start gap-3 rounded-2xl border px-4 py-3 shadow-[0_18px_45px_rgba(15,23,42,0.18)] backdrop-blur ${toneClasses}`}>
        <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${iconClasses}`}>
          <MaterialIcon className="text-xl">{icon}</MaterialIcon>
        </div>
        <p className="flex-1 py-1 text-sm font-bold leading-5">{message}</p>
        <button className="mt-1 rounded-md px-1.5 py-0.5 text-sm font-black leading-none opacity-60 transition hover:bg-white/60 hover:opacity-100" type="button" onClick={onClose} aria-label="Cerrar notificacion">
          x
        </button>
      </div>
    </div>
  );
}
