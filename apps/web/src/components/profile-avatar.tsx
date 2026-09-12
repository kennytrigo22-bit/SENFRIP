"use client";

import Link from "next/link";
import { useCurrentUser } from "@/hooks/use-current-user";

export function ProfileAvatar({ size = 40 }: { size?: number }) {
  const user = useCurrentUser();
  const initials = `${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}`.toUpperCase();

  return (
    <Link
      href="/dashboard"
      aria-label="Mon profil"
      style={{ height: size, width: size }}
      className="flex flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-100 font-heading text-xs font-extrabold text-brand-700 dark:bg-brand-900/40 dark:text-brand-300"
    >
      {user?.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        initials || <span className="h-2 w-2 rounded-full bg-current opacity-40" />
      )}
    </Link>
  );
}
