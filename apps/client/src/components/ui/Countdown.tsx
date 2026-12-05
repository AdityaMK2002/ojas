import { useCountdown } from "../../hooks/useCountdown";
import { cn } from "../../lib/cn";

type Props = {
  to: string | number | Date;
  size?: "sm" | "lg";
  /** Drop leading units that are zero (days, then hours), for short timers like a payment hold. */
  compact?: boolean;
  className?: string;
};

export function Countdown({ to, size = "lg", compact, className }: Props) {
  const t = useCountdown(new Date(to).getTime());
  let units: [number, string][] = [
    [t.days, "Days"],
    [t.hours, "Hours"],
    [t.minutes, "Mins"],
    [t.seconds, "Secs"],
  ];
  if (compact) {
    while (units.length > 2 && units[0]![0] === 0) units = units.slice(1);
  }
  return (
    <div className={cn("flex", size === "lg" ? "gap-4 sm:gap-6" : "gap-3", className)} role="timer" aria-live="off">
      {units.map(([v, label]) => (
        <div key={label} className={cn("text-center", size === "lg" ? "min-w-14" : "min-w-9")}>
          <p className={cn("font-serif lining-nums tabular-nums leading-none", size === "lg" ? "text-5xl sm:text-6xl" : "text-2xl")}>{String(v).padStart(2, "0")}</p>
          <p className="label mt-1.5 text-[0.5625rem] text-stone">{label}</p>
        </div>
      ))}
    </div>
  );
}
