import { useState } from "react";
import { NavLink } from "react-router-dom";
import { MaterialIcon } from "../admin/adminShared";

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
        `app-nav-item flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition ${
          isActive ? "bg-blue-50 text-blue-700 ring-1 ring-blue-100" : "text-slate-600 hover:bg-sky-50 hover:text-blue-700"
        }`
      }
      title={collapsed ? label : undefined}
      to={path}
    >
      {({ isActive }) => (
        <>
          <MaterialIcon className={isActive ? "text-blue-600" : "text-slate-400"}>{icon}</MaterialIcon>
          {collapsed ? null : <span className="font-medium">{label}</span>}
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

  return (
    <aside
      className={`hidden shrink-0 overflow-hidden border-r border-slate-200 bg-white transition-[width] duration-200 ease-out lg:flex lg:flex-col ${
        isSidebarCollapsed ? "w-[84px]" : "w-[280px]"
      }`}
    >
      <div className="border-b border-slate-100 px-4 py-5">
        {isSidebarCollapsed ? (
          <button
            className="group relative mx-auto grid h-12 w-12 place-items-center rounded-lg"
            type="button"
            onClick={() => setIsSidebarCollapsed(false)}
            title="Expandir sidebar"
          >
            <img src={collapsedLogoSrc} alt="Unitek" className="h-10 w-10 object-contain transition-opacity duration-75 ease-out group-hover:opacity-0" />
            <span className="absolute inset-0 m-auto grid h-9 w-9 scale-95 place-items-center rounded-md border border-blue-200 bg-blue-50 text-blue-700 opacity-0 shadow-sm transition-all duration-75 ease-out group-hover:scale-100 group-hover:border-blue-300 group-hover:bg-blue-100 group-hover:opacity-100">
              <MaterialIcon className="text-lg">keyboard_double_arrow_right</MaterialIcon>
            </span>
          </button>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <img src={expandedLogoSrc} alt="Unitek" className="h-auto w-40 object-contain" />
            <button
              className="grid h-9 w-9 place-items-center rounded-md border border-slate-200 bg-white text-slate-500 transition-all duration-200 ease-out hover:-translate-x-0.5 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 hover:shadow-sm"
              type="button"
              onClick={() => setIsSidebarCollapsed(true)}
              title="Colapsar sidebar"
            >
              <MaterialIcon className="text-lg">keyboard_double_arrow_left</MaterialIcon>
            </button>
          </div>
        )}
        {isSidebarCollapsed ? null : <p className="mt-4 text-xs font-medium uppercase tracking-[0.18em] text-slate-400">{subtitle}</p>}
      </div>

      <nav className="grid gap-1 px-4 py-5">
        {sections.map((section) => (
          <SidebarNavItem key={section.key} collapsed={isSidebarCollapsed} icon={section.icon} label={section.label} path={section.path} />
        ))}
      </nav>
    </aside>
  );
}
