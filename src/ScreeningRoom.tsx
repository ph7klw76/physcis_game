import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Play,
  Subtitles,
  ListVideo,
} from "lucide-react";
import { FilmScreen } from "./FilmScreen";
import { filmUrl } from "./filmUrls";
import films from "../film/timeline.json";
import endings from "../film/endings.json";
import outcomes from "../film/outcome-checks.json";
import "./campaign.css";
import "./screening.css";

const game =
  location.protocol === "file:"
    ? "https://ph7klw76.github.io/physcis_game/"
    : "./";
const number = (n: number) => String(n).padStart(2, "0");
const time = (s: number) =>
  Math.floor(s / 60) + ":" + number(Math.floor(s % 60));
const labels = ["Briefing", "On hold", "Cleared"];
// Each deep link is a clip ID. This page has no game state, answer key,
// local storage or access to the learner's progress.
const list = films.flatMap((film, i) => {
  const main = {
    id: film.id,
    i,
    variant: 0,
    title: film.title,
    seconds: film.frames / 30,
  };
  if (i === 0) return [main];
  return [
    main,
    ...[1, 2].map((variant) => {
      const id = "end-" + number(i) + (variant === 1 ? "-hold" : "-clear");
      const outcome = outcomes.find((clip) => clip.id === id)!;
      return {
        id,
        i,
        variant,
        title: variant === 1 ? film.title : endings[i - 1][0],
        seconds: outcome.frames / 24,
      };
    }),
  ];
});
const locationIndex = () =>
  Math.max(
    0,
    list.findIndex((x) => "#" + x.id === location.hash),
  );

