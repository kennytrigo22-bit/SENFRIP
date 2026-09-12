"use client";

import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, FieldError } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/page-header";
import { apiProxy, ApiError } from "@/lib/api";

interface SystemParameter {
  id: string;
  key: string;
  value: string;
  type: "INTEGER" | "DECIMAL" | "BOOLEAN" | "STRING" | "JSON";
  description: string;
  updatedAt: string;
}

function ParameterRow({ parameter, onSaved }: { parameter: SystemParameter; onSaved: () => void }) {
  const [value, setValue] = useState(parameter.value);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const dirty = value !== parameter.value;

  async function save() {
    setError(null);
    setSaving(true);
    setSaved(false);
    try {
      await apiProxy(`/admin/system-parameters/${parameter.key}`, {
        method: "PATCH",
        body: JSON.stringify({ value }),
      });
      setSaved(true);
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <span className="inline-block rounded-full bg-surface-soft px-2.5 py-1 font-mono text-[11px] font-semibold text-muted">
        {parameter.key}
      </span>
      <p className="mb-3 mt-2 text-sm text-ink">{parameter.description}</p>
      <div className="flex items-center gap-2">
        {parameter.type === "BOOLEAN" ? (
          <select
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
          >
            <option value="true">true</option>
            <option value="false">false</option>
          </select>
        ) : (
          <Input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            type={parameter.type === "INTEGER" || parameter.type === "DECIMAL" ? "number" : "text"}
          />
        )}
        <Button size="sm" className="flex-shrink-0 gap-1.5" onClick={save} disabled={!dirty} loading={saving}>
          {!saving && <Save size={14} strokeWidth={2.25} />}
          Enregistrer
        </Button>
      </div>
      {saved && !dirty && <p className="mt-1 text-xs text-success">Enregistré.</p>}
      <FieldError message={error ?? undefined} />
    </Card>
  );
}

export default function AdminParametersPage() {
  const [parameters, setParameters] = useState<SystemParameter[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  function load() {
    apiProxy("/admin/system-parameters")
      .then(setParameters)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
  }

  useEffect(load, []);

  return (
    <main className="mx-auto w-full max-w-6xl">
      <PageHeader title="Paramètres système" backHref="/admin" />
      <p className="mb-6 text-sm text-muted">
        Ces valeurs pilotent les règles métier (commissions, délais, seuils de sanction) sans redéploiement.
      </p>

      {error && (
        <Alert variant="danger" className="mb-4">
          {error}
        </Alert>
      )}

      {parameters === null ? (
        <p className="text-sm text-muted">Chargement...</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {parameters.map((p) => (
            <ParameterRow key={p.id} parameter={p} onSaved={load} />
          ))}
        </div>
      )}
    </main>
  );
}
