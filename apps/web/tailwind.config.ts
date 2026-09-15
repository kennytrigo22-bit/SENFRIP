import type { Config } from "tailwindcss";

// Charte graphique KatiKati — les deux couleurs du logo, chacune avec un rôle
// distinct plutôt qu'une qui écrase l'autre :
//
//   `brand`  = VERT #0B3C28 — la STRUCTURE. Navigation, liens, états actifs,
//              chapeaux de section, focus, panneaux. C'est le calme, et c'est
//              majoritaire en surface parce que la structure est partout.
//   `accent` = ORANGE #FE9F02 — l'ACTION. Boutons principaux, prix, badges,
//              compteurs, « Vendre ». C'est l'énergie, et c'est ce qui attire
//              l'œil précisément parce que ce n'est pas partout.
//
// Faire porter la structure par l'orange revenait à saturer l'écran : une
// couleur d'alerte utilisée partout ne signale plus rien. Le vert reprend
// donc le fond de scène, l'orange garde tout ce sur quoi on clique.
// Hanken Grotesk reste l'unique police.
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
        // Vert de la marque (#0B3C28) — structure. Très sombre, donc à
        // l'aise dans les deux sens : texte sur fond clair comme aplat sous
        // du blanc (12,4:1). Le 200 est la déclinaison claire du mot-logo
        // posé sur fond sombre.
        brand: {
          50: "#eaf3ee",
          100: "#cbe3d7",
          200: "#9ad4b8",
          300: "#5fa284", // texte vert sur fond sombre (6,2:1)
          400: "#2f7d57",
          500: "#14563a",
          600: "#0b3c28", // VERT DE MARQUE — liens, états actifs, aplats
          700: "#07291b",
          800: "#051d13",
          900: "#03120c",
        },
        // Orange de la marque (#FE9F02) — action. Le 500 est la couleur
        // exacte du logo ; les nuances sombres existent parce qu'un orange
        // clair ne peut être ni du texte ni un aplat sous du blanc (2,06:1
        // dans les deux sens). Les états d'erreur gardent leur propre rouge
        // (`danger`), jamais l'accent.
        //
        // Sur un aplat orange, le texte est `brand-900` (9,3:1) — la
        // bichromie du logo, et non du blanc (2,1:1).
        accent: {
          50: "#fff8ec",
          100: "#ffedcd",
          300: "#ffd28a",
          400: "#ffbe5c", // survol des aplats ; texte orange sur fond sombre
          500: "#fe9f02", // ORANGE DE MARQUE — aplats, boutons, mises en avant
          600: "#b45309", // texte et icônes orange sur fond clair (5,02:1)
          700: "#92400e", // sur fond teinté clair (6,2:1)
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
        // Le succès s'aligne sur le vert du logo plutôt que sur un vert
        // générique.
        success: "#14563a",
        // Les avertissements passent au rouge. L'ambre precedent etait devenu
        // presque indiscernable de l'orange de la marque, et un avertissement
        // qui ressemble a un element d'interface ordinaire n'avertit plus.
        // Le ton est volontairement plus SOMBRE que `danger` : l'avertissement
        // previent, l'erreur constate — les deux doivent rester distinguables.
        warning: {
          50: "#fef3f2",
          100: "#fee4e2",
          300: "#f97066", // avertissement sur fond sombre
          600: "#d92d20",
          700: "#b42318", // texte d'avertissement sur fond clair (6,6:1)
        },
        danger: "#f04438",
        // Pastilles de comptage (panier, messages, notifications). Un rouge à
        // part et non `danger` : celui-ci ne tient que 3,8:1 sous du blanc,
        // insuffisant pour du 10 px gras. Un ton propre évite aussi de faire
        // passer « 3 messages » pour une erreur dans le code.
        notify: "#d92d20",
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
