import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";

const messages = [
  "Complimentary shipping on orders over ₹4,999",
  "The Solstice drop opens soon — join the list",
  "Easy 15-day returns",
];

export function AnnouncementBar() {
  const [i, setI] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % messages.length), 4500);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="flex h-9 items-center justify-center overflow-hidden bg-ink text-paper">
      <AnimatePresence mode="wait">
        <motion.p
          key={i}
          className="label text-[0.625rem]"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        >
          {messages[i]}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}
