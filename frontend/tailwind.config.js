/** @type {import('tailwindcss').Config} */
module.exports = {
  blocklist: ["overline"],

  darkMode: ["class"],

  content: ["./src/**/*.{js,jsx,ts,tsx}", "./public/index.html"],

  theme: {
    extend: {
      fontFamily: {
        display: ['"Barlow Condensed"', "Tajawal", "sans-serif"],
        body: ["Tajawal", "sans-serif"],
        mono: ['"JetBrains Mono"', "monospace"],
      },

      colors: {
        // Backgrounds
        void: "var(--c-bg)",
        surface: "var(--c-surface)",
        "surface-elevated": "var(--c-surface-elevated)",

        // Cards
        card: "var(--c-card)",
        "card-hover": "var(--c-card-hover)",

        // Primary - Champagne Gold
        primary: "var(--c-primary)",
        "primary-hover": "var(--c-primary-hover)",
        "primary-dark": "var(--c-primary-dark)",
        "primary-soft": "var(--c-primary-soft)",

        // Secondary - Soft Cyan
        secondary: "var(--c-secondary)",
        "secondary-hover": "var(--c-secondary-hover)",
        "secondary-soft": "var(--c-secondary-soft)",

        // Text
        ink: "var(--c-heading)",
        ink2: "var(--c-text)",
        ink3: "var(--c-muted)",
        "ink-subtle": "var(--c-subtle)",

        // Borders
        line: "var(--c-border)",
        "line-strong": "var(--c-border-strong)",
        "line-primary": "var(--c-border-primary)",
        "line-secondary": "var(--c-border-secondary)",

        // Buttons and links
        btn: "var(--c-button)",
        link: "var(--c-link)",

        // Status
        rec: "#FF3B30",
      },

      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },

      boxShadow: {
        "luxury-sm": "var(--c-shadow-sm)",
        "luxury-md": "var(--c-shadow-md)",
        "luxury-lg": "var(--c-shadow-lg)",
        "primary-glow": "var(--c-shadow-primary)",
      },

      backgroundImage: {
        "luxury-gradient": "var(--c-gradient)",
        "gold-gradient": "var(--c-gradient-primary)",
      },

      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
      },

      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },

  plugins: [require("tailwindcss-animate")],
};
