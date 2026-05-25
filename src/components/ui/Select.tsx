import { useEffect, useRef, useState } from "react";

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
};

export default function Select({ options, value, onChange, placeholder = "Seleccionar", className = "" }: SelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const selectedOption = options.find((option) => option.value === value);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        className={`flex w-full items-center justify-between gap-3 rounded-md border bg-white px-3 py-2 text-left text-sm outline-none transition ${
          isOpen ? "border-blue-400 ring-4 ring-blue-500/10" : "border-slate-200 hover:border-blue-200"
        }`}
        type="button"
        onClick={() => setIsOpen((current) => !current)}
      >
        <span className={selectedOption ? "truncate font-medium text-slate-900" : "truncate text-slate-400"}>{selectedOption?.label || placeholder}</span>
        <span className={`material-symbols-outlined text-lg text-slate-400 transition ${isOpen ? "rotate-180 text-blue-500" : ""}`}>expand_more</span>
      </button>

      {isOpen ? (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-xl">
          {options.map((option) => {
            const active = option.value === value;
            return (
              <button
                key={option.value}
                className={`flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm transition ${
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
        </div>
      ) : null}
    </div>
  );
}
