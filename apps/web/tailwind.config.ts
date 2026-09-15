import type { Config } from "tailwindcss";

// Charte graphique KatiKati — reprise du logo, l'orange en couleur dominante :
// `brand` (orange profond) porte toute la structure — navigation, CTA, états
// actifs, titres — et `accent` (orange vif) les mises en avant, badges et
// compteurs. Les deux échelles sont de la même famille : la profonde sert au
// TEXTE et aux aplats à texte blanc, la vive uniquement aux APLATS.
//
// Le vert du logo n'a pas disparu, il est devenu délibérément rare : `leaf`
// ne sert qu'au second « Kati » du mot-logo et aux états de succès/validation,
// là où le vert veut dire quelque chose. C'est ce qui lui rend sa valeur de
// signal — un vert partout ne signalerait plus rien.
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
        // Orange de la marque — `brand.400` EST la couleur du logo (#FE9F02).
        // Les nuances plus sombres de la même teinte servent au texte et aux
        // aplats à texte blanc : un orange clair ne peut pas tenir ces rôles
        // (2,06:1 sur blanc, dans les deux sens), c'est une contrainte
        // physique et non un choix de goût. La 600 est la nuance pivot :
        // 5,02:1 en texte sur fond clair ET en aplat sous du blanc.
        brand: {
          50: "#fff8ec",
          100: "#ffedcd",
          200: "#ffdb9b",
          300: "#ffc55f", // texte orange sur fond sombre (11,9:1)
          400: "#fe9f02", // ORANGE DE MARQUE — aplats, mises en avant, mot-logo
          500: "#d97f06",
          600: "#b45309", // texte, icônes et boutons pleins (5,02:1)
          700: "#92400e",
          800: "#78350f",
          900: "#4a2409",
        },
        // Même famille, réservée aux mises en avant : badges, compteurs,
        // boutons « énergie ». Le 500 est l'orange exact du logo. Les états
        // d'erreur gardent leur propre rouge (`danger`), jamais l'accent.
        //
        // Contraste : le 500 est une couleur d'APLAT, jamais de texte ni
        // d'icône sur fond clair. Sur un aplat orange, le texte est
        // `brand-900` (6,6:1) et jamais blanc (2,1:1).
        accent: {
          50: "#fff8ec",
          100: "#ffedcd",
          400: "#ffbe5c", // texte orange sur fond sombre (10,1:1)
          500: "#fe9f02", // ORANGE DE MARQUE — aplats uniquement
          600: "#b45309", // texte et icônes sur fond clair (5,02:1)
          700: "#92400e", // sur fond teinté clair (6,2:1)
        },
        // Vert de la marque (#0B3C28) — volontairement rare : mot-logo et
        // états de succès/validation uniquement. Le 200 est la déclinaison
        // claire utilisée quand le mot-logo est posé sur un fond sombre, pour
        // que la bichromie du logo tienne partout au lieu de virer au blanc.
        leaf: {
          50: "#eaf3ee",
          100: "#cbe3d7",
          200: "#9ad4b8",
          300: "#5fa284",
          500: "#14563a",
          600: "#0b3c28", // VERT DE MARQUE
          700: "#07291b",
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
        // Le vert de succès s'aligne sur celui du logo plutôt que sur un
        // vert générique : c'est l'un des rares endroits où le vert parle.
        success: "#14563a",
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
        pop: "0 12px 32px -8px rgb(254 159 2 / 0.35)",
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
