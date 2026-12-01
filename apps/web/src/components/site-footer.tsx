import Link from "next/link";
import { Globe } from "lucide-react";
import { BrandWordmark, BRAND_NAME, BRAND_TAGLINE } from "@/components/brand-wordmark";

const COLUMNS = [
  {
    title: "Aide & support",
    links: [
      { href: "/support", label: "Centre d'aide" },
      { href: "/support/avis", label: "Donner votre avis" },
      { href: "/vendeur/publier", label: "Comment vendre" },
    ],
  },
  {
    title: "Compte",
    links: [
      { href: "/dashboard", label: "Mon compte" },
      { href: "/commandes", label: "Mes commandes" },
      { href: "/favoris", label: "Mes favoris" },
    ],
  },
  {
    title: "Légal",
    links: [
      { href: "/legal/conditions-utilisation", label: "Conditions d'utilisation" },
      { href: "/legal/conditions-vente", label: "Conditions de vente" },
      { href: "/legal/conditions-vente-vendeur", label: "Conditions vendeurs" },
      { href: "/legal/confidentialite", label: "Confidentialité" },
      { href: "/legal/cookies", label: "Cookies" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-auto hidden bg-brand-800 px-8 pb-8 pt-16 text-white lg:block">
      <div className="mx-auto grid max-w-7xl grid-cols-4 gap-8">
        <div className="col-span-1">
          <BrandWordmark onDark className="mb-1 block text-2xl font-extrabold" />
          <p className="mb-4 text-sm font-semibold text-accent-400">{BRAND_TAGLINE}</p>
          <p className="mb-6 text-sm text-white/70">
            La marketplace de seconde main au Sénégal. Achetez, vendez, donnez une nouvelle vie à vos
            objets.
          </p>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10">
            <Globe size={18} strokeWidth={2} />
          </span>
        </div>
        {COLUMNS.map((column) => (
          <div key={column.title}>
            <h4 className="mb-4 font-heading font-bold text-white">{column.title}</h4>
            <ul className="space-y-3">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-white/70 transition-colors hover:text-white">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="mx-auto mt-12 max-w-7xl border-t border-white/10 pt-6 text-xs text-white/50">
        © {new Date().getFullYear()} {BRAND_NAME}. Tous droits réservés.
      </p>
    </footer>
  );
}
