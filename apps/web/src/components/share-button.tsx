"use client";

import { useState, type MouseEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Share2, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export function ShareButton({
  title,
  variant = "default",
  size = "md",
}: {
  title: string;
  variant?: "default" | "floating";
  size?: "sm" | "md";
}) {
  const [copied, setCopied] = useState(false);

  async function handleShare(e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const url = window.location.href;

    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {
        // L'utilisateur a annulé le partage — rien à faire.
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Presse-papiers indisponible (contexte non sécurisé, permission refusée...).
    }
  }

  return (
    <div className="relative">
      <motion.button
        type="button"
        onClick={handleShare}
        whileTap={{ scale: 0.85 }}
        aria-label="Partager"
        className={cn(
          "flex flex-shrink-0 items-center justify-center rounded-full transition-colors",
          size === "sm" ? "h-8 w-8" : "h-10 w-10",
          variant === "floating" ? "bg-surface/90 shadow-soft backdrop-blur" : "bg-surface-soft text-ink",
        )}
      >
        <Share2 size={size === "sm" ? 16 : 18} strokeWidth={2} />
      </motion.button>
      <AnimatePresence>
        {copied && (
          <motion.span
            initial={{ opacity: 0, y: 4, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.9 }}
            className="absolute right-0 top-full z-10 mt-1.5 flex items-center gap-1 whitespace-nowrap rounded-full bg-ink px-2.5 py-1 text-xs font-semibold text-bg shadow-pop"
          >
            <Check size={12} strokeWidth={2.5} />
            Lien copié
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}
