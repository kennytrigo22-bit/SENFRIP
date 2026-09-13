import type { Config } from "tailwindcss";

// Charte graphique KatiKati — reprise du logo : vert forêt profond en couleur
// principale (structure, CTA, icônes actives) et orange vif en accent
// (badges, compteurs, mises en avant), sur un fond crème très clair.
// Hanken Grotesk reste l'unique police.
// Les tokens sémantiques (bg/surface/ink/...) sont des variables CSS définies
// dans globals.css pour piloter le mode sombre/clair sans dupliquer les
// classes dans chaque composant.
const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        bg: "rgb(var(--color-bg) / <alpha-value>)",
        surface: "rgb(var(--color-surface) / <alpha-value>)",
        "surface-soft": "rgb(var(--color-surface-soft) / <alpha-value>)",
        ink: "rgb(var(--color-ink) / <alpha-value>)",
        muted: "rgb(var(--color-muted) / <alpha-value>)",
        border: "rgb(var(--color-border) / <alpha-value>)",
        // Vert forêt du logo — structure et actions principales.
        brand: {
          50: "#eaf3ee",
          100: "#cde4d7",
          200: "#9cc8b1",
          300: "#63a785",
          400: "#33845f",
          500: "#1a5c40",
          600: "#14432f", // couleur principale (CTA, icônes actives) — vert du logo
          700: "#0f3324",
          800: "#0a2418",
          900: "#06170f",
        },
        // Orange du logo — badges, compteurs, mises en avant. Les états
        // d'erreur gardent leur propre rouge (`danger`), jamais l'accent.
        //
        // Contraste : l'orange vif (500) est une couleur d'APLAT. En TEXTE sur
        // fond clair il plafonne à 2,8:1, sous le seuil WCAG AA — utiliser
        // alors `accent-700` (5,2:1 sur blanc). Sur un aplat orange, le texte
        // doit être vert foncé (`brand-900`, 6:1) plutôt que blanc (2,8:1) —
        // ce qui rejoue au passage la bichromie du logo.
        accent: {
          50: "#fff4ea",
          100: "#ffe3c7",
          400: "#ff9a3d", // texte orange sur fond sombre (8:1)
          500: "#f97316", // orange principal du logo — aplats uniquement
          600: "#e25c05", // aplats au survol / gros titres sur fond clair
          700: "#b84a00", // texte orange sur fond clair (accessible)
        },
        // Conservé pour compat (badges/anciens usages) — alias sur les tokens
        // sémantiques ci-dessus plutôt qu'une palette figée.
        neutral: {
          50: "rgb(var(--color-surface-soft) / <alpha-value>)",
          100: "rgb(var(--color-surface-soft) / <alpha-value>)",
          200: "rgb(var(--color-border) / <alpha-value>)",
          300: "rgb(var(--color-border) / <alpha-value>)",
          400: "rgb(var(--color-muted) / <alpha-value>)",
          500: "rgb(var(--color-muted) / <alpha-value>)",
          600: "rgb(var(--color-muted) / <alpha-value>)",
          700: "rgb(var(--color-ink) / <alpha-value>)",
          800: "rgb(var(--color-ink) / <alpha-value>)",
          900: "rgb(var(--color-ink) / <alpha-value>)",
        },
        success: "#12b76a",
        warning: "#f79009",
        danger: "#f04438",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        heading: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      borderRadius: {
        card: "0.75rem",
      },
      boxShadow: {
        soft: "0 2px 4px rgb(0 0 0 / 0.05)",
        // Halo orange au survol des cartes — l'énergie de la marque.
        pop: "0 12px 32px -8px rgb(249 115 22 / 0.3)",
      },
      keyframes: {
        float: {
          "0%, 100%": { transform: "translateY(0) rotate(0deg)" },
          "50%": { transform: "translateY(-14px) rotate(4deg)" },
        },
        "float-slow": {
          "0%, 100%": { transform: "translateY(0) scale(1)" },
          "50%": { transform: "translateY(10px) scale(1.04)" },
        },
      },
      animation: {
        float: "float 7s ease-in-out infinite",
        "float-slow": "float-slow 9s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
