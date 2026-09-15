"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Bell,
  Package,
  AlertTriangle,
  Wallet,
  LifeBuoy,
  UserCheck,
  Store,
  ShieldCheck,
  Megaphone,
  type LucideIcon,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { apiProxy, ApiError } from "@/lib/api";
import { getNotificationHref } from "@/lib/notification-links";
import { useCurrentUser } from "@/hooks/use-current-user";
import { cn } from "@/lib/utils";

interface NotificationRow {
  id: string;
  channel: "SMS" | "EMAIL";
  status: "PENDING" | "SENT" | "FAILED";
  template: string;
  payload: { subject?: string; text?: string };
  readAt: string | null;
  createdAt: string;
}

const CATEGORY_STYLE: { match: (t: string) => boolean; icon: LucideIcon; tone: string }[] = [
  {
    match: (t) => t.startsWith("dispute_"),
    icon: AlertTriangle,
    tone: "bg-red-50 text-danger dark:bg-red-900/20",
  },
  {
    match: (t) => t.startsWith("settlement_"),
    icon: Wallet,
    tone: "bg-brand-50 text-success dark:bg-brand-900/30",
  },
  {
    match: (t) => t.startsWith("ticket_"),
    icon: LifeBuoy,
    tone: "bg-warning-50 text-warning-700 dark:bg-warning-700/20 dark:text-warning-300",
  },
  {
    match: (t) => t.startsWith("vendor_") || t === "sub_order_to_deposit" || t.startsWith("sub_order_"),
    icon: Store,
    tone: "bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300",
  },
  {
    match: (t) => t.startsWith("order_") || t === "article_submitted",
    icon: Package,
    tone: "bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300",
  },
  {
    match: (t) => t === "account_verified" || t === "account_status_changed",
    icon: UserCheck,
    tone: "bg-surface-soft text-ink",
  },
  {
    match: (t) => t === "admin_broadcast",
    icon: Megaphone,
    tone: "bg-surface-soft text-ink",
  },
];

function styleFor(template: string) {
  return (
    CATEGORY_STYLE.find((c) => c.match(template)) ?? {
      icon: ShieldCheck,
      tone: "bg-surface-soft text-ink",
    }
  );
}

export default function NotificationsPage() {
  const router = useRouter();
  const user = useCurrentUser();
  const [notifications, setNotifications] = useState<NotificationRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiProxy("/notifications/mine")
      .then((data: NotificationRow[]) => {
        setNotifications(data);
        // Marque tout comme lu pour réinitialiser le compteur de la cloche —
        // la liste déjà affichée garde son propre snapshot readAt pour que
        // la mise en avant "non lu" reste visible pendant cette visite.
        apiProxy("/notifications/mine/read-all", { method: "POST" }).catch(() => undefined);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) router.push("/connexion");
        else setError(err instanceof ApiError ? err.message : "Erreur de chargement.");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-6 lg:px-8 lg:py-10">
      <PageHeader title="Notifications" backHref="/dashboard" />

      {error && <p className="mb-4 text-sm text-danger">{error}</p>}

      {notifications === null ? (
        <p className="text-sm text-muted">Chargement...</p>
      ) : notifications.length === 0 ? (
        <EmptyState icon={Bell} title="Aucune notification" description="Vous serez notifié ici à chaque événement important." />
      ) : (
        <div className="overflow-hidden rounded-card border border-border bg-surface shadow-soft">
          {notifications.map((n, index) => {
            const { icon: Icon, tone } = styleFor(n.template);
            const href = getNotificationHref(n.template, !!user?.isAdmin);
            const unread = !n.readAt;

            const content = (
              <div
                className={cn(
                  "flex items-start gap-3 px-4 py-3.5 transition-colors",
                  index > 0 && "border-t border-border",
                  href && "cursor-pointer hover:bg-surface-soft",
                  unread && "bg-brand-50/50 dark:bg-brand-900/10",
                )}
              >
                <span className={cn("flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full", tone)}>
                  <Icon size={17} strokeWidth={2} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className={cn("text-sm text-ink", unread ? "font-bold" : "font-semibold")}>
                      {n.payload.subject ?? "Notification"}
                    </p>
                    {unread && <span className="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full bg-brand-600" />}
                  </div>
                  {n.payload.text && (
                    <p className={cn("mt-0.5 line-clamp-2 text-sm", unread ? "text-ink/80" : "text-muted")}>
                      {n.payload.text}
                    </p>
                  )}
                  <div className="mt-1.5 flex items-center gap-2">
                    <p className="text-xs text-muted">
                      {new Date(n.createdAt).toLocaleString("fr-FR", {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                    {n.status === "FAILED" && <Badge variant="danger">Échec d&apos;envoi</Badge>}
                  </div>
                </div>
              </div>
            );

            return href ? (
              <Link key={n.id} href={href}>
                {content}
              </Link>
            ) : (
              <div key={n.id}>{content}</div>
            );
          })}
        </div>
      )}
    </main>
  );
}
