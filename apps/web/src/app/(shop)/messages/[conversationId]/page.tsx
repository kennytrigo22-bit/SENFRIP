"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { UserX } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { IconActionButton } from "@/components/ui/icon-action-button";
import { FieldError } from "@/components/ui/input";
import { PageHeader } from "@/components/page-header";
import { apiProxy, ApiError } from "@/lib/api";
import { useChatSocket } from "@/lib/chat-socket";

interface Message {
  id: string;
  senderId: string;
  type: string;
  text: string | null;
  offerAmount: number | null;
  createdAt: string;
}

interface ConversationSummary {
  id: string;
  buyerId: string;
  sellerId: string;
  articleId: string | null;
  negotiatedPrice: number | null;
  negotiatedPriceSetAt: string | null;
  buyer: { id: string; firstName: string | null; lastName: string | null };
  seller: { id: string; firstName: string | null; lastName: string | null };
  article: { id: string; title: string; price: number } | null;
}

export default function ConversationThreadPage() {
  const { conversationId } = useParams<{ conversationId: string }>();
  const router = useRouter();
  const bottomRef = useRef<HTMLDivElement>(null);
  const { connected, joinConversation, sendMessage, makeOffer, respondToOffer, socket } = useChatSocket();

  const [meId, setMeId] = useState<string | null>(null);
  const [conversation, setConversation] = useState<ConversationSummary | null>(null);
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blocking, setBlocking] = useState(false);
  const [priceInput, setPriceInput] = useState("");
  const [settingPrice, setSettingPrice] = useState(false);
  const [offerInput, setOfferInput] = useState("");
  const [offering, setOffering] = useState(false);
  const [respondingId, setRespondingId] = useState<string | null>(null);

  function loadConversation() {
    apiProxy("/chat/conversations")
      .then((list: ConversationSummary[]) => {
        const found = list.find((c) => c.id === conversationId);
        if (found) setConversation(found);
      })
      .catch(() => undefined);
  }

  useEffect(() => {
    apiProxy("/users/me")
      .then((me) => setMeId(me.id))
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) router.push("/connexion");
      });
    loadConversation();
    apiProxy(`/chat/conversations/${conversationId}/messages`)
      .then((result: Message[]) => setMessages(result.slice().reverse()))
      .catch((err) => setError(err instanceof ApiError ? err.message : "Erreur de chargement."));
    apiProxy(`/chat/conversations/${conversationId}/read`, { method: "POST" }).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  useEffect(() => {
    if (!connected) return;
    joinConversation(conversationId);
  }, [connected, conversationId, joinConversation]);

  useEffect(() => {
    if (!socket) return;
    function onMessage(message: Message) {
      setMessages((prev) => (prev ? [...prev, message] : [message]));
    }
    // Un prix validé se diffuse via un message SYSTEM + cet événement — on
    // recharge la conversation pour récupérer negotiatedPrice à jour côté
    // acheteur comme vendeur, sans qu'aucun des deux n'ait à rafraîchir.
    function onConversationUpdated() {
      loadConversation();
    }
    socket.on("message", onMessage);
    socket.on("conversation:updated", onConversationUpdated);
    return () => {
      socket.off("message", onMessage);
      socket.off("conversation:updated", onConversationUpdated);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages?.length]);

  const otherUser =
    conversation && meId
      ? meId === conversation.buyerId
        ? conversation.seller
        : conversation.buyer
      : null;

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!text.trim()) return;

    setSending(true);
    try {
      const result = await sendMessage({ conversationId, text: text.trim() });
      if (result.error) {
        setError(result.error);
      } else {
        setText("");
      }
    } finally {
      setSending(false);
    }
  }

  async function handleSetPrice(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const price = parseInt(priceInput, 10);
    if (!price || price <= 0) return;

    setSettingPrice(true);
    try {
      await apiProxy(`/chat/conversations/${conversationId}/price`, {
        method: "PATCH",
        body: JSON.stringify({ price }),
      });
      setPriceInput("");
      loadConversation();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
    } finally {
      setSettingPrice(false);
    }
  }

  async function handleMakeOffer(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const amount = parseInt(offerInput, 10);
    if (!amount || amount <= 0) return;

    setOffering(true);
    try {
      const result = await makeOffer({ conversationId, amount });
      if (result.error) setError(result.error);
      else setOfferInput("");
    } finally {
      setOffering(false);
    }
  }

  async function handleRespondToOffer(messageId: string, accept: boolean) {
    setError(null);
    setRespondingId(messageId);
    try {
      const result = await respondToOffer({ conversationId, messageId, accept });
      if (result.error) setError(result.error);
    } finally {
      setRespondingId(null);
    }
  }

  async function handleBlock() {
    if (!otherUser) return;
    setBlocking(true);
    try {
      await apiProxy(`/blocks/${otherUser.id}`, { method: "POST" });
      router.push("/messages");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur.");
      setBlocking(false);
    }
  }

  // Reflète exactement ChatService.findOpenOffer côté serveur : le dernier
  // message OFFER/COUNTER_OFFER de la liste, tant qu'aucune réponse n'a
  // suivi.
  const lastOfferLikeMessage = messages
    ?.slice()
    .reverse()
    .find((m) => ["OFFER", "COUNTER_OFFER", "OFFER_ACCEPTED", "OFFER_REJECTED"].includes(m.type));
  const openOfferId =
    lastOfferLikeMessage && (lastOfferLikeMessage.type === "OFFER" || lastOfferLikeMessage.type === "COUNTER_OFFER")
      ? lastOfferLikeMessage.id
      : null;

  if (messages === null) {
    return (
      <main className="mx-auto max-w-md px-5 py-6">
        <PageHeader title="Conversation" backHref="/messages" />
        {error ? <p className="text-sm text-danger">{error}</p> : <p className="text-sm text-muted">Chargement...</p>}
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-md flex-col px-5 py-6" style={{ minHeight: "calc(100dvh - 2rem)" }}>
      <PageHeader
        title={otherUser ? `${otherUser.firstName ?? ""} ${otherUser.lastName ?? ""}`.trim() : "Conversation"}
        backHref="/messages"
        action={
          otherUser && (
            <IconActionButton icon={UserX} label="Bloquer" tone="danger" loading={blocking} onClick={handleBlock} />
          )
        }
      />

      {conversation?.article && (
        <p className="mb-3 text-xs text-muted">
          À propos de : {conversation.article.title} ({conversation.article.price.toLocaleString("fr-FR")} FCFA)
        </p>
      )}

      {conversation?.negotiatedPrice != null && (
        <Card className="mb-3 bg-brand-50 text-sm dark:bg-brand-900/20">
          <p className="font-heading font-bold text-ink">
            Prix validé : {conversation.negotiatedPrice.toLocaleString("fr-FR")} FCFA
          </p>
          <p className="mt-1 text-xs text-muted">
            Premier arrivé, premier servi — ce prix n&apos;est valable que pour vous, tant que l&apos;article est
            disponible.
          </p>
        </Card>
      )}

      {conversation && meId === conversation.sellerId && conversation.article && (
        <Card className="mb-3">
          <form onSubmit={handleSetPrice} className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={conversation.article.price}
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              placeholder="Prix à valider (FCFA)"
              className="h-10 flex-1 rounded-xl border border-neutral-200 bg-surface px-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
            <Button type="submit" size="sm" loading={settingPrice}>
              Valider ce prix
            </Button>
          </form>
        </Card>
      )}

      <div className="flex-1 space-y-3">
        {messages.map((m) => {
          const isOfferType = ["OFFER", "COUNTER_OFFER", "OFFER_ACCEPTED", "OFFER_REJECTED"].includes(m.type);
          const isMine = m.senderId === meId;

          if (isOfferType) {
            const isOpen = m.id === openOfferId;
            const canRespond = isOpen && !isMine;
            const label =
              m.type === "OFFER_ACCEPTED"
                ? "Offre acceptée"
                : m.type === "OFFER_REJECTED"
                  ? "Offre refusée"
                  : isMine
                    ? "Votre offre"
                    : "Offre reçue";
            return (
              <div key={m.id} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
                <Card className="max-w-[85%] space-y-2 border-brand-200 bg-brand-50 dark:bg-brand-900/20">
                  <p className="text-xs font-semibold text-muted">{label}</p>
                  <p className="font-heading text-lg font-extrabold text-ink">
                    {m.offerAmount?.toLocaleString("fr-FR")} FCFA
                  </p>
                  {canRespond && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        loading={respondingId === m.id}
                        onClick={() => handleRespondToOffer(m.id, true)}
                      >
                        Accepter
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        loading={respondingId === m.id}
                        onClick={() => handleRespondToOffer(m.id, false)}
                      >
                        Refuser
                      </Button>
                    </div>
                  )}
                  <p className="text-[10px] text-muted">{new Date(m.createdAt).toLocaleString("fr-FR")}</p>
                </Card>
              </div>
            );
          }

          return (
            <div key={m.id} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
              <Card className={`max-w-[85%] space-y-1 ${isMine ? "border-transparent bg-brand-600" : "bg-surface-soft"}`}>
                {m.text && <p className={`text-sm ${isMine ? "text-white" : "text-ink"}`}>{m.text}</p>}
                <p className={`text-[10px] ${isMine ? "text-white/70" : "text-muted"}`}>
                  {new Date(m.createdAt).toLocaleString("fr-FR")}
                </p>
              </Card>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {conversation?.article && !openOfferId && (
        <form onSubmit={handleMakeOffer} className="mt-4 flex items-center gap-2">
          <input
            type="number"
            min={1}
            value={offerInput}
            onChange={(e) => setOfferInput(e.target.value)}
            placeholder="Faire une offre (FCFA)"
            className="h-10 flex-1 rounded-xl border border-neutral-200 bg-surface px-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
          />
          <Button type="submit" size="sm" variant="outline" loading={offering}>
            Proposer
          </Button>
        </form>
      )}

      <form onSubmit={handleSend} className="mt-2 flex items-center gap-2 border-t border-border pt-4">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Votre message..."
          rows={1}
          maxLength={2000}
          className="flex-1 rounded-2xl border border-neutral-200 bg-surface px-4 py-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-100"
        />
        <Button type="submit" loading={sending}>
          Envoyer
        </Button>
      </form>
      <FieldError message={error ?? undefined} />
    </main>
  );
}
