"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { apiProxy, ApiError } from "@/lib/api";
import { trackEvent } from "@/lib/analytics";

export function AddToCartButton({ articleId }: { articleId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  async function handleClick() {
    setError(null);
    setLoading(true);
    try {
      await apiProxy("/cart/items", { method: "POST", body: JSON.stringify({ articleId }) });
      trackEvent("add_to_cart", window.location.pathname);
      setAdded(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push("/connexion");
        return;
      }
      setError(err instanceof ApiError ? err.message : "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  }

  if (added) {
    return (
      <div className="space-y-2">
        <Alert variant="success">Article ajouté au panier.</Alert>
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={() => router.push("/")}>
            Continuer mes achats
          </Button>
          <Button className="flex-1" onClick={() => router.push("/panier")}>
            Voir le panier
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <Button size="lg" className="w-full gap-2" onClick={handleClick} loading={loading}>
        {!loading && <ShoppingBag size={18} strokeWidth={2} />}
        Ajouter au panier
      </Button>
      {error && (
        <p className="mt-2 text-sm text-danger">{error}</p>
      )}
    </div>
  );
}
