import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import { AuthBackdrop } from "@/components/auth-backdrop";
import { BrandWordmark, BRAND_NAME, BRAND_TAGLINE } from "@/components/brand-wordmark";

export function AuthShell({
  title,
  subtitle,
  children,
  image,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  image?: string;
}) {
  return (
    <div className="flex min-h-screen w-full bg-bg">
      {/* Dégradé d'orange, du plus sombre à l'orange de marque. Les deux
          extrémités étaient auparavant la même valeur (`brand-600` et
          `accent-600` sont identiques), ce qui rendait le dégradé plat. */}
      <div className="relative hidden w-1/2 flex-col justify-end overflow-hidden bg-gradient-to-br from-brand-800 via-brand-600 to-brand-400 p-12 text-white lg:flex">
        {image ? (
          <>
            {/* Visuel de fond, affiché seulement à partir de `lg` (le
                conteneur est `hidden lg:flex`) et sur la moitié de l'écran. */}
            <Image src={image} alt="" fill priority sizes="50vw" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-brand-900/92 via-brand-800/55 to-brand-600/15" />
          </>
        ) : (
          <>
            <div className="pointer-events-none absolute -right-16 -top-16 h-72 w-72 rounded-full bg-white/10" />
            <div className="pointer-events-none absolute bottom-24 left-10 h-40 w-40 rounded-full bg-white/10" />
          </>
        )}
        <BrandWordmark onDark className="relative mb-3 text-3xl font-extrabold" />
        <h2 className="relative font-heading text-4xl font-extrabold leading-tight">
          {BRAND_TAGLINE}.
        </h2>
        <p className="relative mt-4 max-w-md text-white/85">
          Achetez et vendez tout objet de seconde main de qualité au Sénégal. Simple, sûr et fiable.
        </p>
      </div>

      <div className="relative flex w-full flex-1 items-center justify-center overflow-hidden px-6 py-12 lg:w-1/2">
        <AuthBackdrop />
        <div className="relative w-full max-w-md">
          <div className="mb-6 flex flex-col items-center text-center">
            <Link href="/">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-katikati-icon.png"
                alt={BRAND_NAME}
                className="h-16 w-16 rounded-xl bg-white object-contain shadow-soft"
              />
            </Link>
            <h1 className="mt-4 font-heading text-2xl font-extrabold text-ink">{title}</h1>
            <p className="mt-1 text-sm text-muted">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
