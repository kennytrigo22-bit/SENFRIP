// Voix de Katy : reconnaissance et synthèse vocales FOURNIES PAR LE NAVIGATEUR
// (Web Speech API). Aucun fichier audio n'est envoyé à KatiKati : seul le
// texte transcrit part vers l'API. Reconnaissance disponible sur Chrome,
// Edge, Safari et la plupart des navigateurs Android ; pas sur Firefox (le
// bouton micro est alors masqué).

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { resultIndex: number; results: ArrayLike<SpeechRecognitionResultLike> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported() {
  return getRecognitionCtor() !== null && typeof window.speechSynthesis !== "undefined";
}

const ERROR_MESSAGES: Record<string, string> = {
  "not-allowed": "Autorisez l'accès au micro dans votre navigateur pour parler à Katy.",
  "service-not-allowed": "Autorisez l'accès au micro dans votre navigateur pour parler à Katy.",
  "no-speech": "Je n'ai rien entendu. Appuyez sur le micro et parlez après le signal.",
  "audio-capture": "Aucun micro n'a été trouvé sur cet appareil.",
  network: "La reconnaissance vocale nécessite une connexion Internet.",
};

export function createSpeechRecognition(handlers: {
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onEnd: () => void;
  onError: (message: string) => void;
}) {
  const Ctor = getRecognitionCtor();
  if (!Ctor) return null;
  const recognition = new Ctor();
  recognition.lang = "fr-FR";
  recognition.interimResults = true;
  recognition.continuous = false;

  let finalText = "";
  recognition.onresult = (event) => {
    let interim = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      if (result.isFinal) finalText += result[0].transcript;
      else interim += result[0].transcript;
    }
    handlers.onInterim(finalText + interim);
  };
  recognition.onerror = (event) => {
    if (event.error !== "aborted") {
      handlers.onError(ERROR_MESSAGES[event.error] ?? "Je n'ai pas pu vous entendre. Réessayez ou écrivez votre question.");
    }
  };
  recognition.onend = () => {
    handlers.onEnd();
    if (finalText.trim()) handlers.onFinal(finalText.trim());
  };
  return recognition;
}

// Choisit une voix française installée (de préférence une voix féminine
// connue) ; à défaut, le navigateur prend sa voix par défaut pour fr-FR.
function pickFrenchVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("fr"));
  const preferred = ["amelie", "amélie", "audrey", "marie", "julie", "denise", "google français", "hortense", "virginie"];
  return voices.find((v) => preferred.some((name) => v.name.toLowerCase().includes(name))) ?? voices[0];
}

export function speak(text: string, onEnd: () => void) {
  if (typeof window === "undefined" || !window.speechSynthesis) {
    onEnd();
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "fr-FR";
  utterance.rate = 1.02;
  const voice = pickFrenchVoice();
  if (voice) utterance.voice = voice;
  utterance.onend = onEnd;
  utterance.onerror = onEnd;
  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
}
