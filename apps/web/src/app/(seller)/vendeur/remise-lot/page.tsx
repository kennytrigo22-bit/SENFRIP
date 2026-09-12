"use client";

import { FormEvent, useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { IconActionButton } from "@/components/ui/icon-action-button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { Power, Trash2 } from "lucide-react";
import { apiProxy, ApiError } from "@/lib/api";

interface BundleRule {
  id: string;
  minItems: number;
  discountPercent: number;
  isActive: boolean;
}

export default function VendorBundleDiscountPage() {
  const [rule, setRule] = useState<BundleRule | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [minItems, setMinItems] = useState("2");
  const [discountPercent, setDiscountPercent] = useState("");

  function load() {
    apiProxy("/bundle-discounts/mine")
      .then((r: BundleRule | null) => {
        setRule(r);
        if (r) {
          setMinItems(String(r.minItems));
          setDiscountPercent(String(r.discountPercent));
        }
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
  }

  useEffect(load, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiProxy("/bundle-discounts/mine", {
        method: "PUT",
        body: JSON.stringify({
          minItems: Number(minItems),
          discountPercent: Number(discountPercent),
          isActive: rule?.isActive ?? true,
        }),
      });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleActive() {
    if (!rule) return;
    try {
      await apiProxy("/bundle-discounts/mine", {
        method: "PUT",
        body: JSON.stringify({ minItems: rule.minItems, discountPercent: rule.discountPercent, isActive: !rule.isActive }),
      });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    }
  }

  async function remove() {
    try {
      await apiProxy("/bundle-discounts/mine", { method: "DELETE" });
      setMinItems("2");
      setDiscountPercent("");
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-6 lg:px-8 lg:py-10">
      <PageHeader title="Remise multi-articles" backHref="/vendeur" />
      <p className="mb-6 text-sm text-muted lg:max-w-2xl">
        Offrez une remise automatique aux acheteurs qui prennent plusieurs articles chez vous en une
        seule commande. Si l&apos;acheteur a aussi un code promo, seule la remise la plus avantageuse
        pour lui s&apos;applique — jamais les deux à la fois.
      </p>

      {rule && (
        <Card className="mb-6 lg:max-w-2xl">
          <div className="flex items-center justify-between">
            <span className="font-heading font-bold text-ink">Règle actuelle</span>
            <Badge variant={rule.isActive ? "success" : "neutral"}>{rule.isActive ? "active" : "inactive"}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted">
            -{rule.discountPercent}% dès {rule.minItems} article{rule.minItems > 1 ? "s" : ""} achetés chez vous.
          </p>
          <div className="mt-3 flex gap-1.5">
            <IconActionButton
              icon={Power}
              label={rule.isActive ? "Désactiver" : "Activer"}
              tone={rule.isActive ? "warning" : "success"}
              showLabel
              onClick={toggleActive}
            />
            <IconActionButton icon={Trash2} label="Supprimer" tone="danger" showLabel onClick={remove} />
          </div>
        </Card>
      )}

      <Card className="lg:max-w-2xl">
        <h2 className="mb-3 font-heading font-bold text-ink">{rule ? "Modifier la règle" : "Créer une règle"}</h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <Label htmlFor="minItems">Nombre d&apos;articles minimum</Label>
            <Input
              id="minItems"
              type="number"
              min={2}
              max={50}
              value={minItems}
              onChange={(e) => setMinItems(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="discountPercent">Remise (%)</Label>
            <Input
              id="discountPercent"
              type="number"
              min={1}
              max={90}
              value={discountPercent}
              onChange={(e) => setDiscountPercent(e.target.value)}
              required
            />
          </div>
          <FieldError message={error ?? undefined} />
          <Button type="submit" className="w-full" loading={submitting}>
            {rule ? "Mettre à jour" : "Créer la règle"}
          </Button>
        </form>
      </Card>
    </main>
  );
}
