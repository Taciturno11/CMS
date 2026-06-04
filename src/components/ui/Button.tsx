import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  variant?: "primary" | "secondary" | "danger";
};

export default function Button({ children, className = "", variant = "secondary", ...props }: ButtonProps) {
  const variants = {
    primary: "app-button-primary bg-blue-600 text-white hover:bg-blue-700 disabled:bg-slate-300 disabled:text-slate-500 disabled:hover:bg-slate-300",
    secondary: "app-button-secondary border border-slate-200 bg-white text-slate-700 hover:border-blue-200 hover:text-blue-700",
    danger: "app-button-danger border border-red-200 bg-white text-red-700 hover:bg-red-50",
  };

  return (
    <button className={`inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-semibold transition ${variants[variant]} ${className}`} type="button" {...props}>
      {children}
    </button>
  );
}
