"use client";

import { FormEvent, useEffect, useState } from "react";
import { Send } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/page-header";
import { apiProxy, ApiError } from "@/lib/api";

type CguCgvType = "CGU" | "CGV_VENDEUR" | "CGV_ACHETEUR" | "POLITIQUE_CONFIDENTIALITE";

const TYPE_LABELS: Record<CguCgvType, string> = {
  CGU: "CGU",
  CGV_VENDEUR: "CGV Vendeur",
  CGV_ACHETEUR: "CGV Acheteur",
  POLITIQUE_CONFIDENTIALITE: "Confidentialité",
};

const selectClass =
  "h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100";

interface AgreementVersion {
  id: string;
  type: CguCgvType;
  version: string;
  content: string;
  isActive: boolean;
  publishedAt: string | null;
  createdAt: string;
}

export default function AdminCguCgvPage() {
  const [versions, setVersions] = useState<AgreementVersion[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [type, setType] = useState<CguCgvType>("CGU");
  const [version, setVersion] = useState("");
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function load() {
    apiProxy("/agreements/admin/all")
      .then(setVersions)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
  }

  useEffect(load, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiProxy("/agreements/admin", {
        method: "POST",
        body: JSON.stringify({ type, version, content }),
      });
      setVersion("");
      setContent("");
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setSubmitting(false);
    }
  }

  async function publish(id: string) {
    setBusyId(id);
    setError(null);
    try {
      await apiProxy(`/agreements/admin/${id}/publish`, { method: "POST" });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl">
      <PageHeader title="CGU / CGV" backHref="/admin" />
      <p className="mb-6 text-sm text-muted">
        Publier une nouvelle version force les utilisateurs à la réaccepter ; les anciennes versions restent
        conservées pour la traçabilité.
      </p>

      {error && (
        <Alert variant="danger" className="mb-4">
          {error}
        </Alert>
      )}

      <div className="lg:grid lg:grid-cols-[380px_1fr] lg:items-start lg:gap-6">
        <Card className="mb-6 lg:sticky lg:top-24 lg:mb-0">
          <h2 className="mb-3 font-heading font-bold text-ink">Nouvelle version</h2>
          <form onSubmit={handleCreate} className="space-y-3">
            <div>
              <Label htmlFor="type">Type</Label>
              <select id="type" value={type} onChange={(e) => setType(e.target.value as CguCgvType)} className={selectClass}>
                {Object.entries(TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="version">Version (ex. 2026-08-12)</Label>
              <Input id="version" value={version} onChange={(e) => setVersion(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="content">Contenu</Label>
              <textarea
                id="content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={8}
                className="w-full rounded-2xl border border-border bg-surface px-4 py-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
                required
              />
            </div>
            <Button type="submit" className="w-full" loading={submitting}>
              Créer la version (brouillon)
            </Button>
          </form>
        </Card>

        {versions === null ? (
          <p className="text-sm text-muted">Chargement...</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {versions.map((v) => (
              <Card key={v.id}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-ink">{TYPE_LABELS[v.type]}</span>{" "}
                    <span className="text-sm text-muted">v{v.version}</span>
                  </div>
                  {v.isActive && <Badge variant="success">active</Badge>}
                </div>
                <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-xs text-muted">{v.content}</p>
                {!v.isActive && (
                  <Button size="sm" className="mt-3 gap-1.5" loading={busyId === v.id} onClick={() => publish(v.id)}>
                    {busyId !== v.id && <Send size={14} strokeWidth={2.25} />}
                    Publier
                  </Button>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
