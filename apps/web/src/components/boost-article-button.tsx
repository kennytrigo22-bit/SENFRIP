"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Rocket } from "lucide-react";
import { IconActionButton } from "@/components/ui/icon-action-button";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { apiProxy, ApiError } from "@/lib/api";

interface PricingTier {
  durationDays: number;
  amount: number;
}
interface PaymentInfo {
  tiers: PricingTier[];
  waveNumber: string;
}

type Step = "closed" | "choose-tier" | "confirm-payment" | "success";

export function BoostArticleButton({ articleId }: { articleId: string }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("closed");
  const [info, setInfo] = useState<PaymentInfo | null>(null);
  const [selectedTier, setSelectedTier] = useState<PricingTier | null>(null);
  const [payerPhone, setPayerPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function openForm() {
    setStep("choose-tier");
    setError(null);
    if (!info) {
      try {
        setInfo(await apiProxy("/listing-boosts/pricing"));
      } catch {
        setInfo({ tiers: [], waveNumber: "" });
      }
    }
  }

  function chooseTier(tier: PricingTier) {
    setSelectedTier(tier);
    setStep("confirm-payment");
  }

  async function confirmPayment() {
    if (!selectedTier) return;
    if (!payerPhone.trim()) {
      setError("Renseignez le numéro depuis lequel vous avez effectué le dépôt.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await apiProxy("/listing-boosts", {
        method: "POST",
        body: JSON.stringify({ articleId, durationDays: selectedTier.durationDays, payerPhone: payerPhone.trim() }),
      });
      setStep("success");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push("/connexion");
        return;
      }
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setSubmitting(false);
    }
  }

  if (step === "closed") {
    return (
      <div className="mt-1.5">
        <IconActionButton icon={Rocket} label="Booster" tone="brand" showLabel onClick={openForm} />
      </div>
    );
  }

  if (step === "success") {
    return (
      <p className="mt-1.5 text-xs font-semibold text-success">
        Demande envoyée ! L&apos;équipe KatiKati vérifie votre paiement — votre boost sera actif dans un délai de
        10 minutes à 1 heure.
      </p>
    );
  }

  return (
    <div className="mt-1.5 rounded-2xl bg-surface-soft p-3">
      {step === "choose-tier" && (
        <>
          <p className="mb-2 text-xs font-semibold text-ink">Choisissez une durée de mise en avant</p>
          {info === null ? (
            <p className="text-xs text-muted">Chargement...</p>
          ) : info.tiers.length === 0 ? (
            <p className="text-xs text-danger">Impossible de charger les paliers.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {info.tiers.map((tier) => (
                <Button key={tier.durationDays} type="button" size="sm" variant="outline" onClick={() => chooseTier(tier)}>
                  {tier.durationDays} j — {tier.amount.toLocaleString("fr-FR")} FCFA
                </Button>
              ))}
            </div>
          )}
        </>
      )}

      {step === "confirm-payment" && selectedTier && (
        <>
          <p className="mb-1 text-xs font-semibold text-ink">
            {selectedTier.durationDays} jours — {selectedTier.amount.toLocaleString("fr-FR")} FCFA
          </p>
          <p className="mb-2 text-xs text-muted">
            Effectuez un dépôt Wave de {selectedTier.amount.toLocaleString("fr-FR")} FCFA au numéro{" "}
            <span className="font-semibold text-ink">{info?.waveNumber || "—"}</span>.
          </p>
          <p className="mb-2 text-xs text-muted">
            Une fois le dépôt effectué, renseignez votre numéro de téléphone ci-dessous.
          </p>
          <Label htmlFor={`payerPhone-${articleId}`}>Votre numéro (celui utilisé pour le dépôt)</Label>
          <Input
            id={`payerPhone-${articleId}`}
            value={payerPhone}
            onChange={(e) => setPayerPhone(e.target.value)}
            placeholder="77 123 45 67"
            className="mb-2"
          />
          {error && <p className="mb-2 text-xs text-danger">{error}</p>}
          <Button type="button" size="sm" className="w-full" loading={submitting} onClick={confirmPayment}>
            J&apos;ai effectué le dépôt
          </Button>
        </>
      )}
    </div>
  );
}
