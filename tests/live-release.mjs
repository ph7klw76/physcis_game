// Check the exact published revision, including the byte ranges used for seeking.
// Run manually after a deployment, from a checkout of the published commit.
import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

const base = new URL(
  process.env.LIVE_URL || "https://ph7klw76.github.io/physcis_game/",
);
const sha =
  process.argv[2] ||
  execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
assert.ok(/^[0-9a-f]{40}$/.test(sha));
assert.ok(base.pathname.endsWith("/"));
const digest = (buffer) => createHash("sha256").update(buffer).digest("hex");
const read = (file) => JSON.parse(readFileSync(`film/${file}.json`, "utf8"));
const media = [...read("checks"), ...read("outcome-checks")];
assert.equal(media.length, 31);
const types = { mp4: "video/mp4", vtt: "text/vtt", jpg: "image/jpeg" };
const items = {};
for (const { id, hashes } of media)
  for (const ext of Object.keys(types)) {
    const path = "films/" + id + "." + ext;
    const sha256 = hashes[ext];
    assert.equal(digest(readFileSync("public/" + path)), sha256, path);
    items[path] = { type: types[ext], sha256 };
  }
assert.equal(Object.keys(items).length, 93);
let release;
for (let i = 0; i < 24; i++) {
  const response = await fetch(
    new URL(`release.json?verify=${sha}&attempt=${i}`, base),
    { signal: AbortSignal.timeout(30000) },
  );
  if (response.ok) release = await response.json();
  if (release?.revision === sha) break;
  await delay(5000);
}
assert.equal(release?.revision, sha, "Waiting for this revision on Pages");
for (const [path, item] of Object.entries(items))
  assert.equal(release.files[path], item.sha256, path);
for (const path of ["index.html", "screening.html", "student-guide.pdf"])
  assert.ok(release.files[path], path);
assert.equal(
  release.files["student-guide.pdf"],
  digest(readFileSync("public/student-guide.pdf")),
);

const files = Object.entries(release.files);
const verified = [];
async function check(path, sha256, attempt) {
  const item = items[path];
  const url = new URL(path === "index.html" ? "." : path, base);
  assert.equal(url.origin, base.origin);
  assert.ok(url.pathname.startsWith(base.pathname));
  if (item) url.searchParams.set("v", sha256.slice(0, 16));
  else if (attempt) url.searchParams.set("revision", sha);
  const response = await fetch(url, { signal: AbortSignal.timeout(120000) });
  assert.equal(response.status, 200, path);
  const type = response.headers.get("content-type")?.split(";")[0];
  if (item) assert.equal(type, item.type, path);
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.equal(digest(bytes), sha256, path);
  let seek = false;
  if (type === "video/mp4") {
    // Use a nonzero middle offset. Check the bytes as well as HTTP metadata.
    const start = Math.floor(bytes.length / 2),
      end = start + 2047;
    const partial = await fetch(url, {
      headers: { Range: `bytes=${start}-${end}` },
      signal: AbortSignal.timeout(30000),
    });
    assert.equal(partial.status, 206, path + " seek");
    assert.equal(
      partial.headers.get("content-range"),
      `bytes ${start}-${end}/${bytes.length}`,
      path,
    );
    assert.ok(
      bytes
        .subarray(start, end + 1)
        .equals(Buffer.from(await partial.arrayBuffer())),
      path,
    );
    seek = true;
  }
  verified.push({ path, sha256, bytes: bytes.length, type, seek, attempt });
}
async function worker() {
  while (files.length) {
    const [path, sha256] = files.shift();
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await check(path, sha256, attempt);
        break;
      } catch (e) {
        if (attempt === 2) throw e;
        await delay((attempt + 1) * 1600);
      }
    }
  }
}
await Promise.all([worker(), worker(), worker()]);
assert.equal(verified.filter((v) => v.seek).length, 31);
assert.equal(verified.length, Object.keys(release.files).length);
verified.sort((a, b) => a.path.localeCompare(b.path));
mkdirSync("test-results", { recursive: true });
writeFileSync(
  "test-results/release.json",
  JSON.stringify(
    {
      url: base.href,
      revision: sha,
      verifiedAt: new Date().toISOString(),
      verified,
    },
    null,
    2,
  ) + "\n",
);
console.log(
  `Verified revision ${sha}, ${verified.length} files, 31 complete MP4 transfers and 31 byte-range seeks.`,
);
