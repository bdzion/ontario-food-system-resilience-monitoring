import { defineConfig } from "vitest/config";

// base "./" keeps every asset URL relative, so the same build works at the
// site root and under a GitHub Pages project path such as /ontario-food-lab/.
// Routes use the URL hash, so a reload never asks the server for a missing path.
export default defineConfig({
  base: "./",
  publicDir: "public",
  build: { outDir: "dist", sourcemap: false, assetsInlineLimit: 0 },
  test: { environment: "node", include: ["tests/unit/**/*.test.ts"] },
});
