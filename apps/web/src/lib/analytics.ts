import { getCookie, setCookie } from "./cookies";

const SESSION_STORAGE_KEY = "katikati_analytics_session";
const VISITOR_COOKIE = "katikati_visitor_id";
const CONSENT_COOKIE = "katikati_cookie_consent";
const VISITOR_COOKIE_DAYS = 365;
const FLUSH_INTERVAL_MS = 5000;
const MAX_QUEUE_SIZE = 50;

type TrackedEvent = {
  type: "PAGE_VIEW" | "CLICK" | "CUSTOM";
  path: string;
  eventName?: string;
  targetSelector?: string;
  xPercent?: number;
  yPercent?: number;
  viewportWidth?: number;
  viewportHeight?: number;
  metadata?: Record<string, string>;
};

export function getCookieConsent(): "accepted" | "declined" | null {
  const value = getCookie(CONSENT_COOKIE);
  return value === "accepted" || value === "declined" ? value : null;
}

export function setCookieConsent(value: "accepted" | "declined") {
  setCookie(CONSENT_COOKIE, value, VISITOR_COOKIE_DAYS);
  if (value === "accepted") recordVisitorProfile();
}

// Cookie de visite longue durée (distinct de l'identifiant de session en
// localStorage) — permet de distinguer nouveaux visiteurs et visiteurs
// récurrents d'une visite à l'autre, utile pour cibler la vente (relance,
// fidélisation) sans données personnelles identifiables.
function recordVisitorProfile() {
  if (typeof window === "undefined") return;
  const existing = getCookie(VISITOR_COOKIE);
  const visitorType = existing ? "returning" : "new";
  const visitorId = existing ?? crypto.randomUUID();
  setCookie(VISITOR_COOKIE, visitorId, VISITOR_COOKIE_DAYS);

  const deviceType = window.innerWidth < 768 ? "mobile" : window.innerWidth < 1024 ? "tablette" : "ordinateur";
  let referrerDomain = "direct";
  try {
    referrerDomain = document.referrer ? new URL(document.referrer).hostname : "direct";
  } catch {
    referrerDomain = "direct";
  }

  enqueue({
    type: "CUSTOM",
    path: window.location.pathname,
    eventName: "visitor_profile",
    metadata: { visitorType, deviceType, referrerDomain },
  });
}

let queue: TrackedEvent[] = [];
let flushTimer: ReturnType<typeof setInterval> | null = null;

function getSessionId(): string {
  if (typeof window === "undefined") return "";
  let id = window.localStorage.getItem(SESSION_STORAGE_KEY);
  if (!id) {
    id = crypto.randomUUID();
    window.localStorage.setItem(SESSION_STORAGE_KEY, id);
  }
  return id;
}

function enqueue(event: TrackedEvent) {
  queue.push(event);
  if (queue.length >= MAX_QUEUE_SIZE) flush();
}

function flush(useBeacon = false) {
  if (queue.length === 0) return;
  const events = queue;
  queue = [];
  const sessionId = getSessionId();
  const body = JSON.stringify({ sessionId, events });
  const url = `${process.env.NEXT_PUBLIC_API_URL}/api/analytics/events`;

  if (useBeacon && navigator.sendBeacon) {
    navigator.sendBeacon(url, new Blob([body], { type: "application/json" }));
    return;
  }
  fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(
    () => undefined,
  );
}

export function initAnalytics() {
  if (typeof window === "undefined" || flushTimer) return;
  flushTimer = setInterval(() => flush(), FLUSH_INTERVAL_MS);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush(true);
  });
  if (getCookieConsent() === "accepted") recordVisitorProfile();
}

export function trackPageView(path: string) {
  enqueue({ type: "PAGE_VIEW", path });
}

function buildSelector(el: Element): string {
  const tag = el.tagName.toLowerCase();
  const id = el.id ? `#${el.id}` : "";
  const cls = el.classList.length > 0 ? `.${Array.from(el.classList)[0]}` : "";
  const label = el.getAttribute("aria-label") || el.textContent?.trim().slice(0, 24);
  return `${tag}${id}${cls}${label ? ` "${label}"` : ""}`.slice(0, 150);
}

export function trackClick(clientX: number, clientY: number, target: Element, path: string) {
  const doc = document.documentElement;
  const pageX = clientX + window.scrollX;
  const pageY = clientY + window.scrollY;
  enqueue({
    type: "CLICK",
    path,
    targetSelector: buildSelector(target),
    xPercent: (pageX / doc.scrollWidth) * 100,
    yPercent: (pageY / doc.scrollHeight) * 100,
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
  });
}

export function trackEvent(eventName: string, path: string) {
  enqueue({ type: "CUSTOM", path, eventName });
}
