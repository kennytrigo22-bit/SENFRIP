"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Check } from "lucide-react";

// Indicatif + drapeau, puis le numéro national. L'application vise d'abord le
// Sénégal mais a vocation à s'ouvrir à d'autres pays : l'indicatif est donc
// choisi par l'utilisateur et non codé en dur dans le champ.
//
// Les drapeaux sont des fichiers SVG servis depuis /flags, et non des emojis
// « indicateurs régionaux ». Windows ne possède aucune police d'emojis
// drapeaux : il y affiche les deux lettres du pays (« SN »), ce qui rendait le
// sélecteur illisible sur cette plateforme. Un SVG s'affiche partout de la
// même façon.
//
// `iso` sert de clé plutôt que l'indicatif : +1 couvre à la fois le Canada et
// les États-Unis, deux entrées que l'indicatif seul ne saurait pas départager.
export interface Country {
  iso: string;
  name: string;
  dial: string;
}

export const COUNTRIES: Country[] = [
  { iso: "sn", name: "Sénégal", dial: "+221" },
  { iso: "ci", name: "Côte d'Ivoire", dial: "+225" },
  { iso: "ml", name: "Mali", dial: "+223" },
  { iso: "bf", name: "Burkina Faso", dial: "+226" },
  { iso: "gn", name: "Guinée", dial: "+224" },
  { iso: "gw", name: "Guinée-Bissau", dial: "+245" },
  { iso: "gm", name: "Gambie", dial: "+220" },
  { iso: "mr", name: "Mauritanie", dial: "+222" },
  { iso: "cv", name: "Cap-Vert", dial: "+238" },
  { iso: "bj", name: "Bénin", dial: "+229" },
  { iso: "tg", name: "Togo", dial: "+228" },
  { iso: "ne", name: "Niger", dial: "+227" },
  { iso: "cm", name: "Cameroun", dial: "+237" },
  { iso: "ga", name: "Gabon", dial: "+241" },
  { iso: "cg", name: "Congo", dial: "+242" },
  { iso: "cd", name: "RD Congo", dial: "+243" },
  { iso: "ma", name: "Maroc", dial: "+212" },
  { iso: "dz", name: "Algérie", dial: "+213" },
  { iso: "tn", name: "Tunisie", dial: "+216" },
  { iso: "fr", name: "France", dial: "+33" },
  { iso: "be", name: "Belgique", dial: "+32" },
  { iso: "es", name: "Espagne", dial: "+34" },
  { iso: "it", name: "Italie", dial: "+39" },
  { iso: "gb", name: "Royaume-Uni", dial: "+44" },
  { iso: "us", name: "États-Unis", dial: "+1" },
  { iso: "ca", name: "Canada", dial: "+1" },
];

export const DEFAULT_COUNTRY = COUNTRIES[0];

function Flag({ iso, className }: { iso: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/flags/${iso}.svg`}
      alt=""
      aria-hidden
      className={className ?? "h-4 w-6 flex-shrink-0 rounded-[2px] object-cover"}
    />
  );
}

// Sépare une valeur E.164 en (pays, numéro national). On retient l'indicatif
// le plus LONG qui correspond : sans ça, +22 l'emporterait sur +221 et le
// premier chiffre du numéro serait avalé par l'indicatif.
function split(value: string): { country: Country; national: string } {
  const normalized = value.replace(/[^\d+]/g, "");
  let best: Country | null = null;
  for (const country of COUNTRIES) {
    if (normalized.startsWith(country.dial)) {
      if (!best || country.dial.length > best.dial.length) best = country;
    }
  }
  if (!best) return { country: DEFAULT_COUNTRY, national: normalized.replace(/^\+/, "") };
  return { country: best, national: normalized.slice(best.dial.length) };
}

export function PhoneField({
  id,
  value,
  onChange,
  required,
  autoFocus,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  autoFocus?: boolean;
}) {
  const { country, national } = useMemo(() => split(value), [value]);
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);

  // Liste déroulante faite main plutôt qu'un <select> natif : celui-ci affiche
  // forcément le texte complet de l'option choisie, or le champ fermé ne doit
  // porter que le drapeau et l'indicatif. Le nom du pays reste dans la liste
  // ouverte, où il sert à choisir.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={wrapper} className="relative">
      <div className="flex h-12 items-stretch gap-1 rounded-full border border-transparent bg-neutral-100 pl-1 pr-2 focus-within:border-brand-600 focus-within:bg-surface focus-within:ring-2 focus-within:ring-brand-100">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={`Indicatif du pays : ${country.name} ${country.dial}`}
          aria-expanded={open}
          aria-haspopup="listbox"
          className="flex flex-shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
        >
          <Flag iso={country.iso} />
          {country.dial}
          <ChevronDown size={14} strokeWidth={2.5} aria-hidden className="text-muted" />
        </button>
        <span aria-hidden className="my-2 w-px flex-shrink-0 bg-border" />
        <input
          id={id}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          autoFocus={autoFocus}
          required={required}
          value={national}
          // Le champ national ne retient que des chiffres : l'indicatif vit
          // dans le sélecteur, et un « + » saisi ici produirait un numéro à
          // deux indicatifs.
          onChange={(e) => onChange(`${country.dial}${e.target.value.replace(/\D/g, "")}`)}
          placeholder="77 123 45 67"
          className="h-full min-w-0 flex-1 bg-transparent px-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
        />
      </div>

      {open && (
        <ul
          role="listbox"
          aria-label="Choisir un pays"
          className="absolute left-0 top-14 z-20 max-h-64 w-72 max-w-[calc(100vw-3rem)] overflow-y-auto rounded-card border border-border bg-surface py-1 shadow-soft"
        >
          {COUNTRIES.map((c) => {
            const selected = c.iso === country.iso;
            return (
              <li key={c.iso}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(`${c.dial}${national}`);
                    setOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-ink transition-colors hover:bg-surface-soft"
                >
                  <Flag iso={c.iso} />
                  <span className="min-w-0 flex-1 truncate">{c.name}</span>
                  <span className="flex-shrink-0 font-semibold text-muted">{c.dial}</span>
                  {selected && <Check size={14} strokeWidth={2.5} className="flex-shrink-0 text-brand-600" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
