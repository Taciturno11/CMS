import { LogOut, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { StatusBadge } from "../admin/adminShared";

type HeaderProps = {
  activeLabel: string;
  eyebrow?: string;
  mobileTitle?: string;
  onLogout: () => void;
  onViewProfile?: () => void;
  statusLabel?: string;
  userName?: string;
  userRoleLabel?: string;
};

export default function Header({
  activeLabel,
  eyebrow = "Dashboard",
  mobileTitle = "CMS",
  onLogout,
  onViewProfile,
  statusLabel = "Gestion activa",
  userName = "Usuario",
  userRoleLabel = "Cuenta",
}: HeaderProps) {
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const initials = userName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  useEffect(() => {
    if (!isUserMenuOpen) return;

    function closeOnOutsideClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsUserMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isUserMenuOpen]);

  function handleViewProfile() {
    setIsUserMenuOpen(false);
    onViewProfile?.();
  }

  function handleLogout() {
    setIsUserMenuOpen(false);
    onLogout();
  }

  return (
    <header className="app-header sticky top-0 z-40 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur md:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-3 lg:hidden">
            <img src="/unitek_logo.png" alt="Unitek" className="h-auto w-28 object-contain" />
            <span className="h-5 w-px bg-slate-200" />
            <span className="text-sm font-semibold">{mobileTitle}</span>
          </div>
          <div className="hidden lg:block">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-600">{eyebrow}</p>
            <h1 className="mt-1 text-xl font-semibold tracking-tight text-slate-950">{activeLabel}</h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone="success">{statusLabel}</StatusBadge>
          <div ref={menuRef} className="relative">
            <button
              aria-expanded={isUserMenuOpen}
              aria-haspopup="menu"
              className="app-user-button inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1.5 pl-1.5 pr-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-blue-200 hover:bg-slate-50"
              type="button"
              onClick={() => setIsUserMenuOpen((current) => !current)}
            >
              <span className="app-user-avatar grid h-8 w-8 place-items-center rounded-full bg-[#00607A] text-xs font-bold text-white">
                {initials || "U"}
              </span>
              <span className="hidden max-w-32 truncate sm:inline">{userName}</span>
            </button>

            {isUserMenuOpen ? (
              <div className="app-modal absolute right-0 mt-2 w-64 rounded-lg border border-slate-200 bg-white p-2 shadow-xl" role="menu">
                <div className="border-b border-slate-100 px-3 py-2">
                  <p className="truncate text-sm font-bold text-slate-950">{userName}</p>
                  <p className="mt-0.5 text-xs font-semibold text-slate-500">{userRoleLabel}</p>
                </div>
                <button
                  className="mt-2 flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-blue-700"
                  role="menuitem"
                  type="button"
                  onClick={handleViewProfile}
                >
                  <UserRound className="h-4 w-4" />
                  Ver perfil
                </button>
                <button
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm font-semibold text-red-700 transition hover:bg-red-50"
                  role="menuitem"
                  type="button"
                  onClick={handleLogout}
                >
                  <LogOut className="h-4 w-4" />
                  Cerrar sesion
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}
