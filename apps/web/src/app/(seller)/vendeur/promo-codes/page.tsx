"use client";

import { FormEvent, useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { IconActionButton } from "@/components/ui/icon-action-button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { Tag, Power, Trash2 } from "lucide-react";
import { apiProxy, ApiError } from "@/lib/api";

interface PromoCode {
  id: string;
  code: string;
  discountPercent: number;
  isActive: boolean;
  maxUses: number | null;
  expiresAt: string | null;
  _count: { redemptions: number };
  totalDiscountGiven: number;
}

export default function VendorPromoCodesPage() {
  const [codes, setCodes] = useState<PromoCode[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [discountPercent, setDiscountPercent] = useState("");
  const [maxUses, setMaxUses] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function load() {
    apiProxy("/promo-codes/mine")
      .then(setCodes)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
  }

  useEffect(load, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiProxy("/promo-codes/mine", {
        method: "POST",
        body: JSON.stringify({
          code,
          discountPercent: Number(discountPercent),
          maxUses: maxUses ? Number(maxUses) : undefined,
          expiresAt: expiresAt ? new Date(expiresAt).toISOString() : undefined,
        }),
      });
      setCode("");
      setDiscountPercent("");
      setMaxUses("");
      setExpiresAt("");
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleActive(promoCode: PromoCode) {
    try {
      await apiProxy(`/promo-codes/mine/${promoCode.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !promoCode.isActive }),
      });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    }
  }

  async function remove(promoCode: PromoCode) {
    try {
      await apiProxy(`/promo-codes/mine/${promoCode.id}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-6 lg:px-8 lg:py-10">
      <PageHeader title="Mes codes promo" backHref="/vendeur" />
      <p className="mb-6 text-sm text-muted lg:max-w-2xl">
        Vos codes ne s&apos;appliquent qu&apos;à vos propres articles. La commission KatiKati est
        calculée sur le prix après remise.
      </p>

      <Card className="mb-6 lg:max-w-2xl">
        <h2 className="mb-3 font-heading font-bold text-ink">Créer un code</h2>
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <Label htmlFor="code">Code</Label>
            <Input
              id="code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="ETE2026"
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
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="maxUses">Utilisations max (optionnel)</Label>
              <Input
                id="maxUses"
                type="number"
                min={1}
                value={maxUses}
                onChange={(e) => setMaxUses(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="expiresAt">Expiration (optionnel)</Label>
              <Input id="expiresAt" type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
            </div>
          </div>
          <FieldError message={error ?? undefined} />
          <Button type="submit" className="w-full" loading={submitting}>
            Créer le code
          </Button>
        </form>
      </Card>

      {codes === null ? (
        <p className="text-sm text-muted">Chargement...</p>
      ) : codes.length === 0 ? (
        <EmptyState icon={Tag} title="Aucun code promo" description="Créez votre premier code pour booster vos ventes." />
      ) : (
        <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
          {codes.map((c) => (
            <Card key={c.id}>
              <div className="flex items-center justify-between">
                <span className="font-mono text-lg font-bold text-ink">{c.code}</span>
                <Badge variant={c.isActive ? "success" : "neutral"}>{c.isActive ? "actif" : "inactif"}</Badge>
              </div>
              <p className="mt-1 text-sm text-muted">
                -{c.discountPercent}% · {c._count.redemptions} utilisation(s)
                {c.maxUses ? ` / ${c.maxUses}` : ""} · {c.totalDiscountGiven.toLocaleString("fr-FR")} FCFA remisés
              </p>
              {c.expiresAt && (
                <p className="text-xs text-muted">
                  Expire le {new Date(c.expiresAt).toLocaleDateString("fr-FR")}
                </p>
              )}
              <div className="mt-3 flex gap-1.5">
                <IconActionButton
                  icon={Power}
                  label={c.isActive ? "Désactiver" : "Activer"}
                  tone={c.isActive ? "warning" : "success"}
                  showLabel
                  onClick={() => toggleActive(c)}
                />
                <IconActionButton icon={Trash2} label="Supprimer" tone="danger" showLabel onClick={() => remove(c)} />
              </div>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
