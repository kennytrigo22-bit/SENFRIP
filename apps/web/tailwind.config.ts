import type { Config } from "tailwindcss";

// Charte graphique SENFRIP v2 (dérivée de la maquette Stitch) — direction
// "boutique moderne minimaliste" : Hanken Grotesk (unique police), fond
// blanc-menthe/anthracite selon le thème, émeraude en couleur principale.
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
        brand: {
          50: "#eef6ed",
          100: "#d1f0e0",
          200: "#a3e1c2",
          300: "#6ecfa0",
          400: "#3dbb85",
          500: "#00a86b", // primary-container
          600: "#006d43", // couleur principale (CTA, icônes actives)
          700: "#005232",
          800: "#00331d",
          900: "#002111",
        },
        accent: {
          50: "#fff2f1",
          100: "#ffdad6", // error-container
          400: "#ff6a5f",
          500: "#f04438", // status-error — badges/compteurs
          600: "#ba1a1a",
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
        pop: "0 12px 32px -8px rgb(0 168 107 / 0.35)",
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
