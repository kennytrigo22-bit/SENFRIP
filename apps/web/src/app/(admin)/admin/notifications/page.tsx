"use client";

import { FormEvent, useState } from "react";
import { Send, Users, Store, UserCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/page-header";
import { apiProxy, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

const TARGETS = [
  { value: "ALL", label: "Tous les utilisateurs", icon: UserCheck },
  { value: "BUYERS", label: "Acheteurs uniquement", icon: Users },
  { value: "VENDORS", label: "Vendeurs uniquement", icon: Store },
] as const;

export default function AdminNotificationsPage() {
  const [target, setTarget] = useState<(typeof TARGETS)[number]["value"]>("ALL");
  const [subject, setSubject] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSending(true);
    try {
      const result = await apiProxy("/admin/notifications/broadcast", {
        method: "POST",
        body: JSON.stringify({ target, subject, text }),
      });
      setMessage(`Notification envoyée à ${result.sent} utilisateur(s).`);
      setSubject("");
      setText("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-2xl">
      <PageHeader title="Notifications" backHref="/admin" />
      <p className="mb-6 text-sm text-muted">
        Envoyez un message (SMS/email/notification) à un segment d&apos;utilisateurs — utile pour prévenir d&apos;un
        retard, relancer les vendeurs, ou communiquer une information générale.
      </p>

      <Card>
        <form onSubmit={handleSend} className="space-y-4">
          <div>
            <Label>Destinataires</Label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {TARGETS.map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setTarget(value)}
                  className={cn(
                    "flex flex-col items-center gap-1.5 rounded-2xl border px-3 py-3 text-center transition-colors",
                    target === value
                      ? "border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-900/20 dark:text-brand-300"
                      : "border-border text-muted hover:border-brand-200",
                  )}
                >
                  <Icon size={18} strokeWidth={2} />
                  <span className="text-xs font-semibold">{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <Label htmlFor="subject">Sujet</Label>
              <button
                type="button"
                onClick={() => setSubject((s) => `${s}{prenom}`)}
                className="text-xs font-semibold text-brand-600 hover:underline"
              >
                + Insérer {"{prenom}"}
              </button>
            </div>
            <Input id="subject" value={subject} onChange={(e) => setSubject(e.target.value)} required maxLength={150} />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <Label htmlFor="text">Message</Label>
              <button
                type="button"
                onClick={() => setText((t) => `${t}{prenom}`)}
                className="text-xs font-semibold text-brand-600 hover:underline"
              >
                + Insérer {"{prenom}"}
              </button>
            </div>
            <textarea
              id="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              required
              rows={5}
              maxLength={1000}
              className="w-full rounded-2xl border border-border bg-surface px-4 py-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
            <p className="mt-1 text-xs text-muted">
              Utilisez {"{prenom}"} où vous voulez dans le sujet ou le message : chaque destinataire recevra sa
              version personnalisée. Sans ce jeton, le prénom est ajouté automatiquement en début de message.
            </p>
          </div>

          {message && <Alert variant="success">{message}</Alert>}
          <FieldError message={error ?? undefined} />

          <Button type="submit" className="w-full gap-2" size="lg" loading={sending}>
            {!sending && <Send size={16} strokeWidth={2.25} />}
            Envoyer la notification
          </Button>
        </form>
      </Card>
    </main>
  );
}
