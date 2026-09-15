"use client";

import Link from "next/link";
import Image from "next/image";
import { motion, type Variants } from "framer-motion";
import { Store } from "lucide-react";
import { FavoriteButton } from "@/components/favorite-button";
import { AddToCartIconButton } from "@/components/add-to-cart-icon-button";
import { LinkPendingOverlay } from "@/components/ui/link-pending-overlay";

export interface ProductCardArticle {
  id: string;
  title: string;
  price: number;
  size?: string | null;
  photos: { url: string }[];
  grade: { label: string };
  brand?: string | null;
  seller?: { firstName: string | null; lastName: string | null } | null;
  boostedUntil?: string | null;
}

export const cardEntrance: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } },
};

export function ProductCard({ article }: { article: ProductCardArticle }) {
  const isBoosted = Boolean(article.boostedUntil && new Date(article.boostedUntil) > new Date());

  return (
    // `data-product-card` sert de point d'ancrage au bouton « + » pour
    // retrouver la photo à faire voler vers le panier.
    <motion.div
      data-product-card
      className="relative"
      variants={cardEntrance}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2 }}
    >
      <Link href={`/produit/${article.id}`} className="group relative block">
        <LinkPendingOverlay />
        <div className="overflow-hidden rounded-card bg-surface shadow-soft transition-shadow group-hover:shadow-pop">
          <div className="relative aspect-[3/4] w-full overflow-hidden bg-surface-soft">
            {article.photos[0] && (
              // La grille affiche 2 colonnes sur mobile et jusqu'à 5 sur
              // grand écran : `sizes` permet à Next de servir une vignette
              // au lieu de la photo d'origine (souvent >150 Ko).
              <Image
                src={article.photos[0].url}
                alt={article.title}
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                className="object-cover transition-transform duration-500 group-hover:scale-105"
              />
            )}
            <div className="absolute right-2 top-2">
              <FavoriteButton articleId={article.id} variant="floating" size="sm" />
            </div>
            {isBoosted && (
              <span className="absolute left-2 top-2 rounded-full bg-accent-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-900">
                Sponsorisé
              </span>
            )}
          </div>
          <div className="flex flex-col gap-1 p-2">
            <span className="font-heading text-base font-bold text-accent-700 dark:text-accent-400">
              {article.price.toLocaleString("fr-FR")} FCFA
            </span>
            <p className="truncate text-sm text-muted">{article.title}</p>
            <div className="mt-0.5 flex items-center gap-1.5">
              {article.size && (
                <span className="rounded bg-surface-soft px-1.5 py-0.5 text-[11px] font-bold text-muted">
                  {article.size}
                </span>
              )}
              <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[11px] font-bold text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
                {article.grade.label}
              </span>
            </div>
            {article.seller && (article.seller.firstName || article.seller.lastName) && (
              <div className="mt-1 flex items-center gap-1 text-muted">
                <Store size={12} strokeWidth={2} />
                <span className="truncate text-xs">
                  {article.seller.firstName} {article.seller.lastName?.charAt(0)}.
                </span>
              </div>
            )}
          </div>
        </div>
      </Link>
      {/* Hors du <Link> : un <button> imbriqué dans un <a> est invalide en
          HTML et piège la navigation au clavier.
          Le calque reprend l'`aspect-[3/4]` de la vignette et s'ancre en haut
          de la carte : son bord bas coïncide donc exactement avec celui de la
          photo, quelle que soit la hauteur du bloc de texte en dessous (taille
          et vendeur sont optionnels). C'est ce qui évite un décalage codé en
          dur. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 aspect-[3/4]">
        <div className="pointer-events-auto absolute bottom-2 right-2 z-10">
          <AddToCartIconButton articleId={article.id} />
        </div>
      </div>
    </motion.div>
  );
}
