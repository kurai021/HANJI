import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  site: "https://kurai021.github.io",
  base: "/HANJI",
  output: "static",
  devToolbar: { enabled: false },
  vite: {
    plugins: [tailwindcss()]
  }
});
