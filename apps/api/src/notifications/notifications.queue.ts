import type { NotifyPayload } from "./notifications.service";

export const NOTIFICATIONS_QUEUE = "notifications";
export const SEND_NOTIFICATION_JOB = "send-notification";

export interface SendNotificationJob {
  userId: string;
  payload: NotifyPayload;
}

// Traduit REDIS_URL en options de connexion ioredis. BullMQ n'accepte pas
// une URL brute de façon homogène selon les versions — on éclate donc les
// composants nous-mêmes plutôt que de dépendre d'un comportement implicite.
export function parseRedisUrl(url: string | undefined) {
  const fallback = { host: "127.0.0.1", port: 6379 };
  if (!url) return fallback;
  try {
    const parsed = new URL(url);
    return {
      host: parsed.hostname,
      port: parsed.port ? Number(parsed.port) : 6379,
      ...(parsed.password ? { password: parsed.password } : {}),
      ...(parsed.username ? { username: parsed.username } : {}),
      // redis://host:port/2 -> base 2
      ...(parsed.pathname && parsed.pathname.length > 1
        ? { db: Number(parsed.pathname.slice(1)) || 0 }
        : {}),
    };
  } catch {
    return fallback;
  }
}
