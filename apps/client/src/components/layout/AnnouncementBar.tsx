import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import type { DropSummary } from "../../types";

type Message = { text: string; to?: string };

export function AnnouncementBar() {
  const [i, setI] = useState(0);
  const drops = useQuery({ queryKey: ["drops"], queryFn: () => api.get<{ items: DropSummary[] }>("/drops"), staleTime: 60_000 });

  const featured = drops.data?.items.find((d) => d.status === "live") ?? drops.data?.items.find((d) => d.status === "upcoming");
  const messages: Message[] = [
    { text: "Complimentary shipping on orders over ₹4,999" },
    ...(featured
      ? [{ text: featured.status === "live" ? `The ${featured.name} drop is live — enter the waiting room` : `The ${featured.name} drop opens soon — join the list`, to: `/drops/${featured.slug}` }]
      : []),
    { text: "Easy 14-day returns" },
  ];

  useEffect(() => {
    const id = setInterval(() => setI((n) => n + 1), 4500);
    return () => clearInterval(id);
  }, []);

  const m = messages[i % messages.length]!;
  return (
    <div className="flex h-9 items-center justify-center overflow-hidden bg-ink text-paper">
      <AnimatePresence mode="wait">
        <motion.p
          key={m.text}
          className="label text-[0.625rem]"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        >
          {m.to ? (
            <Link to={m.to} className="underline underline-offset-4">
              {m.text}
            </Link>
          ) : (
            m.text
          )}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}
