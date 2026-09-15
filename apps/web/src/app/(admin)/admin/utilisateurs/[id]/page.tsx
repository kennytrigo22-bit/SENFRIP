"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { RotateCcw, PauseCircle, Ban, Trash2, X, ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { IconActionButton } from "@/components/ui/icon-action-button";
import { Input, Label, FieldError } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { PageHeader } from "@/components/page-header";
import { apiProxy, ApiError } from "@/lib/api";
import { getOrderStatusLabel, getSubOrderStatusLabel } from "@/lib/order-status";

interface UserDetail {
  id: string;
  firstName: string | null;
  lastName: string | null;
  city: string | null;
  phone: string | null;
  email: string | null;
  phoneVerifiedAt: string | null;
  emailVerifiedAt: string | null;
  isAdmin: boolean;
  adminRole: "GESTIONNAIRE" | "SUPER_ADMIN" | null;
  accountStatus: "ACTIVE" | "SUSPENDED" | "BANNED";
  createdAt: string;
  vendorProfile: {
    id: string;
    ratingAverage: number;
    ratingCount: number;
    suspendedUntil: string | null;
    bannedAt: string | null;
    sanctions: { id: string; action: string; incidentNumber: number; createdAt: string }[];
    incidents: { id: string; type: string; createdAt: string }[];
  } | null;
  articlesCount: number;
  articlesSold: number;
  ordersAsBuyer: { id: string; status: string; receptionMode: string; totalAmount: number; createdAt: string }[];
  subOrdersAsSeller: {
    id: string;
    status: string;
    createdAt: string;
    order: { receptionMode: string };
    items: { price: number; sellerNetAmount: number; article: { title: string } }[];
  }[];
  reviewsReceived: {
    id: string;
    rating: number;
    comment: string | null;
    createdAt: string;
    buyer: { firstName: string | null; lastName: string | null };
  }[];
}

