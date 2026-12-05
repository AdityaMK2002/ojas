import type { ButtonHTMLAttributes } from "react";
import { cn } from "../../lib/cn";

type Variant = "primary" | "outline" | "light" | "link" | "danger";
type Size = "md" | "lg" | "sm";

const base =
  "inline-flex items-center justify-center gap-2 font-medium uppercase tracking-label transition-colors duration-300 ease-out-expo disabled:pointer-events-none disabled:opacity-40";

const variants: Record<Variant, string> = {
  primary: "bg-ink text-paper hover:bg-ink/85",
  outline: "border border-ink text-ink hover:bg-ink hover:text-paper",
  light: "bg-paper text-ink hover:bg-bone",
  link: "text-ink underline decoration-1 underline-offset-[6px] hover:decoration-2",
  danger: "border border-clay text-clay hover:bg-clay hover:text-paper",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-4 text-[0.625rem]",
  md: "h-11 px-7 text-[0.6875rem]",
  lg: "h-14 px-10 text-xs",
};

type StyleOptions = { variant?: Variant; size?: Size; className?: string };

/** Use directly on <Link> / <a> to give them button styling. */
export function buttonStyles({ variant = "primary", size = "md", className }: StyleOptions = {}) {
  return cn(base, variants[variant], variant !== "link" && sizes[size], className);
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  Omit<StyleOptions, "className"> & { loading?: boolean };

export function Button({ variant, size, className, type = "button", loading, disabled, children, ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonStyles({ variant, size, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />}
      {children}
    </button>
  );
}
