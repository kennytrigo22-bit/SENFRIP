"use client";

import { ButtonHTMLAttributes, forwardRef } from "react";
import { motion, type HTMLMotionProps } from "framer-motion";
import { type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Spinner } from "./spinner";

const TONE_CLASSES = {
  brand: "bg-brand-50 text-brand-700 hover:bg-brand-100 dark:bg-brand-900/30 dark:text-brand-300 dark:hover:bg-brand-900/50",
  accent:
    "bg-accent-50 text-accent-600 hover:bg-accent-100 dark:bg-accent-500/15 dark:text-accent-400 dark:hover:bg-accent-500/25",
  neutral: "bg-surface-soft text-ink hover:bg-border/60",
  danger: "bg-red-50 text-danger hover:bg-red-100 dark:bg-red-900/20 dark:text-red-400 dark:hover:bg-red-900/40",
  warning:
    "bg-warning-50 text-warning-700 hover:bg-warning-100 dark:bg-warning-700/20 dark:text-warning-300 dark:hover:bg-warning-700/35",
  success:
    "bg-brand-50 text-success hover:bg-brand-100 dark:bg-brand-900/30 dark:text-brand-300 dark:hover:bg-brand-900/50",
} as const;

export interface IconActionButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd"> {
  icon: LucideIcon;
  label: string;
  tone?: keyof typeof TONE_CLASSES;
  showLabel?: boolean;
  loading?: boolean;
}

// Bouton d'action compact pour les listes admin (modifier/supprimer/bannir/...)
// — pastille circulaire teintée avec icône, libellé en infobulle native (title)
// et optionnellement affiché à côté sur les écrans qui ont la place.
export const IconActionButton = forwardRef<HTMLButtonElement, IconActionButtonProps>(
  ({ icon: Icon, label, tone = "neutral", showLabel = false, loading, className, disabled, ...props }, ref) => {
    const isDisabled = disabled || loading;
    return (
      <motion.button
        ref={ref}
        type="button"
        title={label}
        aria-label={label}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        whileHover={{ scale: isDisabled ? 1 : 1.05 }}
        whileTap={{ scale: isDisabled ? 1 : 0.94 }}
        transition={{ type: "spring", stiffness: 500, damping: 30 }}
        className={cn(
          "inline-flex h-9 items-center justify-center gap-1.5 rounded-full font-sans text-xs font-bold transition-colors disabled:pointer-events-none disabled:opacity-40",
          showLabel ? "px-3.5" : "w-9",
          TONE_CLASSES[tone],
          className,
        )}
        {...(props as HTMLMotionProps<"button">)}
      >
        {loading ? <Spinner size={15} /> : <Icon size={15} strokeWidth={2.25} />}
        {showLabel && <span>{label}</span>}
      </motion.button>
    );
  },
);
IconActionButton.displayName = "IconActionButton";
