/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        background: "#0a0a0a",
        foreground: "#ffffff",
        card: {
          DEFAULT: "#121212",
          foreground: "#ffffff",
        },
        popover: {
          DEFAULT: "#121212",
          foreground: "#ffffff",
        },
        primary: {
          DEFAULT: "#ffffff",
          foreground: "#000000",
        },
        secondary: {
          DEFAULT: "#161616",
          foreground: "#ffffff",
        },
        muted: {
          DEFAULT: "#161616",
          foreground: "#888888",
        },
        accent: {
          DEFAULT: "#2a2a2a",
          foreground: "#ffffff",
        },
        destructive: {
          DEFAULT: "#ef4444",
          foreground: "#ffffff",
        },
        border: "#2a2a2a",
        input: "#161616",
        ring: "#ffffff",
      },
      fontFamily: {
        sans: ["Geist", "Inter", "system-ui", "sans-serif"],
        mono: ["GeistMono", "Fira Code", "JetBrains Mono", "monospace"],
      },
      boxShadow: {
        glow: "none",
        "glow-red": "none",
        premium: "none",
      },
      backgroundImage: {
        "gradient-radial": "none",
      },
    },
  },
  plugins: [],
}
