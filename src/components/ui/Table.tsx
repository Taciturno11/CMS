import type { ReactNode } from "react";

type TableProps = {
  children: ReactNode;
};

export default function Table({ children }: TableProps) {
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
      <table className="w-full min-w-[720px] text-left">{children}</table>
    </div>
  );
}
