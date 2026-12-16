import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const read = (name) =>
  JSON.parse(readFileSync("film/" + name + ".json", "utf8"));
const takes = read("performances");
assert.equal(takes.length, 44);
const timeline = read("timeline"),
  checks = read("checks"),
  story = read("story");
for (const list of [timeline, checks, story]) assert.equal(list.length, 11);
for (const [i, film] of timeline.entries()) {
  const record = checks[i];
  assert.equal(record.id, "last-light-" + String(i).padStart(2, "0"));
  assert.equal(record.id, film.id);
  assert.deepEqual([...story[i].order].sort(), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  for (const slot of [0, 1, 5, 6]) {
    const chapter = story[i].order.indexOf(slot) + 1;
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
  assert.equal(film.events.length, 9);
  let cursor = 0;
  for (const [j, ev] of film.events.entries()) {
    assert.equal(ev.role, story[i].speakers[j]);
    assert.equal(ev.slot, story[i].order[j]);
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
const results = read("outcome-checks");
const endings = read("endings");
assert.equal(results.length, 20);
assert.equal(endings.length, 10);
for (const [index, record] of results.entries()) {
  const clear = index % 2 === 1;
  const i = Math.floor(index / 2);
  assert.equal(
    record.id,
    "end-" + String(i + 1).padStart(2, "0") + (clear ? "-clear" : "-hold"),
  );
  assert.ok(record.frames >= 72 && record.frames <= 24 * 120);
  assert.ok(Math.abs(record.seconds - record.frames / 24) < 0.001);
  for (const ext of ["mp4", "vtt"]) {
    const bytes = readFileSync("public/films/" + record.id + "." + ext);
    assert.equal(
      createHash("sha256").update(bytes).digest("hex"),
      record.hashes[ext],
    );
    if (ext === "vtt")
      assert.ok(
        bytes
          .toString()
          .includes("[" + record.speaker + "] " + endings[i][clear ? 1 : 2]),
      );
  }
}
console.log(
  "Campaign files, measured timings and 44 character takes verified for eleven films and 20 outcome clips.",
);
