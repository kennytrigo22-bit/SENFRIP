"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Mic, RotateCcw, Send, Sparkles, Square, Volume2, X } from "lucide-react";
import { apiPublic, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { createSpeechRecognition, isSpeechRecognitionSupported, speak, stopSpeaking } from "./speech";

interface ArticleCard {
  id: string;
  title: string;
  price: number;
  photoUrl: string | null;
  status: "EN_LIGNE" | "RESERVE" | "VENDU" | string;
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  articles?: ArticleCard[];
}

// Le serveur n'accepte que les 20 derniers échanges : au-delà, on garde la
// fin de la conversation (le plus utile pour la question en cours).
const MAX_HISTORY = 20;
const HIDDEN_PREFIXES = ["/admin", "/agent"];
const WELCOME =
  "Bonjour, je suis Katy ! Je peux vous renseigner sur les articles en vente sur KatiKati : prix, disponibilité, état, tailles, livraison... Écrivez-moi ou appuyez sur le micro pour me parler.";

export function KatyWidget() {
  const pathname = usePathname();
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const recognitionRef = useRef<ReturnType<typeof createSpeechRecognition>>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Katy n'apparaît que si elle est configurée côté serveur (clé API).
  useEffect(() => {
    apiPublic("/assistant/status")
      .then((s: { enabled: boolean }) => setEnabled(s.enabled))
      .catch(() => setEnabled(false));
    setVoiceSupported(isSpeechRecognitionSupported());
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  // Fermer le panneau coupe aussi le micro et la voix.
  useEffect(() => {
    if (!open) {
      recognitionRef.current?.abort();
      stopSpeaking();
      setSpeaking(false);
    }
  }, [open]);

  const ask = useCallback(
    async (question: string, mode: "text" | "voice") => {
      const trimmed = question.trim();
      if (!trimmed || loading) return;
      stopSpeaking();
      setSpeaking(false);
      setError(null);

      const history: ChatMessage[] = [...messages, { role: "user", content: trimmed }];
      setMessages(history);
      setInput("");
      setLoading(true);
      try {
        const res: { reply: string; articles: ArticleCard[] } = await apiPublic("/assistant/chat", {
          method: "POST",
          body: JSON.stringify({
            mode,
            messages: history.slice(-MAX_HISTORY).map(({ role, content }) => ({ role, content })),
          }),
        });
        setMessages([...history, { role: "assistant", content: res.reply, articles: res.articles }]);
        // On répond comme on nous a parlé : à l'oral seulement si la question
        // a été posée à l'oral.
        if (mode === "voice") {
          setSpeaking(true);
          speak(res.reply, () => setSpeaking(false));
        }
      } catch (err) {
        setError(
          err instanceof ApiError && err.status === 429
            ? "Vous m'avez posé beaucoup de questions : patientez une minute, puis réessayez."
            : err instanceof ApiError
              ? err.message
              : "Katy est momentanément indisponible.",
        );
      } finally {
        setLoading(false);
      }
    },
    [loading, messages],
  );

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    ask(input, "text");
  }

  function toggleListening() {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }
    stopSpeaking();
    setSpeaking(false);
    setError(null);
    const recognition = createSpeechRecognition({
      onInterim: (text) => setInput(text),
      onFinal: (text) => {
        setInput("");
        ask(text, "voice");
      },
      onEnd: () => setListening(false),
      onError: (message) => setError(message),
    });
    if (!recognition) return;
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  }

  function reset() {
    stopSpeaking();
    setSpeaking(false);
    setMessages([]);
    setError(null);
  }

  if (!enabled || HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix))) return null;

  return (
    <>
      <AnimatePresence>
        {!open && (
          <motion.button
            type="button"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.6, opacity: 0 }}
            onClick={() => setOpen(true)}
            aria-label="Discuter avec Katy, l'assistante KatiKati"
            className="fixed bottom-24 right-4 z-30 flex h-14 items-center gap-2 rounded-full bg-brand-600 pl-4 pr-5 font-bold text-white shadow-pop transition-transform hover:bg-brand-700 active:scale-95 lg:bottom-6 lg:right-6"
          >
            <Sparkles size={20} strokeWidth={2.2} />
            Katy
          </motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <motion.section
            role="dialog"
            aria-label="Katy, assistante KatiKati"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-x-0 bottom-0 z-40 flex h-[85dvh] flex-col overflow-hidden rounded-t-card border border-border bg-surface shadow-pop lg:inset-x-auto lg:bottom-6 lg:right-6 lg:h-[600px] lg:w-[400px] lg:rounded-card"
          >
            <header className="flex items-center gap-3 bg-brand-600 px-4 py-3 text-white">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15">
                <Sparkles size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-heading font-extrabold leading-tight">Katy</p>
                <p className="text-xs text-white/80">
                  {listening ? "Je vous écoute..." : speaking ? "Je vous réponds..." : "Assistante KatiKati"}
                </p>
              </div>
              {speaking && (
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    setSpeaking(false);
                  }}
                  aria-label="Arrêter la lecture"
                  className="rounded-full p-2 hover:bg-white/15"
                >
                  <Volume2 size={18} />
                </button>
              )}
              <button type="button" onClick={reset} aria-label="Nouvelle discussion" className="rounded-full p-2 hover:bg-white/15">
                <RotateCcw size={18} />
              </button>
              <button type="button" onClick={() => setOpen(false)} aria-label="Fermer" className="rounded-full p-2 hover:bg-white/15">
                <X size={18} />
              </button>
            </header>

            <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
              <Bubble role="assistant" content={WELCOME} />
              {messages.map((message, i) => (
                <div key={i}>
                  <Bubble role={message.role} content={message.content} />
                  {message.articles && message.articles.length > 0 && <ArticleCards articles={message.articles} onNavigate={() => setOpen(false)} />}
                </div>
              ))}
              {loading && (
                <div className="flex gap-1 px-2 py-1" aria-label="Katy écrit">
                  {[0, 1, 2].map((dot) => (
                    <motion.span
                      key={dot}
                      className="h-2 w-2 rounded-full bg-brand-400"
                      animate={{ opacity: [0.3, 1, 0.3] }}
                      transition={{ duration: 1, repeat: Infinity, delay: dot * 0.2 }}
                    />
                  ))}
                </div>
              )}
              {error && <p className="rounded-xl bg-warning-50 px-3 py-2 text-sm text-warning-700 dark:bg-warning-700/20 dark:text-warning-300">{error}</p>}
            </div>

            <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-border p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={listening ? "Parlez, je vous écoute..." : "Posez votre question..."}
                maxLength={2000}
                disabled={listening}
                aria-label="Votre question pour Katy"
                className="h-11 min-w-0 flex-1 rounded-full border border-border bg-surface-soft px-4 text-sm text-ink outline-none focus:border-brand-500"
              />
              {voiceSupported && (
                <button
                  type="button"
                  onClick={toggleListening}
                  disabled={loading}
                  aria-label={listening ? "Arrêter l'écoute" : "Parler à Katy"}
                  className={cn(
                    "flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-50",
                    listening ? "animate-pulse bg-notify text-white" : "bg-surface-soft text-brand-700 hover:bg-brand-50",
                  )}
                >
                  {listening ? <Square size={16} fill="currentColor" /> : <Mic size={20} />}
                </button>
              )}
              <button
                type="submit"
                disabled={loading || listening || !input.trim()}
                aria-label="Envoyer"
                className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-accent-500 text-brand-900 transition-colors hover:bg-accent-600 disabled:opacity-40"
              >
                <Send size={18} />
              </button>
            </form>
            <p className="px-4 pb-2 text-center text-[11px] text-muted">
              Katy peut se tromper : la fiche article fait foi.{" "}
              <Link href="/legal/confidentialite" className="underline" onClick={() => setOpen(false)}>
                Confidentialité
              </Link>
            </p>
          </motion.section>
        )}
      </AnimatePresence>
    </>
  );
}

