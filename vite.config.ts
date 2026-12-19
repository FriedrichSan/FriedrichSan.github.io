import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

import { syncMinimalPapers } from "./scripts/minimalPapers"

syncMinimalPapers(path.resolve(__dirname, "public/minimal.html"))

export default defineConfig({
  base: '/',
  plugins: [react()],
  server: {
    port: 3000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
