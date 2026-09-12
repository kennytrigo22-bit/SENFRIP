"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { apiProxy, ApiError } from "@/lib/api";

interface ConversationSummary {
  id: string;
  buyerId: string;
  sellerId: string;
  lastMessageAt: string | null;
  buyerLastReadAt: string | null;
  sellerLastReadAt: string | null;
  buyer: { id: string; firstName: string | null; lastName: string | null };
  seller: { id: string; firstName: string | null; lastName: string | null };
  article: { id: string; title: string; price: number } | null;
}

export default function MessagesPage() {
  const router = useRouter();
  const [conversations, setConversations] = useState<ConversationSummary[] | null>(null);
  const [meId, setMeId] = useState<string | null>(null);

  useEffect(() => {
    apiProxy("/users/me")
      .then((me) => setMeId(me.id))
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) router.push("/connexion");
      });
    apiProxy("/chat/conversations")
      .then(setConversations)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) router.push("/connexion");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function isUnread(c: ConversationSummary) {
    if (!meId || !c.lastMessageAt) return false;
    const lastReadAt = c.buyerId === meId ? c.buyerLastReadAt : c.sellerLastReadAt;
    return !lastReadAt || new Date(lastReadAt) < new Date(c.lastMessageAt);
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 py-6 lg:max-w-2xl lg:px-8">
      <PageHeader title="Messages" backHref="/" />

      {conversations === null ? (
        <p className="text-sm text-muted">Chargement...</p>
      ) : conversations.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="Aucune conversation"
          description="Contactez un vendeur depuis une fiche produit pour démarrer une discussion."
        />
      ) : (
        <div className="space-y-2">
          {conversations.map((c) => {
            const other = meId === c.buyerId ? c.seller : c.buyer;
            return (
              <Link key={c.id} href={`/messages/${c.id}`}>
                <Card className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">
                      {other.firstName} {other.lastName}
                    </p>
                    {c.article && <p className="truncate text-xs text-muted">{c.article.title}</p>}
                  </div>
                  {isUnread(c) && <span className="h-2.5 w-2.5 flex-shrink-0 rounded-full bg-accent-500" />}
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