export default function AdminUserDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [user, setUser] = useState<UserDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [city, setCity] = useState("");
  const [statusReason, setStatusReason] = useState("");

  const [messageSubject, setMessageSubject] = useState("");
  const [messageText, setMessageText] = useState("");
  const [messageStatus, setMessageStatus] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  function load() {
    apiProxy(`/admin/users/${params.id}`)
      .then((data: UserDetail) => {
        setUser(data);
        setFirstName(data.firstName ?? "");
        setLastName(data.lastName ?? "");
        setCity(data.city ?? "");
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
  }

  useEffect(load, [params.id]);

  async function saveInfo(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await apiProxy(`/admin/users/${params.id}`, {
        method: "PATCH",
        body: JSON.stringify({ firstName, lastName, city }),
      });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(status: string) {
    setBusy(true);
    try {
      await apiProxy(`/admin/users/${params.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status, reason: statusReason || undefined }),
      });
      setStatusReason("");
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusy(false);
    }
  }

  async function changeRole(adminRole: "GESTIONNAIRE" | "SUPER_ADMIN" | "") {
    setBusy(true);
    setError(null);
    try {
      await apiProxy(`/admin/users/${params.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isAdmin: adminRole !== "", adminRole: adminRole || null }),
      });
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusy(false);
    }
  }

  async function liftSuspension() {
    if (!user?.vendorProfile) return;
    setBusy(true);
    try {
      await apiProxy(`/admin/vendor-sanctions/${user.vendorProfile.id}/lift-suspension`, {
        method: "POST",
        body: JSON.stringify({ note: statusReason || "Levée anticipée après revue admin." }),
      });
      setStatusReason("");
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusy(false);
    }
  }

  async function sendMessage(e: FormEvent) {
    e.preventDefault();
    setMessageStatus(null);
    setBusy(true);
    try {
      await apiProxy("/admin/notifications/broadcast", {
        method: "POST",
        body: JSON.stringify({ target: "USER", userId: params.id, subject: messageSubject, text: messageText }),
      });
      setMessageStatus("Message envoyé.");
      setMessageSubject("");
      setMessageText("");
    } catch (err) {
      setMessageStatus(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setBusy(false);
    }
  }

  async function removeReview(id: string) {
    await apiProxy(`/reviews/admin/${id}`, { method: "DELETE" });
    load();
  }

  async function deleteAccount() {
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    try {
      await apiProxy(`/admin/users/${params.id}`, { method: "DELETE" });
      router.push("/admin/utilisateurs");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
      setConfirmingDelete(false);
    }
  }

  if (!user) {
    return (
      <main className="mx-auto w-full max-w-2xl">
        <FieldError message={error ?? undefined} />
        {!error && <p className="text-sm text-muted">Chargement...</p>}
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-6xl">
      <PageHeader
        title={`${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || "Utilisateur"}
        backHref="/admin/utilisateurs"
        action={
          <Badge variant={user.accountStatus === "ACTIVE" ? "success" : user.accountStatus === "SUSPENDED" ? "warning" : "danger"}>
            {user.accountStatus}
          </Badge>
        }
      />

      <FieldError message={error ?? undefined} />

      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-5">
      <Card className="mb-4 space-y-1 text-sm">
        <p className="text-ink">
          Téléphone : {user.phone ?? "—"}{" "}
          {user.phone && <Badge variant={user.phoneVerifiedAt ? "success" : "warning"}>{user.phoneVerifiedAt ? "vérifié" : "non vérifié"}</Badge>}
        </p>
        <p className="text-ink">
          Email : {user.email ?? "—"}{" "}
          {user.email && <Badge variant={user.emailVerifiedAt ? "success" : "warning"}>{user.emailVerifiedAt ? "vérifié" : "non vérifié"}</Badge>}
        </p>
        <p className="text-muted">Inscrit le {new Date(user.createdAt).toLocaleDateString("fr-FR")}</p>
        {user.isAdmin && (
          <Badge variant="brand">
            {user.adminRole === "GESTIONNAIRE" ? "Gestionnaire" : "Super admin"}
          </Badge>
        )}
      </Card>

      <Card className="mb-4">
        <h2 className="mb-3 font-heading font-bold text-ink">Niveau d&apos;accès back-office</h2>
        <select
          value={user.adminRole ?? (user.isAdmin ? "SUPER_ADMIN" : "")}
          onChange={(e) => changeRole(e.target.value as "GESTIONNAIRE" | "SUPER_ADMIN" | "")}
          disabled={busy}
          className="h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
        >
          <option value="">Utilisateur normal (aucun accès back-office)</option>
          <option value="GESTIONNAIRE">Gestionnaire — gère le processus de commande</option>
          <option value="SUPER_ADMIN">Super admin — accès complet</option>
        </select>
      </Card>

      <Card className="mb-4">
        <h2 className="mb-3 font-heading font-bold text-ink">Actions sur le compte</h2>
        <div className="mb-3">
          <Label htmlFor="statusReason">Motif (optionnel, pour suspension/bannissement)</Label>
          <Input
            id="statusReason"
            value={statusReason}
            onChange={(e) => setStatusReason(e.target.value)}
            placeholder="Ex. non-respect des CGU"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {user.accountStatus !== "ACTIVE" && (
            <IconActionButton
              icon={RotateCcw}
              label="Réactiver"
              tone="success"
              showLabel
              onClick={() => changeStatus("ACTIVE")}
              loading={busy}
            />
          )}
          {user.accountStatus !== "SUSPENDED" && (
            <IconActionButton
              icon={PauseCircle}
              label="Suspendre"
              tone="warning"
              showLabel
              onClick={() => changeStatus("SUSPENDED")}
              loading={busy}
            />
          )}
          {user.accountStatus !== "BANNED" && (
            <IconActionButton
              icon={Ban}
              label="Bannir"
              tone="danger"
              showLabel
              onClick={() => changeStatus("BANNED")}
              loading={busy}
            />
          )}
          <IconActionButton
            icon={Trash2}
            label={confirmingDelete ? "Confirmer la suppression ?" : "Supprimer le compte"}
            tone="danger"
            showLabel
            onClick={deleteAccount}
            loading={busy}
          />
          {confirmingDelete && (
            <IconActionButton
              icon={X}
              label="Annuler"
              tone="neutral"
              showLabel
              onClick={() => setConfirmingDelete(false)}
            />
          )}
        </div>

        {user.vendorProfile?.suspendedUntil && new Date(user.vendorProfile.suspendedUntil) > new Date() && (
          <div className="mt-4 rounded-2xl bg-warning-50 p-3 dark:bg-warning-700/20">
            <p className="text-sm text-warning-700 dark:text-warning-300">
              Profil vendeur suspendu jusqu&apos;au{" "}
              {new Date(user.vendorProfile.suspendedUntil).toLocaleDateString("fr-FR")} (sanction §7.7, distincte
              du statut de compte ci-dessus).
            </p>
            <IconActionButton
              icon={ShieldCheck}
              label="Lever la suspension vendeur"
              tone="brand"
              showLabel
              className="mt-2"
              onClick={liftSuspension}
              loading={busy}
            />
          </div>
        )}
      </Card>
      </div>

      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-5">
      <Card className="mb-4">
        <h2 className="mb-3 font-heading font-bold text-ink">Modifier les informations</h2>
        <form onSubmit={saveInfo} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="firstName">Prénom</Label>
              <Input id="firstName" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="lastName">Nom</Label>
              <Input id="lastName" value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </div>
          </div>
          <div>
            <Label htmlFor="city">Ville</Label>
            <Input id="city" value={city} onChange={(e) => setCity(e.target.value)} />
          </div>
          <Button type="submit" size="sm" loading={busy}>
            Enregistrer
          </Button>
        </form>
      </Card>

      <Card className="mb-4">
        <h2 className="mb-3 font-heading font-bold text-ink">Envoyer un message personnel</h2>
        <form onSubmit={sendMessage} className="space-y-3">
          <div>
            <Label htmlFor="messageSubject">Sujet</Label>
            <Input id="messageSubject" value={messageSubject} onChange={(e) => setMessageSubject(e.target.value)} required />
          </div>
          <div>
            <Label htmlFor="messageText">Message</Label>
            <textarea
              id="messageText"
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              required
              rows={3}
              className="w-full rounded-2xl border border-border bg-surface px-4 py-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
          </div>
          {messageStatus && <Alert variant="success">{messageStatus}</Alert>}
          <Button type="submit" size="sm" loading={busy}>
            Envoyer
          </Button>
        </form>
      </Card>
      </div>

      {user.vendorProfile && (
        <Card className="mb-4">
          <h2 className="mb-3 font-heading font-bold text-ink">KPIs vendeur</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <p className="font-heading text-xl font-extrabold text-brand-600">{user.articlesCount}</p>
              <p className="text-xs text-muted">Articles publiés</p>
            </div>
            <div>
              <p className="font-heading text-xl font-extrabold text-brand-600">{user.articlesSold}</p>
              <p className="text-xs text-muted">Articles vendus</p>
            </div>
            <div>
              <p className="font-heading text-xl font-extrabold text-brand-600">
                ⭐ {user.vendorProfile.ratingAverage.toFixed(1)}
              </p>
              <p className="text-xs text-muted">{user.vendorProfile.ratingCount} avis</p>
            </div>
            <div>
              <p className="font-heading text-xl font-extrabold text-brand-600">
                {user.vendorProfile.sanctions.length}
              </p>
              <p className="text-xs text-muted">Sanctions</p>
            </div>
          </div>
          <Link href={`/admin/articles?sellerId=${params.id}`} className="mt-3 inline-block">
            <Button size="sm" variant="outline">
              Voir ses articles (disponibles, vendus, retirés)
            </Button>
          </Link>
          {user.vendorProfile.sanctions.length > 0 && (
            <div className="mt-3 space-y-1 text-xs text-muted">
              {user.vendorProfile.sanctions.map((s) => (
                <p key={s.id}>
                  #{s.incidentNumber} — {s.action} ({new Date(s.createdAt).toLocaleDateString("fr-FR")})
                </p>
              ))}
            </div>
          )}
        </Card>
      )}

      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-5">
      {user.ordersAsBuyer.length > 0 && (
        <Card className="mb-4">
          <h2 className="mb-3 font-heading font-bold text-ink">Historique commandes (acheteur)</h2>
          <div className="space-y-2">
            {user.ordersAsBuyer.map((o) => {
              const status = getOrderStatusLabel(o.status, o.receptionMode);
              return (
                <Link
                  key={o.id}
                  href={`/admin/commandes/${o.id}`}
                  className="flex items-center gap-3 rounded-xl border border-border px-3 py-2.5 text-sm transition-colors hover:bg-surface-soft"
                >
                  <span className="w-20 flex-shrink-0 text-xs text-muted">
                    {new Date(o.createdAt).toLocaleDateString("fr-FR")}
                  </span>
                  <Badge variant={status.variant} className="flex-shrink-0">
                    {status.label}
                  </Badge>
                  <span className="ml-auto flex-shrink-0 font-semibold text-ink">
                    {o.totalAmount.toLocaleString("fr-FR")} FCFA
                  </span>
                </Link>
              );
            })}
          </div>
        </Card>
      )}

      {user.subOrdersAsSeller.length > 0 && (
        <Card className="mb-4">
          <h2 className="mb-3 font-heading font-bold text-ink">Historique ventes (vendeur)</h2>
          <div className="space-y-2">
            {user.subOrdersAsSeller.map((so) => {
              const status = getSubOrderStatusLabel(so.status, so.order.receptionMode);
              const net = so.items.reduce((sum, i) => sum + i.sellerNetAmount, 0);
              return (
                <div key={so.id} className="rounded-xl border border-border px-3 py-2.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={status.variant} className="flex-shrink-0">
                      {status.label}
                    </Badge>
                    <span className="flex-shrink-0 font-semibold text-ink">{net.toLocaleString("fr-FR")} FCFA</span>
                  </div>
                  <p className="mt-1 truncate text-xs text-muted">
                    {so.items.map((i) => i.article.title).join(", ")}
                  </p>
                </div>
              );
            })}
          </div>
        </Card>
      )}
      </div>

      {user.reviewsReceived.length > 0 && (
        <Card>
          <h2 className="mb-3 font-heading font-bold text-ink">Avis reçus ({user.reviewsReceived.length})</h2>
          <div className="space-y-3">
            {user.reviewsReceived.map((r) => (
              <div key={r.id} className="border-b border-border pb-2 last:border-0">
                <div className="flex items-center justify-between">
                  <p className="text-sm">{"⭐".repeat(r.rating)}</p>
                  <IconActionButton icon={Trash2} label="Supprimer l'avis" tone="danger" onClick={() => removeReview(r.id)} />
                </div>
                <p className="text-xs text-muted">
                  {r.buyer.firstName} {r.buyer.lastName?.charAt(0)}. —{" "}
                  {new Date(r.createdAt).toLocaleDateString("fr-FR")}
                </p>
                {r.comment && <p className="mt-1 text-sm text-ink">{r.comment}</p>}
              </div>
            ))}
          </div>
        </Card>
      )}
    </main>
  );
}
