import Button from "./Button";

type PaginationProps = {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  itemLabel?: string;
  onPageChange: (page: number) => void;
};

function singularize(label: string) {
  if (label.endsWith("es")) return label.slice(0, -2);
  if (label.endsWith("s")) return label.slice(0, -1);
  return label;
}

export default function Pagination({ page, pageSize, totalItems, totalPages, itemLabel = "registros", onPageChange }: PaginationProps) {
  if (totalItems === 0) return null;

  const firstItem = (page - 1) * pageSize + 1;
  const lastItem = Math.min(page * pageSize, totalItems);
  const visibleItems = lastItem - firstItem + 1;
  const visibleLabel = visibleItems === 1 ? singularize(itemLabel) : itemLabel;

  return (
    <div className="app-pagination flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/80 px-4 py-2.5 text-sm">
      <p className="text-xs font-bold text-slate-600">
        {visibleItems} {visibleLabel} / {totalItems} total
      </p>
      <div className="flex items-center gap-2">
        <Button className="px-2.5 py-1.5 text-xs" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          Anterior
        </Button>
        <Button className="px-2.5 py-1.5 text-xs" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
          Siguiente
        </Button>
        <span className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600">
          Pagina {page} de {totalPages}
        </span>
      </div>
    </div>
  );
}
