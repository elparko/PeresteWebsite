import type { Config } from "tailwindcss";

/**
 * Pereste Health brand tokens.
 *
 * The brand is the lighthouse mark — deep navy and teal, with an indigo
 * mid-tone — over clean white and a cool light-gray wash. Typeface is the
 * native platform sans stack throughout (SF Pro on Apple platforms, system UI
 * elsewhere), reserving monospace strictly for code and glyph canvases.
 *
 *   ink          deep navy — primary text and dark sections (logo navy)
 *   indigo       brand blue mid-tone — the wordmark color, secondary accent
 *   surface      clean white
 *   subtle       cool light-gray wash for alternating sections
 *   muted        cool slate-gray for secondary text
 *   line         faint cool hairline border
 *   accent       teal — primary accent (the beam / path color)
 *   accent-soft  pale teal wash for chips, hovers, gradient glows
 *   teal-light   lighter teal, for gradients and highlights
 *   teal-pale    palest teal, for beams and soft fills
 */
const config: Config = {
  content: ["./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}"],
  theme: {
    extend: {
      colors: {
        brand: {
          ink: "#232C54",
          navy: "#232C54",
          indigo: "#3F518F",
          surface: "#FFFFFF",
          subtle: "#F1F4F7",
          muted: "#5A6472",
          line: "#E3E8EF",
          accent: "#0F9BA8",
          "accent-text": "#0A6F79",
          "accent-soft": "#E6F4F6",
          "teal-light": "#4FC3D0",
          "teal-pale": "#8CCFDB",
        },
      },
      fontFamily: {
        sans: [
          '"Pereste Sans"',
          "-apple-system",
          "BlinkMacSystemFont",
          '"SF Pro Display"',
          '"SF Pro Text"',
          "system-ui",
          '"Segoe UI"',
          "sans-serif",
        ],
        display: [
          '"Pereste Sans"',
          "-apple-system",
          "BlinkMacSystemFont",
          '"SF Pro Display"',
          '"SF Pro Text"',
          "system-ui",
          '"Segoe UI"',
          "sans-serif",
        ],
        mono: ["ui-monospace", '"SF Mono"', "Menlo", "monospace"],
        serif: [
          '"Pereste Sans"',
          "-apple-system",
          "BlinkMacSystemFont",
          '"SF Pro Display"',
          '"SF Pro Text"',
          "system-ui",
          '"Segoe UI"',
          "sans-serif",
        ],
      },
      letterSpacing: {
        "tight-2": "-0.02em",
        "tight-3": "-0.03em",
        "wide-3": "0.18em",
        "wide-4": "0.24em",
      },
      maxWidth: {
        prose: "60ch",
        page: "76rem",
      },
    },
  },
  plugins: [],
};

export default config;
