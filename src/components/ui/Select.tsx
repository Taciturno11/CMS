import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export type SelectOption = {
  label: string;
  value: string;
};

type SelectProps = {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  searchable?: boolean;
};

export default function Select({ options, value, onChange, placeholder = "Seleccionar", className = "", disabled = false, searchable = false }: SelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [menuPosition, setMenuPosition] = useState({ left: 0, top: 0, width: 0, maxHeight: 256 });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const selectedOption = options.find((option) => option.value === value);
  const selectedLabel = selectedOption?.label || "";
  const normalizedSearch = search.trim().toLowerCase();
  const shouldFilter = searchable && normalizedSearch.length > 0 && search !== selectedLabel;
  const visibleOptions = shouldFilter ? options.filter((option) => option.label.toLowerCase().includes(normalizedSearch)) : options;
  const inputValue = isOpen ? search : selectedOption?.label || "";

  function openMenu() {
    setSearch(selectedLabel);
    setIsOpen(true);
  }

  function updateMenuPosition() {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;

    const gap = 6;
    const margin = 12;
    const preferredHeight = 256;
    const spaceBelow = window.innerHeight - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const opensAbove = spaceBelow < 180 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(140, Math.min(preferredHeight, opensAbove ? spaceAbove - gap : spaceBelow - gap));

    setMenuPosition({
      left: rect.left,
      top: opensAbove ? rect.top - gap - maxHeight : rect.bottom + gap,
      width: rect.width,
      maxHeight,
    });
  }

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (!containerRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setIsOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) return;

    updateMenuPosition();
    if (searchable) {
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }

    window.addEventListener("resize", updateMenuPosition);
    window.addEventListener("scroll", updateMenuPosition, true);

    return () => {
      window.removeEventListener("resize", updateMenuPosition);
      window.removeEventListener("scroll", updateMenuPosition, true);
    };
  }, [isOpen, searchable]);

  useEffect(() => {
    if (!isOpen) setSearch("");
  }, [isOpen]);

  const menu = isOpen
    ? createPortal(
        <div
          ref={menuRef}
          className="app-select-menu fixed z-[10000] overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-2xl"
          style={{ left: menuPosition.left, top: menuPosition.top, width: menuPosition.width, maxHeight: menuPosition.maxHeight }}
        >
          {visibleOptions.length === 0 ? (
            <div className="app-select-empty px-3 py-3 text-sm text-slate-500">Sin resultados</div>
          ) : null}

          {visibleOptions.map((option) => {
            const active = option.value === value;
            return (
              <button
                key={option.value}
                className={`app-select-option flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm transition ${
                  active ? "bg-blue-50 font-semibold text-blue-700" : "text-slate-700 hover:bg-slate-50"
                }`}
                type="button"
                onClick={() => {
                  onChange(option.value);
                  setIsOpen(false);
                }}
              >
                <span className="truncate">{option.label}</span>
                {active ? <span className="material-symbols-outlined text-base text-blue-600">check</span> : null}
              </button>
            );
          })}
        </div>,
        document.body,
      )
    : null;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {searchable ? (
        <div
          className={`app-select-trigger flex w-full items-center justify-between gap-3 rounded-md border px-3 py-2 text-left text-sm outline-none transition ${
            disabled
              ? "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400"
              : isOpen
                ? "border-blue-400 bg-white ring-4 ring-blue-500/10"
                : "border-slate-200 bg-white hover:border-blue-200"
          }`}
        >
          <input
            ref={inputRef}
            className="app-select-input min-w-0 flex-1 bg-transparent text-sm font-medium text-slate-900 outline-none placeholder:text-slate-400 disabled:cursor-not-allowed disabled:text-slate-400"
            disabled={disabled}
            placeholder={placeholder}
            type="text"
            value={inputValue}
            onChange={(event) => {
              setSearch(event.target.value);
              setIsOpen(true);
            }}
            onFocus={openMenu}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setIsOpen(false);
              }
            }}
          />
          <button
            className="grid shrink-0 place-items-center text-slate-400"
            disabled={disabled}
            type="button"
            onClick={() => {
              if (isOpen) {
                setIsOpen(false);
              } else {
                openMenu();
              }
            }}
          >
            <span className={`material-symbols-outlined text-lg transition ${isOpen ? "rotate-180 text-blue-500" : ""}`}>expand_more</span>
          </button>
        </div>
      ) : (
        <button
          className={`app-select-trigger flex w-full items-center justify-between gap-3 rounded-md border px-3 py-2 text-left text-sm outline-none transition ${
            disabled
              ? "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400"
              : isOpen
                ? "border-blue-400 bg-white ring-4 ring-blue-500/10"
                : "border-slate-200 bg-white hover:border-blue-200"
          }`}
          disabled={disabled}
          type="button"
          onClick={() => setIsOpen((current) => !current)}
        >
          <span className={selectedOption ? "truncate font-medium text-slate-900" : "truncate text-slate-400"}>{selectedOption?.label || placeholder}</span>
          <span className={`material-symbols-outlined text-lg text-slate-400 transition ${isOpen ? "rotate-180 text-blue-500" : ""}`}>expand_more</span>
        </button>
      )}
      {menu}
    </div>
  );
}
