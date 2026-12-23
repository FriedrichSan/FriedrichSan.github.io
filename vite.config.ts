import { createHash } from "node:crypto"
import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

import { syncMinimalPapers } from "./scripts/minimalPapers"

const minimalHtml = syncMinimalPapers(path.resolve(__dirname, "public/minimal.html"))
// A new homepage should never link to a cached copy of an older bibliography.
const minimalVersion = createHash("sha256").update(minimalHtml).digest("hex").slice(0, 12)

export default defineConfig({
  base: '/',
  define: {
    'import.meta.env.VITE_MINIMAL_URL': JSON.stringify(`/minimal.html?v=${minimalVersion}`),
  },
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
