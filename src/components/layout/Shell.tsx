import type { ReactNode } from "react";

type ShellProps = {
  children: ReactNode;
  header: ReactNode;
  sidebar: ReactNode;
};

export default function Shell({ children, header, sidebar }: ShellProps) {
  return (
    <div className="app-shell min-h-screen bg-[#f6f8fb] font-['Inter'] text-sm text-slate-900">
      <div className="min-h-screen lg:flex">
        {sidebar}
        <div className="min-w-0 flex-1">
          {header}
          <main className="px-4 py-6 md:px-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
