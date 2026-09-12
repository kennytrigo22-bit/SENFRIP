"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";
import { apiProxy, ApiError } from "@/lib/api";
import { trackEvent } from "@/lib/analytics";
import { Spinner } from "@/components/ui/spinner";

export function FavoriteButton({
  articleId,
  variant = "default",
  size = "md",
}: {
  articleId: string;
  variant?: "default" | "floating";
  size?: "sm" | "md";
}) {
  const router = useRouter();
  const [isFavorite, setIsFavorite] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiProxy("/favorites/mine")
      .then((favorites: { articleId: string }[]) =>
        setIsFavorite(favorites.some((f) => f.articleId === articleId)),
      )
      .catch(() => undefined);
  }, [articleId]);

  async function toggle(e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setLoading(true);
    try {
      if (isFavorite) {
        await apiProxy(`/favorites/${articleId}`, { method: "DELETE" });
        setIsFavorite(false);
      } else {
        await apiProxy("/favorites", { method: "POST", body: JSON.stringify({ articleId }) });
        setIsFavorite(true);
        trackEvent("toggle_favorite", window.location.pathname);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push("/connexion");
        return;
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <motion.button
      type="button"
      onClick={toggle}
      disabled={loading}
      whileTap={{ scale: 0.8 }}
      aria-label={isFavorite ? "Retirer des favoris" : "Ajouter aux favoris"}
      className={cn(
        "flex flex-shrink-0 items-center justify-center rounded-full transition-colors",
        size === "sm" ? "h-8 w-8" : "h-12 w-12",
        variant === "floating" ? "bg-surface/90 shadow-soft backdrop-blur" : "bg-surface-soft",
      )}
    >
      <motion.span
        animate={isFavorite ? { scale: [1, 1.35, 1] } : { scale: 1 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        className="flex"
      >
        {loading ? (
          <Spinner size={size === "sm" ? 16 : 20} />
        ) : (
          <Heart
            size={size === "sm" ? 16 : 20}
            strokeWidth={2}
            className={isFavorite ? "fill-accent-500 text-accent-500" : "text-ink"}
          />
        )}
      </motion.span>
    </motion.button>
  );
}
