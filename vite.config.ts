import { defineConfig } from "vite";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";

// Cache each reel and sidecar independently. A returning player should never
// get yesterday's video with today's cue times after a Pages deployment.
const versions: Record<string, string> = {};
for (const file of readdirSync("public/films").sort()) {
  if (!/\.(mp4|jpg|vtt)$/.test(file)) continue;
  versions[file] = createHash("sha256")
    .update(readFileSync("public/films/" + file))
    .digest("hex")
    .slice(0, 16);
}
export default defineConfig({
  define: { __FILM_REVISIONS__: JSON.stringify(versions) },
  base: "/physcis_game/",
  build: {
    rollupOptions: {
      input: { game: "index.html", screening: "screening.html" },
      output: { manualChunks: { space: ["three"] } },
    },
  },
});
