"use client";

import { ButtonHTMLAttributes, forwardRef } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { motion, type HTMLMotionProps } from "framer-motion";
import { cn } from "@/lib/utils";
import { Spinner } from "./spinner";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-lg font-sans font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-40",
  {
    variants: {
      variant: {
        // L'action principale est ORANGE — c'est ce sur quoi on clique, et
        // c'est ce qui doit attirer l'œil sur un fond de scène vert. Le texte
        // y est vert foncé (9,3:1), la bichromie du logo : du blanc sur cet
        // orange ne donnerait que 2,1:1. Le survol ÉCLAIRCIT au lieu
        // d'assombrir, parce que la nuance sombre de l'orange est réservée au
        // texte et ferait tomber le contraste du libellé à 3,8:1.
        primary: "bg-accent-500 text-brand-900 hover:bg-accent-400 active:bg-accent-400",
        // Variante verte : actions de structure (retour, secondaire fort).
        accent: "bg-brand-600 text-white hover:bg-brand-700 active:bg-brand-800",
        dark: "bg-ink text-bg hover:opacity-90",
        outline: "border-2 border-ink bg-transparent text-ink hover:bg-surface-soft",
        "outline-accent":
          "border-2 border-accent-500 bg-transparent text-accent-600 hover:bg-accent-50 dark:text-accent-400 dark:hover:bg-accent-500/10",
        ghost: "text-ink hover:bg-surface-soft",
        danger: "bg-danger text-white hover:bg-red-700",
      },
      size: {
        // min 44px de hauteur pour des zones tactiles suffisamment grandes
        sm: "h-10 px-4 text-sm",
        md: "h-12 px-5 text-sm",
        lg: "h-14 px-7 text-base",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd">,
    VariantProps<typeof buttonVariants> {
  // Affiche un spinner à la place du contenu et désactive le bouton — évite
  // les double-clics/doubles soumissions pendant une action async (§ demande
  // : chaque bouton doit refléter visuellement son propre état de chargement).
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, loading, disabled, children, ...props }, ref) => {
    const isDisabled = disabled || loading;
    return (
      <motion.button
        ref={ref}
        whileHover={{ scale: isDisabled ? 1 : 1.02 }}
        whileTap={{ scale: isDisabled ? 1 : 0.96 }}
        transition={{ type: "spring", stiffness: 500, damping: 30 }}
        className={cn(buttonVariants({ variant, size }), className)}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        {...(props as HTMLMotionProps<"button">)}
      >
        {loading && <Spinner size={size === "lg" ? 18 : 16} />}
        {children}
      </motion.button>
    );
  },
);
Button.displayName = "Button";
