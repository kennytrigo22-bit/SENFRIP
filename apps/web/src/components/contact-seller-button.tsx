"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiProxy, ApiError } from "@/lib/api";

export function ContactSellerButton({ sellerId, articleId }: { sellerId: string; articleId?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setError(null);
    setLoading(true);
    try {
      const conversation = await apiProxy("/chat/conversations", {
        method: "POST",
        body: JSON.stringify({ sellerId, articleId }),
      });
      router.push(`/messages/${conversation.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push("/connexion");
        return;
      }
      setError(err instanceof ApiError ? err.message : "Une erreur est survenue.");
      setLoading(false);
    }
  }

  return (
    <div>
      <Button variant="outline" size="sm" className="gap-1.5" onClick={handleClick} loading={loading}>
        {!loading && <MessageCircle size={14} strokeWidth={2} />}
        Contacter
      </Button>
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}
