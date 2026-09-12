"use client";

import { FormEvent, useEffect, useState } from "react";
import { Power, Trash2, Tag } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { IconActionButton } from "@/components/ui/icon-action-button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { apiProxy, ApiError } from "@/lib/api";

interface PromoCode {
  id: string;
  code: string;
  discountPercent: number;
  isActive: boolean;
  maxUses: number | null;
  expiresAt: string | null;
  createdBy: { firstName: string | null; lastName: string | null } | null;
  _count: { redemptions: number };
  totalDiscountGiven: number;
}

export default function AdminPromoCodesPage() {
  const [codes, setCodes] = useState<PromoCode[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [discountPercent, setDiscountPercent] = useState("");
  const [maxUses, setMaxUses] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function load() {
    apiProxy("/admin/promo-codes")
      .then(setCodes)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
  }

  useEffect(load, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiProxy("/admin/promo-codes", {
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
      await apiProxy(`/admin/promo-codes/${promoCode.id}`, {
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
      await apiProxy(`/admin/promo-codes/${promoCode.id}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl">
      <PageHeader title="Codes promo — site entier" backHref="/admin" />
      <p className="mb-6 text-sm text-muted">
        Ces codes s&apos;appliquent à tous les articles du site, peu importe le vendeur.
      </p>

      <div className="lg:grid lg:grid-cols-[360px_1fr] lg:items-start lg:gap-6">
        <Card className="mb-6 lg:sticky lg:top-24 lg:mb-0">
          <h2 className="mb-3 font-heading font-bold text-ink">Créer un code</h2>
          <form onSubmit={handleCreate} className="space-y-3">
            <div>
              <Label htmlFor="code">Code</Label>
              <Input id="code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} required />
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
            <div>
              <Label htmlFor="maxUses">Utilisations max (optionnel)</Label>
              <Input id="maxUses" type="number" min={1} value={maxUses} onChange={(e) => setMaxUses(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="expiresAt">Expiration (optionnel)</Label>
              <Input id="expiresAt" type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
            </div>
            <FieldError message={error ?? undefined} />
            <Button type="submit" className="w-full" loading={submitting}>
              Créer
            </Button>
          </form>
        </Card>

        {codes === null ? (
          <p className="text-sm text-muted">Chargement...</p>
        ) : codes.length === 0 ? (
          <EmptyState icon={Tag} title="Aucun code promo site-wide" />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {codes.map((c) => (
              <Card key={c.id}>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-lg font-bold text-ink">{c.code}</span>
                  <Badge variant={c.isActive ? "success" : "neutral"}>{c.isActive ? "actif" : "inactif"}</Badge>
                </div>
                <p className="mt-1 text-sm font-semibold text-brand-600">-{c.discountPercent}%</p>
                <p className="mt-1 text-xs text-muted">
                  Créé par {c.createdBy?.firstName} {c.createdBy?.lastName} · {c._count.redemptions} utilisation(s)
                  {c.maxUses ? ` / ${c.maxUses}` : ""}
                </p>
                <p className="text-xs text-muted">{c.totalDiscountGiven.toLocaleString("fr-FR")} FCFA remisés</p>
                {c.expiresAt && (
                  <p className="text-xs text-muted">Expire le {new Date(c.expiresAt).toLocaleDateString("fr-FR")}</p>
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
      </div>
    </main>
  );
}
