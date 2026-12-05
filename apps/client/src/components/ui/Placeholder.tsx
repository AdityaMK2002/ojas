import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

type Props = { tone: string; className?: string; children?: ReactNode };

/** Tonal gradient + grain, standing in for product photography. */
export function Placeholder({ tone, className, children }: Props) {
  return (
    <div
      className={cn("grain overflow-hidden", className)}
      style={{
        background: `linear-gradient(165deg, color-mix(in srgb, ${tone} 88%, white), ${tone} 45%, color-mix(in srgb, ${tone} 78%, black))`,
      }}
    >
      {children}
    </div>
  );
}
