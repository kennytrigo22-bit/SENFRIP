"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { UserX, UserCheck } from "lucide-react";
import { IconActionButton } from "@/components/ui/icon-action-button";
import { apiProxy, ApiError } from "@/lib/api";

export function BlockVendorButton({ sellerId }: { sellerId: string }) {
  const router = useRouter();
  const [blocked, setBlocked] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiProxy(`/blocks/${sellerId}/status`)
      .then((r: { blockedByMe: boolean }) => setBlocked(r.blockedByMe))
      .catch(() => undefined);
  }, [sellerId]);

  async function toggle() {
    setLoading(true);
    try {
      if (blocked) {
        await apiProxy(`/blocks/${sellerId}`, { method: "DELETE" });
        setBlocked(false);
      } else {
        await apiProxy(`/blocks/${sellerId}`, { method: "POST" });
        setBlocked(true);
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
    <IconActionButton
      icon={blocked ? UserCheck : UserX}
      label={blocked ? "Débloquer" : "Bloquer"}
      tone={blocked ? "neutral" : "danger"}
      showLabel
      loading={loading}
      onClick={toggle}
    />
  );
}
