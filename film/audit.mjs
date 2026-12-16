import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const read = (name) =>
  JSON.parse(readFileSync("film/" + name + ".json", "utf8"));
const alignment = read("alignment");
const edits = read("voice-edits");
assert.equal(Object.keys(alignment).length, 119);
assert.equal(Object.keys(edits).length, 43);
for (const [id, line] of Object.entries(alignment)) {
  assert.equal(line.edges[0], 0, id);
  assert.equal(line.edges.at(-1), line.samples, id);
  assert.equal(line.edges.length, line.text.split(/\s+/).length + 1, id);
  assert.ok(
    line.edges.every(
      (n, k) => Number.isInteger(n) && (!k || n > line.edges[k - 1]),
    ),
    id,
  );
  if (id.endsWith("-clear") || /^\d\d-[068]$/.test(id)) {
    assert.ok(id in edits, id);
    const voice = readFileSync("film/voices/" + id + ".wav");
    assert.equal(voice.length, 44 + 2 * line.samples, id);
    assert.equal(
      createHash("sha256").update(voice).digest("hex"),
      line.sha256,
      id,
    );
  }
}
function checkCaptions(id, duration) {
  const vtt = readFileSync("public/films/" + id + ".vtt", "utf8");
  const [head, ...entries] = vtt.trim().split(/\n\n+/);
  assert.equal(head, "WEBVTT");
  let last = 0;
  return entries.map((entry) => {
    const [stamp, ...text] = entry.split("\n");
    assert.ok(
      text.length && text.length <= 2 && text.every((l) => l.length <= 42),
      id + " " + entry,
    );
    const [start, end] = stamp.split(" --> ").map((s) => {
      assert.match(s, /^\d\d:\d\d:\d\d\.\d{3}$/);
      const [h, m, s2] = s.split(":").map(Number);
      return 3600 * h + 60 * m + s2;
    });
    assert.ok(last <= start && start < end && end < duration, id + " " + stamp);
    last = end;
    return { start, end, body: text.join(" ") };
  });
}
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
  const cues = checkCaptions(film.id, record.seconds);
  assert.equal(cues.length, record.cues);
  let cursor = 0;
  for (const [j, ev] of film.events.entries()) {
    assert.equal(ev.role, story[i].speakers[j]);
    assert.equal(ev.slot, story[i].order[j]);
    assert.equal(ev.text, story[i].lines[j]);
    const line = alignment[String(i).padStart(2, "0") + "-" + ev.slot];
    assert.equal(line.text, ev.text);
    assert.equal(line.samples, ev.samples);
    const at = ev.voice / 30,
      until = at + ev.samples / 24000;
    const spoken = cues.filter(
      (c) => c.start >= at - 0.001 && c.end <= until + 0.001,
    );
    assert.ok(Math.abs(spoken.at(0)?.start - at) < 0.001);
    assert.ok(Math.abs(spoken.at(-1)?.end - until) < 0.001);
    assert.equal(
      spoken.map((c) => c.body).join(" "),
      "[" + ev.role + "] " + ev.text,
    );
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
  assert.ok(
    record.audioCorrelation > 0.94 &&
      record.LUFS > -20 &&
      record.LUFS < -14 &&
      record.dBTP < -0.9,
  );
  for (const ext of ["mp4", "jpg", "vtt"]) {
    const bytes = readFileSync("public/films/" + record.id + "." + ext);
    assert.equal(
      createHash("sha256").update(bytes).digest("hex"),
      record.hashes[ext],
    );
    if (ext === "vtt") {
      const file = bytes.toString();
      const cues = checkCaptions(record.id, record.seconds);
      assert.equal(cues.length, record.cues);
      const expected = endings[i][clear ? 1 : 2];
      assert.equal(alignment[record.id].text, expected);
      const dialogue = cues.filter(
        (c) =>
          !["[Rain falls]", "[Three notes]", "[Elias exhales]"].includes(
            c.body,
          ),
      );
      assert.ok(
        Math.abs(
          dialogue.at(-1).end -
            (record.id === "end-04-clear" ? cues[0] : dialogue[0]).start -
            alignment[record.id].samples / 24000,
        ) < 0.0011,
      );
      const spoken = file
        .replace(
          /WEBVTT|[\d:.]+ --> [\d:.]+|\[Rain falls\]|\[Three notes\]|\[Elias exhales\]/g,
          "",
        )
        .trim()
        .replace(/\s+/g, " ");
      assert.equal(
        spoken,
        "[" + record.speaker + "] " + endings[i][clear ? 1 : 2],
      );
    }
  }
}
// Decode-derived cadence measurements are bound to the actual published bytes.
// This detects stale checks after a re-encode. It does not assess aesthetics.
const shotChecks = read("shot-checks");
const camera = read("reels");
const used = new Set();
const motion = read("continuity");
const prior = read("continuity-before");
assert.equal(motion.length, 31);
assert.equal(prior.length, 31);
assert.equal(shotChecks.length, 31);
for (const [i, record] of [...checks, ...results].entries()) {
  const print = shotChecks[i];
  assert.equal(print.id, record.id);
  assert.equal(print.sha256, record.hashes.mp4);
  assert.ok(print.poster > 0.95 && print.poster <= 1);
  let end = 0,
    cast = 0;
  for (const {
    shot,
    roll,
    at,
    frames,
    first,
    last,
    samples,
    match,
    omitted = [],
    window,
  } of print.shots) {
    assert.ok(roll in camera && !used.has(roll), roll);
    used.add(roll);
    if (roll.startsWith("cast-")) cast++;
    assert.ok(at >= end && (i < 11 || at === end), shot);
    end = at + frames;
    assert.ok(first >= 0 && last > first && last < camera[roll].frames, shot);
    assert.ok(samples >= 5 && match > 0.9 && match <= 1, shot);
    for (const frame of omitted)
      assert.ok(Number.isInteger(frame) && frame > first && frame < last, shot);
    if (window) {
      const [x, y, units] = window;
      assert.ok(
        x >= 0 &&
          y >= 0 &&
          units > 0 &&
          x + units * 16 <= 1920 &&
          y + units * 9 <= 1080,
        shot,
      );
    }
  }
  assert.equal(end, record.frames);
  assert.equal(cast, i < 11 ? 4 : 0);
  const m = motion[i];
  assert.equal(m.id, record.id);
  assert.equal(prior[i].id, record.id);
  assert.equal(m.sha256, record.hashes.mp4, record.id);
  assert.notEqual(m.sha256, prior[i].sha256, record.id);
  assert.equal(m.frames, record.frames);
  assert.equal(m.hz, i < 11 ? 30 : 24);
  assert.equal(record.decodedSamples24k, (m.frames * 24000) / m.hz, record.id);
  assert.equal(m.internalBlack, 0, record.id);
  assert.equal(m.impulses, 0, record.id);
  assert.ok(m.pairs > 0.4 * m.frames && m.pairs < m.frames, record.id);
  assert.ok(m.isolated >= 0 && m.isolated / m.pairs < 0.01, record.id);
}
assert.equal(used.size, Object.keys(camera).length);
console.log(used.size, "separate camera shots verified against release files.");
console.log(
  "Campaign files, measured timings and 44 character takes verified for eleven films and 20 outcome clips.",
);
