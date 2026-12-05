import { useEffect, useState } from "react";

export type Countdown = { days: number; hours: number; minutes: number; seconds: number; done: boolean };

function diff(target: number): Countdown {
  const ms = Math.max(0, target - Date.now());
  const s = Math.floor(ms / 1000);
  return {
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
    done: ms === 0,
  };
}

export function useCountdown(target: number): Countdown {
  const [value, setValue] = useState(() => diff(target));

  useEffect(() => {
    setValue(diff(target));
    const id = setInterval(() => setValue(diff(target)), 1000);
    return () => clearInterval(id);
  }, [target]);

  return value;
}
