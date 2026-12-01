"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { useSiteContent } from "@/components/site-content-provider";

const SLIDE_DURATION = 5000;

// Diapositives gérées dans l'admin (Apparence du site → Carrousel).
export function HeroCarousel() {
  const { slides } = useSiteContent();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (slides.length < 2) return;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % slides.length), SLIDE_DURATION);
    return () => clearTimeout(timer);
  }, [index, slides.length]);

  if (slides.length === 0) return null;
  const slide = slides[index % slides.length];

  return (
    <div className="relative mb-6 h-64 overflow-hidden rounded-card text-white lg:h-80">
      <AnimatePresence>
        <motion.div
          key={slide.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.7, ease: "easeInOut" }}
          className="absolute inset-0"
        >
          {/* `priority` sur la première diapo seulement : c'est la plus
              grande image au-dessus de la ligne de flottaison (LCP). Les
              suivantes se chargent normalement. `sizes` évite de servir une
              image pleine largeur à un téléphone. */}
          <Image
            src={slide.imageUrl}
            alt=""
            fill
            priority={index === 0}
            sizes="(max-width: 1024px) 100vw, 1280px"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-brand-900/90 via-brand-900/35 to-brand-900/5" />
        </motion.div>
      </AnimatePresence>

      <div className="relative flex h-full flex-col justify-end p-6 lg:p-12">
        <AnimatePresence mode="wait">
          <motion.div
            key={`text-${slide.id}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.45 }}
          >
            <h1 className="font-heading text-2xl font-extrabold leading-tight lg:text-4xl">{slide.title}</h1>
            <p className="mt-2 max-w-[85%] text-sm text-white/85 lg:max-w-md lg:text-base">{slide.subtitle}</p>
            <Link
              href={slide.ctaHref}
              className="mt-4 inline-flex h-11 items-center rounded-full bg-accent-500 px-5 text-sm font-bold text-brand-900 transition-all hover:bg-accent-600 active:scale-95 lg:h-12 lg:px-7"
            >
              {slide.ctaLabel}
            </Link>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="absolute bottom-3 right-4 flex gap-1.5 lg:bottom-4 lg:right-6">
        {slides.length > 1 && slides.map((s, i) => (
          <button
            key={s.id}
            aria-label={`Diapositive ${i + 1}`}
            onClick={() => setIndex(i)}
            className={`h-1.5 rounded-full transition-all ${i === index ? "w-5 bg-white" : "w-1.5 bg-white/50"}`}
          />
        ))}
      </div>
    </div>
  );
}
