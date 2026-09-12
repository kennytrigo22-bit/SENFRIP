"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, UserPlus, Megaphone, Search, ShieldCheck, Store } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/page-header";
import { apiProxy, ApiError } from "@/lib/api";
import { LinkPendingOverlay } from "@/components/ui/link-pending-overlay";

interface UserRow {
  id: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  email: string | null;
  isAdmin: boolean;
  accountStatus: "ACTIVE" | "SUSPENDED" | "BANNED";
  vendorProfile: { ratingAverage: number; ratingCount: number } | null;
}

const STATUS_BADGE: Record<UserRow["accountStatus"], { label: string; variant: BadgeProps["variant"] }> = {
  ACTIVE: { label: "Actif", variant: "success" },
  SUSPENDED: { label: "Suspendu", variant: "warning" },
  BANNED: { label: "Banni", variant: "danger" },
};

const selectClass =
  "h-11 rounded-xl border border-border bg-surface px-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100";

export default function AdminUsersPage() {
  const [items, setItems] = useState<UserRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [role, setRole] = useState("ALL");
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [activePanel, setActivePanel] = useState<"create" | "broadcast" | null>(null);
  const [newFirstName, setNewFirstName] = useState("");
  const [newLastName, setNewLastName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"" | "GESTIONNAIRE" | "SUPER_ADMIN">("");
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [broadcastTarget, setBroadcastTarget] = useState("ALL");
  const [broadcastSubject, setBroadcastSubject] = useState("");
  const [broadcastText, setBroadcastText] = useState("");
  const [broadcastSending, setBroadcastSending] = useState(false);
  const [broadcastMessage, setBroadcastMessage] = useState<string | null>(null);

  function load() {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (role !== "ALL") params.set("role", role);
    if (status) params.set("status", status);
    params.set("page", String(page));
    apiProxy(`/admin/users?${params.toString()}`)
      .then((data) => {
        setItems(data.items);
        setTotal(data.total);
        setTotalPages(data.totalPages);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
  }

  useEffect(load, [page, role, status]);

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    load();
  }

  async function handleBroadcast(e: FormEvent) {
    e.preventDefault();
    setBroadcastMessage(null);
    setBroadcastSending(true);
    try {
      const result = await apiProxy("/admin/notifications/broadcast", {
        method: "POST",
        body: JSON.stringify({ target: broadcastTarget, subject: broadcastSubject, text: broadcastText }),
      });
      setBroadcastMessage(`Notification envoyée à ${result.sent} utilisateur(s).`);
      setBroadcastSubject("");
      setBroadcastText("");
    } catch (err) {
      setBroadcastMessage(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBroadcastSending(false);
    }
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      await apiProxy("/admin/users", {
        method: "POST",
        body: JSON.stringify({
          firstName: newFirstName,
          lastName: newLastName,
          phone: newPhone || undefined,
          email: newEmail || undefined,
          password: newPassword,
          isAdmin: newRole !== "",
          adminRole: newRole || undefined,
        }),
      });
      setNewFirstName("");
      setNewLastName("");
      setNewPhone("");
      setNewEmail("");
      setNewPassword("");
      setNewRole("");
      setActivePanel(null);
      load();
    } catch (err) {
      setCreateError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl">
      <PageHeader
        title="Utilisateurs"
        backHref="/admin"
        action={
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={activePanel === "broadcast" ? "primary" : "outline"}
              onClick={() => setActivePanel((v) => (v === "broadcast" ? null : "broadcast"))}
              className="flex items-center gap-1.5"
            >
              <Megaphone size={16} strokeWidth={2.25} />
              Notifier
            </Button>
            <Button
              size="sm"
              variant={activePanel === "create" ? "primary" : "outline"}
              onClick={() => setActivePanel((v) => (v === "create" ? null : "create"))}
              className="flex items-center gap-1.5"
            >
              <UserPlus size={16} strokeWidth={2.25} />
              Créer un compte
            </Button>
          </div>
        }
      />

      {activePanel === "create" && (
        <Card className="mb-6 lg:max-w-2xl">
          <h2 className="mb-3 font-heading font-bold text-ink">Créer un compte</h2>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="newFirstName">Prénom</Label>
                <Input id="newFirstName" value={newFirstName} onChange={(e) => setNewFirstName(e.target.value)} required />
              </div>
              <div>
                <Label htmlFor="newLastName">Nom</Label>
                <Input id="newLastName" value={newLastName} onChange={(e) => setNewLastName(e.target.value)} required />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="newPhone">Téléphone</Label>
                <Input
                  id="newPhone"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="+221771234567"
                />
              </div>
              <div>
                <Label htmlFor="newEmail">Email</Label>
                <Input id="newEmail" type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
              </div>
            </div>
            <div>
              <Label htmlFor="newPassword">Mot de passe temporaire</Label>
              <Input
                id="newPassword"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={8}
              />
            </div>
            <div>
              <Label htmlFor="newRole">Niveau d&apos;accès</Label>
              <select
                id="newRole"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as typeof newRole)}
                className={`w-full ${selectClass}`}
              >
                <option value="">Utilisateur normal (acheteur/vendeur)</option>
                <option value="GESTIONNAIRE">Gestionnaire — gère le processus de commande</option>
                <option value="SUPER_ADMIN">Super admin — accès complet</option>
              </select>
            </div>
            <FieldError message={createError ?? undefined} />
            <Button type="submit" loading={creating}>
              Créer le compte
            </Button>
          </form>
        </Card>
      )}

      {activePanel === "broadcast" && (
        <Card className="mb-6 lg:max-w-2xl">
          <h2 className="mb-3 font-heading font-bold text-ink">Notification groupée</h2>
          <form onSubmit={handleBroadcast} className="space-y-3">
            <div>
              <Label htmlFor="target">Destinataires</Label>
              <select
                id="target"
                value={broadcastTarget}
                onChange={(e) => setBroadcastTarget(e.target.value)}
                className={`w-full ${selectClass}`}
              >
                <option value="ALL">Tous les utilisateurs</option>
                <option value="BUYERS">Acheteurs uniquement</option>
                <option value="VENDORS">Vendeurs uniquement</option>
              </select>
            </div>
            <div>
              <Label htmlFor="subject">Sujet</Label>
              <Input id="subject" value={broadcastSubject} onChange={(e) => setBroadcastSubject(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="text">Message</Label>
              <textarea
                id="text"
                value={broadcastText}
                onChange={(e) => setBroadcastText(e.target.value)}
                required
                rows={3}
                className="w-full rounded-2xl border border-border bg-surface px-4 py-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
              />
            </div>
            {broadcastMessage && <Alert variant="success">{broadcastMessage}</Alert>}
            <Button type="submit" loading={broadcastSending}>
              Envoyer
            </Button>
          </form>
        </Card>
      )}

      <Card className="mb-4">
        <form onSubmit={handleSearch} className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search size={16} strokeWidth={2} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Nom, téléphone, email..."
              className="h-11 w-full rounded-xl border border-border bg-surface pl-9 pr-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
          </div>
          <select
            value={role}
            onChange={(e) => {
              setPage(1);
              setRole(e.target.value);
            }}
            className={selectClass}
          >
            <option value="ALL">Tous rôles</option>
            <option value="VENDOR">Vendeurs</option>
            <option value="ADMIN">Admins</option>
          </select>
          <select
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value);
            }}
            className={selectClass}
          >
            <option value="">Tous statuts</option>
            <option value="ACTIVE">Actif</option>
            <option value="SUSPENDED">Suspendu</option>
            <option value="BANNED">Banni</option>
          </select>
          <Button type="submit" size="sm">
            Rechercher
          </Button>
        </form>
      </Card>

      <FieldError message={error ?? undefined} />

      {items === null ? (
        <p className="text-sm text-muted">Chargement...</p>
      ) : (
        <>
          <p className="mb-2 px-1 text-xs font-semibold text-muted">{total} utilisateur(s)</p>
          <div className="overflow-hidden rounded-card border border-border bg-surface shadow-soft">
            {items.length === 0 && (
              <p className="px-4 py-6 text-center text-sm text-muted">Aucun utilisateur ne correspond à cette recherche.</p>
            )}
            {items.map((u, index) => {
              const initials = `${u.firstName?.[0] ?? ""}${u.lastName?.[0] ?? ""}`.toUpperCase();
              const st = STATUS_BADGE[u.accountStatus];
              return (
                <Link
                  key={u.id}
                  href={`/admin/utilisateurs/${u.id}`}
                  className={`relative flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-surface-soft ${index > 0 ? "border-t border-border" : ""}`}
                >
                  <LinkPendingOverlay />
                  <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-brand-100 font-heading text-sm font-extrabold text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                    {initials || "?"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-heading text-sm font-bold text-ink">
                      {u.firstName} {u.lastName}
                    </p>
                    <p className="truncate text-xs text-muted">{u.phone ?? u.email ?? "—"}</p>
                  </div>
                  <div className="hidden flex-shrink-0 items-center gap-1.5 sm:flex">
                    {u.isAdmin && (
                      <Badge variant="brand" className="flex items-center gap-1">
                        <ShieldCheck size={11} strokeWidth={2.5} />
                        Admin
                      </Badge>
                    )}
                    {u.vendorProfile && (
                      <Badge variant="neutral" className="flex items-center gap-1">
                        <Store size={11} strokeWidth={2.5} />
                        Vendeur
                      </Badge>
                    )}
                    <Badge variant={st.variant}>{st.label}</Badge>
                  </div>
                  <ChevronRight size={18} className="flex-shrink-0 text-muted" />
                </Link>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-center gap-3 text-sm">
              {page > 1 && (
                <Button size="sm" variant="outline" onClick={() => setPage((p) => p - 1)}>
                  ← Précédent
                </Button>
              )}
              <span className="text-muted">
                {page} / {totalPages}
              </span>
              {page < totalPages && (
                <Button size="sm" variant="outline" onClick={() => setPage((p) => p + 1)}>
                  Suivant →
                </Button>
              )}
            </div>
          )}
        </>
      )}
    </main>
  );
}