function ScreeningRoom() {
  const [index, select] = useState(locationIndex);
  const [continuous, queue] = useState(false);
  const [sequence, setSequence] = useState("all");
  const settings = useRef<{
    volume: number;
    muted: boolean;
    rate: number;
    captions?: TextTrackMode;
  } | null>(null);
  const [failure, fail] = useState(false);
  const [requested, request] = useState(false);
  const [blocked, block] = useState(false);
  const player = useRef<HTMLVideoElement>(null);
  const top = useRef<HTMLHeadingElement>(null);
  const playlist = useRef<HTMLElement>(null);
  const clip = list[index];
  const { i, id, variant } = clip;
  const included = (k: number) =>
    !continuous ||
    sequence === "all" ||
    list[k].variant === 0 ||
    (sequence === "story" && list[k].variant === 2);
  const following = list.findIndex((_, k) => k > index && included(k));
  let preceding = index - 1;
  while (preceding >= 0 && !included(preceding)) preceding--;
  const episode = films[i];
  const kind = i ? labels[variant] : "Prologue";
  const title = kind + " · " + clip.title;
  const result = outcomes.find((r) => r.id === id);

  useEffect(() => {
    const returnToFilm = () => {
      queue(false);
      request(false);
      fail(false);
      block(false);
      select(locationIndex());
    };
    window.addEventListener("popstate", returnToFilm);
    return () => window.removeEventListener("popstate", returnToFilm);
  }, []);

  useEffect(() => {
    document.title = title + " · Last Light";
    const navigation = playlist.current;
    const current = navigation?.querySelector<HTMLElement>(
      '[aria-current="page"]',
    );
    if (current && navigation) {
      const row = current.getBoundingClientRect();
      const frame = navigation.getBoundingClientRect();
      if (row.top < frame.top || row.bottom > frame.bottom)
        navigation.scrollTop +=
          row.top - frame.top - (frame.height - row.height) / 2;
    }
    const v = player.current!;
    if (
      matchMedia("(max-height: 540px) and (orientation: landscape)").matches
    ) {
      v.parentElement?.scrollIntoView({ block: "center" });
    } else if (requested) {
      v.parentElement?.scrollIntoView({ block: "nearest" });
    }
    let active = true;
    // Retain this viewer's volume, captions and speed through cuts, including
    // automatic advances. These choices stay in memory only.
    const saved = settings.current;
    if (saved) {
      v.muted = saved.muted;
      v.volume = saved.volume;
      v.defaultPlaybackRate = saved.rate;
      v.playbackRate = saved.rate;
      if (v.textTracks[0] && saved.captions)
        v.textTracks[0].mode = saved.captions;
    }
    if (requested)
      void v.play().catch((err: unknown) => {
        if (
          active &&
          err instanceof DOMException &&
          err.name === "NotAllowedError"
        )
          block(true);
      });
    return () => {
      active = false;
      settings.current = {
        volume: v.volume,
        muted: v.muted,
        rate: v.playbackRate,
        captions: v.textTracks[0]?.mode,
      };
      v.pause();
      v.removeAttribute("src");
      v.load();
    };
  }, [id, title]);

  function open(k: number, next = false) {
    if (k < 0 || k >= list.length) return;
    if (k === index) {
      const video = player.current!;
      if (failure) {
        fail(false);
        video.load();
      }
      video.currentTime = 0;
      void video.play().catch(() => block(true));
    } else {
      const hash = "#" + list[k].id;
      if (next) history.replaceState(null, "", hash);
      else history.pushState(null, "", hash);
      fail(false);
      block(false);
      request(true);
      select(k);
    }
    if (!next) {
      top.current?.focus({ preventScroll: true });
      top.current?.scrollIntoView({ block: "nearest" });
    }
  }

  function cue(seconds: number) {
    const video = player.current!;
    video.currentTime = seconds;
    video.focus();
    video.scrollIntoView({ block: "nearest" });
    void video.play().catch(() => block(true));
  }
  const groups = list.filter((r) => r.i === i);
  return (
    <>
      <header className="screenBar">
        <a href={game}>
          <img alt="" width="33" height="33" src="./orbit.svg" /> The Unknown
          Universe
        </a>
        <a href={game}>
          <ArrowLeft /> Back to game
        </a>
      </header>
      <main className="screening">
        <section className="projection" aria-label="Selected film">
          <div className="currentFilm">
            <div>
              <p className="filmType">
                Last Light <span>/</span>{" "}
                {i ? "Universe " + number(i) + " · " : ""}
                {kind}
              </p>
              <h1 tabIndex={-1} aria-live="polite" ref={top}>
                {clip.title}
              </h1>
            </div>
            {i > 0 && (
              <nav className="branches" aria-label="This universe">
                {groups.map((c) => (
                  <a
                    href={"#" + c.id}
                    key={c.id}
                    aria-current={id === c.id ? "page" : undefined}
                    onClick={(e) => {
                      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)
                        return;
                      e.preventDefault();
                      open(list.indexOf(c));
                    }}
                  >
                    {labels[c.variant]}{" "}
                    <span>{time(Math.ceil(c.seconds))}</span>
                  </a>
                ))}
              </nav>
            )}
          </div>
          <FilmScreen
            key={id}
            film={id}
            player={player}
            preload="metadata"
            aria-label={title}
            onError={() => {
              fail(true);
              queue(false);
            }}
            onPlay={() => block(false)}
            onEnded={() => {
              if (continuous && following !== -1) open(following, true);
              else queue(false);
            }}
          />
          {failure && (
            <p role="alert">
              Playback failed.{" "}
              <button onClick={() => open(index)}>Retry film</button> or read
              the transcript below.
            </p>
          )}
          {blocked && !failure && (
            <button
              onClick={() =>
                void player.current?.play().catch(() => block(true))
              }
            >
              <Play />
              Play film
            </button>
          )}
          <div className="transport">
            <button
              aria-label="Previous film"
              title="Previous film"
              disabled={preceding === -1}
              onClick={() => open(preceding)}
            >
              <ChevronLeft />
            </button>
            <button
              aria-label="Next film"
              title="Next film"
              disabled={following === -1}
              onClick={() => open(following)}
            >
              <ChevronRight />
            </button>
            <label>
              <input
                type="checkbox"
                checked={continuous}
                onChange={(e) => queue(e.target.checked)}
              />{" "}
              Play next automatically
            </label>
            {continuous && (
              <select
                aria-label="Play order"
                value={sequence}
                onChange={(e) => setSequence(e.target.value)}
              >
                <option value="all">All 31 films</option>
                <option value="story">Story · skip holds</option>
                <option value="lessons">Opening &amp; briefings</option>
              </select>
            )}
            <div className="downloads">
              <a download href={filmUrl(id, "mp4")}>
                <Download />
                MP4
              </a>
              <a download href={filmUrl(id, "vtt")}>
                <Subtitles />
                English VTT
              </a>
            </div>
          </div>
          <details
            className="screenWords"
            key={"script-" + id}
            onToggle={(e) => {
              if (e.currentTarget.open) player.current?.pause();
            }}
          >
            <summary>
              {result ? "Transcript" : "Transcript and chapters"}
            </summary>
            {result ? (
              <p>
                <b>{result.speaker}</b> ·{" "}
                {endings[i - 1][variant === 2 ? 1 : 2]}
              </p>
            ) : (
              episode.events.map((event) => (
                <div key={event.id}>
                  <button
                    onClick={() => cue(event.start / 30)}
                    aria-label={event.chapter + " at " + time(event.start / 30)}
                  >
                    {time(event.start / 30)}
                  </button>
                  <p>
                    <b>{event.role}</b> · {event.text}
                  </p>
                </div>
              ))
            )}
          </details>
        </section>
        <aside className="screenList">
          <h2>
            <ListVideo />
            Screening room
            <span className="counter">
              {number(index + 1)} <span>/ 31</span>
            </span>
          </h2>
          <p>
            11 films and 20 endings. This collection includes story spoilers.
            Playing a film leaves all reports and scores unchanged.
          </p>
          <nav aria-label="Film library" ref={playlist}>
            {films.map((f, k) => {
              const card = list.find(
                (r) => r.i === k && (!k || r.variant === variant),
              )!;
              const active = i === k;
              return (
                <a
                  key={k}
                  href={"#" + card.id}
                  aria-current={active ? "page" : undefined}
                  onClick={(e) => {
                    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)
                      return;
                    e.preventDefault();
                    open(list.indexOf(card));
                  }}
                >
                  <img
                    alt=""
                    width="120"
                    height="68"
                    src={filmUrl(card.id, "jpg")}
                  />
                  <div>
                    <span>
                      {k
                        ? number(k) + " · " + labels[card.variant]
                        : "Opening film"}{" "}
                      <span>{time(Math.ceil(card.seconds))}</span>
                    </span>
                    <strong>{f.title}</strong>
                  </div>
                  {active && <Play fill="currentColor" />}
                </a>
              );
            })}
          </nav>
          {!i && (
            <p className="help">
              <ArrowRight />
              Select a universe to see its briefing and both endings.
            </p>
          )}
        </aside>
      </main>
      <footer>
        Original fictional story with AI-generated performances. The instrument
        displays use simulated data.
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<ScreeningRoom />);
