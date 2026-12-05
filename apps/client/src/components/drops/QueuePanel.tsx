import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "react-router-dom";
import { Button, buttonStyles } from "../ui/Button";
import { Countdown } from "../ui/Countdown";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { api, errorMessage } from "../../lib/api";
import type { DropInfo, QueueState } from "../../types";

/**
 * Waiting-room control for a live drop. Polls the queue position while the
 * shopper is waiting and shows the countdown on their admitted slot.
 */
export function QueuePanel({ drop, maxPerCustomer, compact }: { drop: DropInfo; maxPerCustomer?: number; compact?: boolean }) {
  const { user } = useAuth();
  const toast = useToast();
  const qc = useQueryClient();
  const loc = useLocation();
  const key = ["queue", drop.slug, user?.id];

  const queue = useQuery({
    queryKey: key,
    queryFn: () => api.get<QueueState>(`/drops/${drop.slug}/queue`),
    enabled: !!user && drop.status === "live",
    refetchInterval: (q) => (q.state.data?.state === "waiting" ? 4000 : false),
  });

  const join = useMutation({
    mutationFn: () => api.post<QueueState>(`/drops/${drop.slug}/queue`),
    onSuccess: (state) => qc.setQueryData(key, state),
    onError: (e) => toast.error(errorMessage(e)),
  });

  const state = queue.data;
  const box = compact ? "border border-line p-5" : "border border-line bg-paper p-6 sm:p-8";

  if (drop.status === "upcoming") {
    return (
      <div className={box}>
        <p className="label text-stone">Opens in</p>
        <Countdown to={drop.startsAt} size="sm" className="mt-3" />
      </div>
    );
  }
  if (drop.status === "ended") {
    return (
      <div className={box}>
        <p className="label">This drop has ended</p>
        <p className="mt-2 text-sm text-stone">Thank you for being part of it. Join the list to hear about the next one.</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className={box}>
        <p className="label">Live now</p>
        <p className="mt-2 text-sm text-stone">Sign in to join the waiting room. Everyone gets a fair turn.</p>
        <Link to={`/login?next=${encodeURIComponent(loc.pathname)}`} className={buttonStyles({ className: "mt-5 w-full" })}>
          Sign in to join
        </Link>
      </div>
    );
  }

  if (state?.state === "admitted") {
    return (
      <div className={`${box} border-ink`}>
        <p className="label text-clay">You're in</p>
        <p className="mt-2 text-sm text-stone">
          Your shopping slot is open{maxPerCustomer ? ` — up to ${maxPerCustomer} per piece` : ""}. Check out before it closes.
        </p>
        <Countdown to={state.expiresAt} size="sm" compact className="mt-4" />
      </div>
    );
  }

  if (state?.state === "waiting") {
    return (
      <div className={box} aria-live="polite">
        <p className="label">In the waiting room</p>
        <p className="mt-3 font-serif text-5xl leading-none">#{state.position}</p>
        <p className="mt-2 text-sm text-stone">
          {state.ahead} {state.ahead === 1 ? "person" : "people"} ahead of you · about {Math.max(1, state.etaMinutes)} min.
          Keep this page open — we'll let you in automatically.
        </p>
      </div>
    );
  }

  return (
    <div className={box}>
      <p className="label">Live now</p>
      <p className="mt-2 text-sm text-stone">To keep things fair, shoppers enter in order. Join the waiting room to get your turn.</p>
      <Button className="mt-5 w-full" loading={join.isPending || queue.isLoading} onClick={() => join.mutate()}>
        Join the waiting room
      </Button>
    </div>
  );
}