function Bubble({ role, content }: { role: "user" | "assistant"; content: string }) {
  return (
    <div className={cn("flex", role === "user" ? "justify-end" : "justify-start")}>
      <p
        className={cn(
          "max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
          role === "user" ? "rounded-br-md bg-brand-600 text-white" : "rounded-bl-md bg-surface-soft text-ink",
        )}
      >
        {content}
      </p>
    </div>
  );
}

function ArticleCards({ articles, onNavigate }: { articles: ArticleCard[]; onNavigate: () => void }) {
  return (
    <div className="scrollbar-none -mx-4 mt-2 flex gap-2 overflow-x-auto px-4">
      {articles.map((article) => (
        <Link
          key={article.id}
          href={`/produit/${article.id}`}
          onClick={onNavigate}
          className="w-32 flex-shrink-0 overflow-hidden rounded-xl border border-border bg-surface transition-shadow hover:shadow-soft"
        >
          <div className="aspect-square bg-surface-soft">
            {article.photoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={article.photoUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
            )}
          </div>
          <div className="p-2">
            <p className="line-clamp-2 text-xs font-semibold text-ink">{article.title}</p>
            <p className="mt-1 text-xs font-extrabold text-brand-600">{article.price.toLocaleString("fr-FR")} FCFA</p>
            {article.status !== "EN_LIGNE" && (
              <p className="text-[10px] font-semibold text-muted">{article.status === "RESERVE" ? "Réservé" : "Vendu"}</p>
            )}
          </div>
        </Link>
      ))}
    </div>
  );
}
