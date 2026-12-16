import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const read = (name) =>
  JSON.parse(readFileSync("film/" + name + ".json", "utf8"));
const takes = read("performances");
assert.equal(takes.length, 33);
const timeline = read("timeline"),
  checks = read("checks"),
  story = read("story");
for (const list of [timeline, checks, story]) assert.equal(list.length, 11);
for (const [i, film] of timeline.entries()) {
  const record = checks[i];
  assert.equal(record.id, "last-light-" + String(i).padStart(2, "0"));
  assert.equal(record.id, film.id);
  for (const chapter of [1, 2, 6]) {
    const take = takes.find((t) => t.film === film.id && t.chapter === chapter);
    assert.ok(take && take.samples > 14, film.id + " chapter " + chapter);
    assert.ok(take.motionCorrelation > 0.65 && take.motionCorrelation <= 1);
    assert.ok(take.meanMouthChange > 1);
    assert.equal(take.sha256, record.hashes.mp4);
  }
  assert.equal(record.frames, film.frames);
  assert.equal(story[i].world, film.world);
  assert.equal(story[i].title, film.title);
  assert.ok(
    record.seconds <= 120 && Math.abs(record.seconds - film.frames / 30) < 0.04,
  );
  assert.equal(film.events.length, 6);
  let cursor = 0;
  for (const [j, ev] of film.events.entries()) {
    assert.equal(ev.text, story[i].lines[j]);
    assert.equal(ev.start, cursor);
    assert.ok(ev.voice >= cursor && ev.voice + ev.samples / 800 <= ev.end);
    cursor = ev.end;
  }
  assert.equal(cursor, film.frames);
  for (const ext of ["mp4", "jpg", "vtt"]) {
    const bytes = readFileSync("public/films/" + film.id + "." + ext);
    assert.equal(
      createHash("sha256").update(bytes).digest("hex"),
      record.hashes[ext],
      film.id + "." + ext,
    );
  }
}
console.log(
  "Campaign files, measured timings and 33 character takes verified for eleven films.",
);
