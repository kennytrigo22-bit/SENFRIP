"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";

interface Slide {
  image: string;
  title: string;
  subtitle: string;
  cta: string;
  href: string;
}

const SLIDES: Slide[] = [
  {
    image: "/marketing/hero-3.jpg",
    title: "Donnez une seconde vie à vos affaires",
    subtitle: "Vêtements, meubles, électronique... faites de la place et gagnez de l'argent.",
    cta: "Vendre maintenant",
    href: "/vendeur/publier",
  },
  {
    image: "/marketing/hero-1.jpg",
    title: "La seconde main qui vous ressemble",
    subtitle: "Des pièces uniques choisies par notre communauté, chaque semaine.",
    cta: "Découvrir",
    href: "/",
  },
  {
    image: "/marketing/hero-4.jpg",
    title: "L'occasion, tout simplement",
    subtitle: "Rejoignez des milliers d'acheteurs et de vendeurs au Sénégal.",
    cta: "Rejoindre la communauté",
    href: "/inscription",
  },
  {
    image: "/marketing/hero-2.jpg",
    title: "De bonnes affaires à petit prix",
    subtitle: "Achetez des objets de qualité, sélectionnés avec soin.",
    cta: "Explorer le catalogue",
    href: "/",
  },
];

const SLIDE_DURATION = 5000;

export function HeroCarousel() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setIndex((i) => (i + 1) % SLIDES.length), SLIDE_DURATION);
    return () => clearTimeout(timer);
  }, [index]);

  const slide = SLIDES[index];

  return (
    <div className="relative mb-6 h-64 overflow-hidden rounded-card text-white lg:h-80">
      <AnimatePresence>
        <motion.div
          key={slide.image}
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
            src={slide.image}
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
            key={slide.title}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.45 }}
          >
            <h1 className="font-heading text-2xl font-extrabold leading-tight lg:text-4xl">{slide.title}</h1>
            <p className="mt-2 max-w-[85%] text-sm text-white/85 lg:max-w-md lg:text-base">{slide.subtitle}</p>
            <Link
              href={slide.href}
              className="mt-4 inline-flex h-11 items-center rounded-full bg-accent-500 px-5 text-sm font-bold text-brand-900 transition-all hover:bg-accent-600 active:scale-95 lg:h-12 lg:px-7"
            >
              {slide.cta}
            </Link>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="absolute bottom-3 right-4 flex gap-1.5 lg:bottom-4 lg:right-6">
        {SLIDES.map((s, i) => (
          <button
            key={s.image}
            aria-label={`Diapositive ${i + 1}`}
            onClick={() => setIndex(i)}
            className={`h-1.5 rounded-full transition-all ${i === index ? "w-5 bg-white" : "w-1.5 bg-white/50"}`}
          />
        ))}
      </div>
    </div>
  );
}
