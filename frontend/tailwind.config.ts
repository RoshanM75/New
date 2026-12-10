import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        cotton: "#F9F7F2",
        ink: "#181816",
        parchment: "#F2EFE9",
        soga: "#8C4A27",
        indigo: "#1E3A5F",
      },
    },
  },
  plugins: [],
} satisfies Config;
