"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/page-header";
import { apiProxy, ApiError } from "@/lib/api";

interface ReportItem {
  id: string;
  reason: string;
  description: string | null;
  createdAt: string;
  reporter: { firstName: string | null; lastName: string | null; phone: string | null };
  article: { id: string; title: string } | null;
  vendor: { id: string; firstName: string | null; lastName: string | null } | null;
}

export default function AdminReportsPage() {
  const [reports, setReports] = useState<ReportItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  function load() {
    apiProxy("/admin/reports")
      .then(setReports)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
  }

  useEffect(load, []);

  async function resolve(id: string, status: "REVIEWED" | "DISMISSED" | "ACTION_TAKEN") {
    setBusyId(id);
    setError(null);
    try {
      await apiProxy(`/admin/reports/${id}/resolve`, { method: "POST", body: JSON.stringify({ status }) });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl">
      <PageHeader title="Signalements" backHref="/admin" />

      {error && <Alert variant="danger" className="mb-4">{error}</Alert>}

      {reports === null ? (
        <p className="text-sm text-muted">Chargement...</p>
      ) : reports.length === 0 ? (
        <Card>
          <p className="text-sm text-muted">Aucun signalement en attente.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {reports.map((report) => (
            <Card key={report.id}>
              <p className="text-xs text-muted">
                Signalé le {new Date(report.createdAt).toLocaleString("fr-FR")} par{" "}
                {report.reporter.firstName} {report.reporter.lastName?.charAt(0)}.
              </p>
              <p className="mt-1 font-medium">{report.reason}</p>
              {report.description && <p className="mt-1 text-sm text-ink">{report.description}</p>}
              {report.article && (
                <p className="mt-1 text-sm text-muted">Article : {report.article.title}</p>
              )}
              {report.vendor && (
                <p className="mt-1 text-sm text-muted">
                  Vendeur : {report.vendor.firstName} {report.vendor.lastName}
                </p>
              )}
              <div className="mt-3 flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busyId === report.id}
                  onClick={() => resolve(report.id, "DISMISSED")}
                >
                  Rejeter
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={busyId === report.id}
                  onClick={() => resolve(report.id, "ACTION_TAKEN")}
                >
                  Action prise
                </Button>
                <Button
                  size="sm"
                  disabled={busyId === report.id}
                  onClick={() => resolve(report.id, "REVIEWED")}
                >
                  Marquer examiné
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
