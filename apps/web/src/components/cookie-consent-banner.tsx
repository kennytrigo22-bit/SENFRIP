"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Cookie } from "lucide-react";
import { getCookieConsent, setCookieConsent } from "@/lib/analytics";

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (getCookieConsent() === null) setVisible(true);
  }, []);

  function choose(value: "accepted" | "declined") {
    setCookieConsent(value);
    setVisible(false);
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-surface p-4 shadow-pop lg:bottom-4 lg:left-1/2 lg:right-auto lg:w-[520px] lg:-translate-x-1/2 lg:rounded-card lg:border"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
              <Cookie size={18} strokeWidth={2} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">Nous utilisons des cookies</p>
              <p className="mt-1 text-xs text-muted">
                En plus des cookies nécessaires au fonctionnement du site, nous aimerions utiliser des cookies de
                mesure d&apos;audience (visiteur nouveau/récurrent, appareil) pour mieux comprendre nos utilisateurs.
                Aucune donnée personnelle identifiable n&apos;est collectée.{" "}
                <Link href="/legal/cookies" className="font-semibold text-brand-600 underline">
                  En savoir plus
                </Link>
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() => choose("accepted")}
                  className="h-9 flex-1 rounded-full bg-accent-500 px-4 text-xs font-bold text-brand-900 transition-transform active:scale-95"
                >
                  Accepter
                </button>
                <button
                  onClick={() => choose("declined")}
                  className="h-9 flex-1 rounded-full bg-surface-soft px-4 text-xs font-bold text-ink transition-transform active:scale-95"
                >
                  Refuser
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
