"use client";

import { useMemo } from "react";
import { ChevronDown } from "lucide-react";

// Indicatif + drapeau, puis le numéro national. L'application vise d'abord le
// Sénégal mais a vocation à s'ouvrir à d'autres pays : l'indicatif est donc
// choisi par l'utilisateur et non codé en dur dans le champ.
//
// `iso` sert de valeur au <select> plutôt que l'indicatif : +1 couvre à la
// fois le Canada et les États-Unis, deux entrées distinctes que l'indicatif
// seul ne saurait pas départager.
//
// Note : les drapeaux sont des emojis « indicateurs régionaux ». Android, iOS
// et macOS les dessinent ; Windows affiche les deux lettres du pays à la
// place. C'est dégradé mais lisible, et cela évite d'embarquer un jeu
// d'icônes pour un champ de formulaire.
export interface Country {
  iso: string;
  name: string;
  dial: string;
  flag: string;
}

export const COUNTRIES: Country[] = [
  { iso: "SN", name: "Sénégal", dial: "+221", flag: "🇸🇳" },
  { iso: "CI", name: "Côte d'Ivoire", dial: "+225", flag: "🇨🇮" },
  { iso: "ML", name: "Mali", dial: "+223", flag: "🇲🇱" },
  { iso: "BF", name: "Burkina Faso", dial: "+226", flag: "🇧🇫" },
  { iso: "GN", name: "Guinée", dial: "+224", flag: "🇬🇳" },
  { iso: "GW", name: "Guinée-Bissau", dial: "+245", flag: "🇬🇼" },
  { iso: "GM", name: "Gambie", dial: "+220", flag: "🇬🇲" },
  { iso: "MR", name: "Mauritanie", dial: "+222", flag: "🇲🇷" },
  { iso: "CV", name: "Cap-Vert", dial: "+238", flag: "🇨🇻" },
  { iso: "BJ", name: "Bénin", dial: "+229", flag: "🇧🇯" },
  { iso: "TG", name: "Togo", dial: "+228", flag: "🇹🇬" },
  { iso: "NE", name: "Niger", dial: "+227", flag: "🇳🇪" },
  { iso: "CM", name: "Cameroun", dial: "+237", flag: "🇨🇲" },
  { iso: "GA", name: "Gabon", dial: "+241", flag: "🇬🇦" },
  { iso: "CG", name: "Congo", dial: "+242", flag: "🇨🇬" },
  { iso: "CD", name: "RD Congo", dial: "+243", flag: "🇨🇩" },
  { iso: "MA", name: "Maroc", dial: "+212", flag: "🇲🇦" },
  { iso: "DZ", name: "Algérie", dial: "+213", flag: "🇩🇿" },
  { iso: "TN", name: "Tunisie", dial: "+216", flag: "🇹🇳" },
  { iso: "FR", name: "France", dial: "+33", flag: "🇫🇷" },
  { iso: "BE", name: "Belgique", dial: "+32", flag: "🇧🇪" },
  { iso: "ES", name: "Espagne", dial: "+34", flag: "🇪🇸" },
  { iso: "IT", name: "Italie", dial: "+39", flag: "🇮🇹" },
  { iso: "GB", name: "Royaume-Uni", dial: "+44", flag: "🇬🇧" },
  { iso: "US", name: "États-Unis", dial: "+1", flag: "🇺🇸" },
  { iso: "CA", name: "Canada", dial: "+1", flag: "🇨🇦" },
];

export const DEFAULT_COUNTRY = COUNTRIES[0];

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

  return (
    <div className="flex h-12 items-stretch gap-1 rounded-full border border-transparent bg-neutral-100 pl-1 pr-2 focus-within:border-brand-600 focus-within:bg-surface focus-within:ring-2 focus-within:ring-brand-100">
      <div className="relative flex flex-shrink-0 items-center">
        <select
          aria-label="Indicatif du pays"
          value={country.iso}
          onChange={(e) => {
            const next = COUNTRIES.find((c) => c.iso === e.target.value) ?? DEFAULT_COUNTRY;
            onChange(`${next.dial}${national}`);
          }}
          className="h-full cursor-pointer appearance-none rounded-full bg-transparent py-0 pl-3 pr-6 text-sm font-semibold text-neutral-900 focus:outline-none"
        >
          {COUNTRIES.map((c) => (
            <option key={c.iso} value={c.iso}>
              {c.flag} {c.dial} · {c.name}
            </option>
          ))}
        </select>
        <ChevronDown
          size={14}
          strokeWidth={2.5}
          aria-hidden
          className="pointer-events-none absolute right-1.5 text-muted"
        />
      </div>
      <span aria-hidden className="my-2 w-px flex-shrink-0 bg-border" />
      <input
        id={id}
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        autoFocus={autoFocus}
        required={required}
        value={national}
        // Le champ national ne retient que des chiffres : l'indicatif vit dans
        // le sélecteur, et un « + » saisi ici produirait un numéro à deux
        // indicatifs.
        onChange={(e) => onChange(`${country.dial}${e.target.value.replace(/\D/g, "")}`)}
        placeholder="77 123 45 67"
        className="h-full min-w-0 flex-1 bg-transparent px-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
      />
    </div>
  );
}
