import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

export function PageHeader({
  title,
  backHref,
  action,
}: {
  title: string;
  backHref: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex items-center gap-3">
      <Link
        href={backHref}
        aria-label="Retour"
        className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-surface-soft text-ink transition-transform active:scale-90"
      >
        <ArrowLeft size={18} strokeWidth={2.25} />
      </Link>
      <h1 className="min-w-0 flex-1 truncate font-heading text-2xl font-extrabold text-ink">{title}</h1>
      {action}
    </div>
  );
}
