import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const paths = readdirSync("dist", { recursive: true, withFileTypes: true })
  .filter((p) => p.isFile())
  .map((p) => (p.parentPath + "/" + p.name).replaceAll("\\", "/").slice(5))
  .filter((p) => p !== "release.json");
const files = Object.fromEntries(
  paths.map((p) => [
    p,
    createHash("sha256")
      .update(readFileSync("dist/" + p))
      .digest("hex"),
  ]),
);
const report = {
  revision: process.env.GITHUB_SHA,
  time: new Date().toISOString(),
  node: process.version,
  checks: ["science", "synthetic pilot", "production build", "browser"],
  files,
};
writeFileSync("dist/release.json", JSON.stringify(report, null, 2));
