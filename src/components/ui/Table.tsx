import type { ReactNode } from "react";

type TableProps = {
  children: ReactNode;
};

export default function Table({ children }: TableProps) {
  return (
    <div className="app-table overflow-x-auto rounded-lg border border-slate-300 bg-white shadow-lg shadow-slate-300/60">
      <table className="w-full min-w-[720px] text-left">{children}</table>
    </div>
  );
}
