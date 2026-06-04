import type { HTMLAttributes, ReactNode } from "react";

type CardProps = HTMLAttributes<HTMLElement> & {
  children: ReactNode;
};

export default function Card({ children, className = "", ...props }: CardProps) {
  return (
    <section className={`app-card rounded-lg border border-slate-300 bg-white p-4 shadow-lg shadow-slate-300/60 ${className}`} {...props}>
      {children}
    </section>
  );
}
