"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Bell, BellRing } from "lucide-react";
import { cn } from "@/lib/utils";
import { apiProxy, ApiError } from "@/lib/api";
import { Spinner } from "@/components/ui/spinner";

export function FollowVendorButton({ sellerId }: { sellerId: string }) {
  const router = useRouter();
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiProxy(`/follows/${sellerId}`)
      .then((r: { following: boolean }) => setIsFollowing(r.following))
      .catch(() => undefined);
  }, [sellerId]);

  async function toggle() {
    setLoading(true);
    try {
      if (isFollowing) {
        await apiProxy(`/follows/${sellerId}`, { method: "DELETE" });
        setIsFollowing(false);
      } else {
        await apiProxy(`/follows/${sellerId}`, { method: "POST" });
        setIsFollowing(true);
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
      whileTap={{ scale: 0.94 }}
      className={cn(
        "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-colors",
        isFollowing ? "bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300" : "bg-surface-soft text-ink",
      )}
    >
      {loading ? (
        <Spinner size={14} />
      ) : isFollowing ? (
        <BellRing size={14} strokeWidth={2.5} />
      ) : (
        <Bell size={14} strokeWidth={2.5} />
      )}
      {isFollowing ? "Suivi" : "Suivre"}
    </motion.button>
  );
}
