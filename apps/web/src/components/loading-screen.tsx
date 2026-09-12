"use client";

import { motion } from "framer-motion";
import { ShoppingBag } from "lucide-react";
import { BrandWordmark } from "@/components/brand-wordmark";

const ITEMS = [
  { color: "bg-brand-600", left: "30%", delay: 0 },
  { color: "bg-accent-500", left: "48%", delay: 0.3 },
  { color: "bg-brand-400", left: "66%", delay: 0.6 },
];

export function LoadingScreen() {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-5 py-10">
      <div className="relative flex h-24 w-24 items-center justify-center">
        {ITEMS.map((item, i) => (
          <motion.span
            key={i}
            className={`absolute top-0 h-2.5 w-2.5 rounded-full ${item.color}`}
            style={{ left: item.left }}
            initial={{ y: -6, opacity: 0 }}
            animate={{ y: [-6, 26, 26], opacity: [0, 1, 0] }}
            transition={{ duration: 1.3, repeat: Infinity, delay: item.delay, ease: "easeIn" }}
          />
        ))}
        <ShoppingBag size={56} strokeWidth={1.5} className="text-brand-600" />
      </div>
      <motion.span
        animate={{ opacity: [0.4, 1, 0.4] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
      >
        <BrandWordmark className="text-lg font-extrabold" />
      </motion.span>
    </main>
  );
}
