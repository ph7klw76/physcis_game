// Build the same screening room as a single, portable page. The video files
// stay separate for seeking, and an accompanying track is still downloadable.
import { build } from "vite";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

const where = "../finish/portable";
mkdirSync(where, { recursive: true });
const tracks = {},
  revisions = {};
const data = ["checks", "outcome-checks"].flatMap((name) =>
  JSON.parse(readFileSync("film/" + name + ".json", "utf8")),
);
for (const { id, hashes } of data) {
  for (const [ext, sha] of Object.entries(hashes)) {
    const name = id + "." + ext;
    const raw = readFileSync("public/films/" + name);
    assert.equal(createHash("sha256").update(raw).digest("hex"), sha, name);
    revisions[name] = sha.slice(0, 16);
    if (ext === "vtt")
      tracks[id] =
        "data:text/vtt;charset=utf-8;base64," + raw.toString("base64");
  }
}
assert.equal(Object.keys(tracks).length, 31);
assert.equal(Object.keys(revisions).length, 93);
const { output } = await build({
  configFile: false,
  base: "./",
  define: {
    __FILM_REVISIONS__: JSON.stringify(revisions),
    __INLINE_TRACKS__: JSON.stringify(tracks),
  },
  build: {
    write: false,
    copyPublicDir: false,
    modulePreload: false,
    assetsInlineLimit: 250000,
    rollupOptions: {
      input: "screening.html",
      output: { inlineDynamicImports: true },
    },
  },
});
const html = output.find((o) => o.fileName === "screening.html").source;
const script = output.filter((o) => o.type === "chunk");
const styles = output.filter((o) => o.fileName.endsWith(".css"));
assert.equal(script.length, 1);
assert.equal(script[0].imports.length, 0);
assert.equal(styles.length, 1);
const local = html
  .replace(
    /<script[^>]*src="[^"]+"[^>]*><\/script>/,
    () =>
      '<script type="module">' +
      script[0].code.replaceAll(/<\/script/gi, "<\\/script") +
      "</script>",
  )
  .replace(
    /<link rel="stylesheet"[^>]+>/,
    () => "<style>" + styles[0].source + "</style>",
  );
assert(!local.includes("./assets/"));
assert(local.includes("data:text/vtt"));
writeFileSync(where + "/screening.html", local);
console.log("Portable screening room written to", where);
