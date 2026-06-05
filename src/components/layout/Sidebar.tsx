import { useState } from "react";
import { NavLink } from "react-router-dom";
import { MaterialIcon } from "../admin/adminShared";
import { useTheme } from "../../providers/ThemeProvider";

export type SidebarSection = {
  key: string;
  path: string;
  icon: string;
  label: string;
};

type SidebarProps = {
  collapsedLogoSrc?: string;
  expandedLogoSrc?: string;
  sections: SidebarSection[];
  subtitle?: string;
};

function SidebarNavItem({ icon, label, path, collapsed = false }) {
  return (
    <NavLink
      className={({ isActive }) =>
        `app-nav-item flex h-10 w-[216px] items-center gap-3 rounded-lg px-3 text-left text-sm transition-colors ${
          isActive ? "active bg-blue-50 text-blue-700 ring-1 ring-blue-100" : "text-slate-600 hover:bg-sky-50 hover:text-blue-700"
        }`
      }
      title={collapsed ? label : undefined}
      to={path}
    >
      {({ isActive }) => (
        <>
          <MaterialIcon className={`nav-icon shrink-0 text-xl ${isActive ? "text-blue-600" : "text-slate-400"}`}>{icon}</MaterialIcon>
          <span
            className={`min-w-0 truncate font-medium transition-opacity duration-150 ease-out ${
              collapsed ? "opacity-0" : "opacity-100"
            }`}
          >
            {label}
          </span>
        </>
      )}
    </NavLink>
  );
}

export default function Sidebar({
  collapsedLogoSrc = "/icono_unitek.png",
  expandedLogoSrc = "/unitek_logo.png",
  sections,
  subtitle = "Centro control Unitek",
}: SidebarProps) {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const { isDark, toggleTheme } = useTheme();
  const themeLabel = isDark ? "Tema claro" : "Tema noche";
  const themeTitle = isDark ? "Activar tema claro" : "Activar tema noche";

  return (
    <aside
      className={`app-sidebar hidden shrink-0 overflow-hidden border-r border-slate-200 bg-white transition-[width] duration-200 ease-out will-change-[width] lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col ${
        isSidebarCollapsed ? "w-[76px]" : "w-[244px]"
      }`}
    >
      <div className="h-[112px] border-b border-slate-100 px-3.5 py-5">
        <div className="relative h-12 w-[216px]">
          <button
            className={`group absolute left-0 top-0 grid h-12 w-12 place-items-center rounded-lg transition-opacity duration-150 ease-out ${
              isSidebarCollapsed ? "opacity-100" : "pointer-events-none opacity-0"
            }`}
            type="button"
            onClick={() => setIsSidebarCollapsed(false)}
            title={isSidebarCollapsed ? "Expandir sidebar" : undefined}
          >
            <img
              src={collapsedLogoSrc}
              alt="Unitek"
              className="h-10 w-10 object-contain transition-opacity duration-100 ease-out group-hover:opacity-0"
            />
            <span className="absolute inset-0 m-auto grid h-9 w-9 scale-95 place-items-center rounded-md border border-blue-200 bg-blue-50 text-blue-700 opacity-0 shadow-sm transition-all duration-100 ease-out group-hover:scale-100 group-hover:border-blue-300 group-hover:bg-blue-100 group-hover:opacity-100">
              <MaterialIcon className="text-lg">keyboard_double_arrow_right</MaterialIcon>
            </span>
          </button>
          <div className={`absolute left-0 top-0 flex h-12 w-[216px] items-center justify-between gap-3 transition-opacity duration-150 ease-out ${
            isSidebarCollapsed ? "pointer-events-none opacity-0" : "opacity-100"
          }`}>
            <img src={expandedLogoSrc} alt="Unitek" className="h-auto w-[136px] object-contain" />
            <button
              className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-slate-200 bg-white text-slate-500 transition-colors duration-150 ease-out hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
              type="button"
              onClick={() => setIsSidebarCollapsed(true)}
              title="Colapsar sidebar"
            >
              <MaterialIcon className="text-lg">keyboard_double_arrow_left</MaterialIcon>
            </button>
          </div>
        </div>
        <p
          className={`mt-4 truncate text-xs font-medium uppercase tracking-[0.18em] text-slate-400 transition-opacity duration-150 ease-in-out ${
            isSidebarCollapsed ? "opacity-0" : "opacity-100"
          }`}
        >
          {subtitle}
        </p>
      </div>

      <nav className="grid gap-1 px-3.5 py-5">
        {sections.map((section) => (
          <SidebarNavItem key={section.key} collapsed={isSidebarCollapsed} icon={section.icon} label={section.label} path={section.path} />
        ))}
      </nav>

      <div className="mt-auto border-t border-slate-100 px-3.5 py-4">
        {/* Keep the collapsed theme button square so its border stays fully visible. */}
        <button
          className={`app-theme-toggle flex h-10 items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 text-left text-sm font-semibold text-slate-600 transition-[width,background-color,border-color,color] hover:border-blue-200 hover:bg-sky-50 hover:text-blue-700 ${
            isSidebarCollapsed ? "w-12 justify-left px-0" : "w-[216px]"
          }`}
          type="button"
          onClick={toggleTheme}
          title={isSidebarCollapsed ? themeTitle : undefined}
        >
          <MaterialIcon className={`toggle-icon shrink-0 text-xl ${isDark ? "text-amber-300" : "text-slate-400"}`}>
            {isDark ? "light_mode" : "dark_mode"}
          </MaterialIcon>
          <span
            className={`min-w-0 truncate transition-opacity duration-150 ease-out ${
              isSidebarCollapsed ? "opacity-0" : "opacity-100"
            }`}
          >
            {themeLabel}
          </span>
        </button>
      </div>
    </aside>
  );
}
