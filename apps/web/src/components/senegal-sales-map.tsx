"use client";

import { useState } from "react";
import { motion } from "framer-motion";

interface ZoneSales {
  city: string;
  orderCount: number;
  totalAmount: number;
}

// Positions approximatives (en % de la carte) des principales villes du
// Sénégal — silhouette stylisée, pas un tracé géographique précis.
const CITY_POSITIONS: Record<string, { x: number; y: number }> = {
  Dakar: { x: 9, y: 36 },
  Pikine: { x: 11, y: 37 },
  Guédiawaye: { x: 10, y: 35 },
  Rufisque: { x: 13, y: 38 },
  Thiès: { x: 20, y: 40 },
  Mbour: { x: 19, y: 49 },
  "Saint-Louis": { x: 14, y: 9 },
  Louga: { x: 24, y: 22 },
  Diourbel: { x: 30, y: 38 },
  Touba: { x: 32, y: 33 },
  Kaolack: { x: 39, y: 52 },
  Fatick: { x: 29, y: 49 },
  Ziguinchor: { x: 27, y: 88 },
  Kolda: { x: 47, y: 78 },
  Tambacounda: { x: 66, y: 56 },
  Kédougou: { x: 76, y: 84 },
  Matam: { x: 58, y: 16 },
  Kaffrine: { x: 45, y: 47 },
  Sédhiou: { x: 36, y: 84 },
};

function normalizeCity(city: string): string {
  const trimmed = city.trim();
  const found = Object.keys(CITY_POSITIONS).find((c) => c.toLowerCase() === trimmed.toLowerCase());
  return found ?? trimmed;
}

export function SenegalSalesMap({ zones }: { zones: ZoneSales[] }) {
  const [hovered, setHovered] = useState<string | null>(null);
  const maxOrders = Math.max(1, ...zones.map((z) => z.orderCount));

  const placed = zones
    .map((z) => ({ ...z, pos: CITY_POSITIONS[normalizeCity(z.city)] }))
    .filter((z): z is ZoneSales & { pos: { x: number; y: number } } => !!z.pos);

  const unplaced = zones.filter((z) => !CITY_POSITIONS[normalizeCity(z.city)]);

  return (
    <div>
      <div className="relative mx-auto aspect-[4/5] w-full max-w-xs overflow-visible">
        <svg viewBox="0 0 100 100" className="h-full w-full" fill="none">
          {/* Silhouette stylisée du Sénégal (approximative) */}
          <path
            d="M6,30 C5,22 9,14 15,8 C20,4 28,3 34,6 C42,8 50,10 58,14 C66,17 72,20 70,26
               C74,30 78,34 76,40 C80,44 78,50 74,52 C76,58 72,62 68,60
               C70,68 64,72 60,70 C62,78 56,84 50,82 C48,88 40,92 34,90
               C30,94 24,92 22,86 C16,84 14,78 16,72 C10,70 8,64 10,58
               C6,54 6,48 9,44 C5,40 4,34 6,30 Z"
            className="fill-brand-50 stroke-brand-300 dark:fill-brand-900/20 dark:stroke-brand-700"
            strokeWidth="1"
          />
          {/* Découpe approximative de l'enclave de la Gambie */}
          <path
            d="M14,52 C24,50 34,51 44,53 C44,55 44,57 44,59 C34,58 24,57 14,56 Z"
            className="fill-surface-soft stroke-brand-300 dark:stroke-brand-700"
            strokeWidth="0.6"
          />

          {placed.map((z) => {
            const intensity = z.orderCount / maxOrders;
            const radius = 1.8 + intensity * 3.2;
            return (
              <g key={z.city}>
                <motion.circle
                  cx={z.pos.x}
                  cy={z.pos.y}
                  r={radius}
                  className="cursor-pointer fill-red-500"
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 0.85, scale: 1 }}
                  transition={{ duration: 0.4 }}
                  onMouseEnter={() => setHovered(z.city)}
                  onMouseLeave={() => setHovered(null)}
                />
                <motion.circle
                  cx={z.pos.x}
                  cy={z.pos.y}
                  r={radius}
                  className="fill-red-500"
                  animate={{ r: [radius, radius + 2.5], opacity: [0.5, 0] }}
                  transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }}
                />
              </g>
            );
          })}
        </svg>

        {hovered &&
          placed
            .filter((z) => z.city === hovered)
            .map((z) => (
              <div
                key={z.city}
                style={{ left: `${z.pos.x}%`, top: `${z.pos.y}%` }}
                className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+8px)] whitespace-nowrap rounded-lg bg-ink px-2.5 py-1.5 text-xs font-semibold text-bg shadow-pop"
              >
                {z.city} — {z.orderCount} commande{z.orderCount > 1 ? "s" : ""}
                <br />
                {z.totalAmount.toLocaleString("fr-FR")} FCFA
              </div>
            ))}
      </div>

      <div className="mt-4 space-y-1.5">
        {placed.slice(0, 6).map((z) => (
          <div key={z.city} className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 text-ink">
              <span className="h-2 w-2 flex-shrink-0 rounded-full bg-red-500" />
              {z.city}
            </span>
            <span className="text-muted">
              {z.orderCount} commande{z.orderCount > 1 ? "s" : ""} · {z.totalAmount.toLocaleString("fr-FR")} FCFA
            </span>
          </div>
        ))}
        {unplaced.length > 0 && (
          <p className="pt-1 text-xs text-muted">
            Autres villes non localisées sur la carte : {unplaced.map((z) => z.city).join(", ")}
          </p>
        )}
      </div>
    </div>
  );
}
