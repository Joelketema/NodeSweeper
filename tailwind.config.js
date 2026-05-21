/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        background: "#08080a",
        foreground: "#f3f4f6",
        card: {
          DEFAULT: "#111115",
          foreground: "#f3f4f6",
        },
        popover: {
          DEFAULT: "#111115",
          foreground: "#f3f4f6",
        },
        primary: {
          DEFAULT: "#4f46e5",
          foreground: "#ffffff",
        },
        secondary: {
          DEFAULT: "#1d1d24",
          foreground: "#f3f4f6",
        },
        muted: {
          DEFAULT: "#18181b",
          foreground: "#a1a1aa",
        },
        accent: {
          DEFAULT: "#27272a",
          foreground: "#fafafa",
        },
        destructive: {
          DEFAULT: "#ef4444",
          foreground: "#ffffff",
        },
        border: "#1f1f29",
        input: "#1d1d24",
        ring: "#6366f1",
      },
      fontFamily: {
        sans: ["Geist", "Inter", "system-ui", "sans-serif"],
        mono: ["GeistMono", "Fira Code", "JetBrains Mono", "monospace"],
      },
      boxShadow: {
        glow: "0 0 15px rgba(99, 102, 241, 0.15)",
        "glow-red": "0 0 15px rgba(239, 68, 68, 0.15)",
        premium: "0 4px 30px rgba(0, 0, 0, 0.4)",
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
      },
    },
  },
  plugins: [],
}
