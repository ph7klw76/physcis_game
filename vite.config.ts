import { defineConfig } from "vite";
export default defineConfig({
  base: "/physcis_game/",
  build: { rollupOptions: { output: { manualChunks: { space: ["three"] } } } },
});
