import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowRight, BookOpen, Dices, GraduationCap } from "lucide-react";
import {
  Header,
  Instructor,
  Atlas,
  Records,
  Modal,
  levels,
  num,
  type History,
} from "./home.tsx";
import { Campaign, FilmLink, FilmMenu } from "./Campaign.tsx";
import { Guide, Brief } from "./Guidance.tsx";
import { Laboratory } from "./Lab.tsx";
import { init, assess, adaptiveLevel, type Lab } from "./analysis.ts";
import { worlds } from "./physics.ts";
import { Career, Invitation, Puzzle } from "./Puzzle.tsx";
import { roundKey, start, type Round, type Book } from "./puzzles.ts";
import { chime, career } from "./discovery.ts";
import "./style.css";
import "./practice.css";
type Store = {
  seed: string;
  mode: string;
  history: History;
  practice?: Book;
  sound?: boolean;
};
const storageKey = "unknown-universe-v1";
const id = (seed: string, i: number) => JSON.stringify([seed, i]);
const url = new URLSearchParams(location.search);
const assignment = Number(url.get("lab")) - 1;
const hasLab = !!worlds[assignment];
function restore(): Store {
  let store: Store = { seed: "ORION-42", mode: "Adaptive", history: {} };
  try {
    store = JSON.parse(localStorage.getItem(storageKey) || "null") || store;
  } catch {}
  const seed = url.get("seed")?.trim().slice(0, 32);
  if (seed) store.seed = seed;
  if (levels.includes(url.get("mode") || "")) store.mode = url.get("mode")!;
  return store;
}
function level(s: Store, i: number) {
  if (s.mode !== "Adaptive") return Math.max(0, levels.indexOf(s.mode));
  const prior = Array.from(
    { length: i },
    (_, j) => s.history[id(s.seed, i - j - 1)],
  )
    .filter((l) => l?.final)
    .slice(0, 3);
  return adaptiveLevel(i, prior.map(assess));
}
function App() {
  const [store, save] = useState(restore),
    [page, pageTo] = useState(hasLab ? "Lab" : "Universes"),
    [i, select] = useState(hasLab ? assignment : 0),
    [practiceKey, practiceAt] = useState(""),
    [modal, show] = useState(""),
    [error, warn] = useState(false);
  const { history, seed, mode } = store,
    key = id(seed, i),
    w = worlds[i];
  const l = history[key] || init(i, seed, level(store, i));
  const [draft, type] = useState(seed),
    [choice, pick] = useState(mode);
  useEffect(() => {
    if (hasLab || url.has("seed"))
      window.history.replaceState(null, "", location.pathname);
  }, []);
  useEffect(() => {
    if (page === "Lab" && !history[key])
      save({ ...store, history: { ...history, [key]: l } });
  }, [page, key]);
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(store));
      warn(false);
    } catch {
      warn(true);
    }
  }, [store]);
  useEffect(() => {
    document.title =
      (page === "Lab" ? w.title : page) + " · The Unknown Universe";
    window.scrollTo(0, 0);
    document.querySelector("main")?.focus({ preventScroll: true });
  }, [page, key]);
  const [episode, selectEpisode] = useState(0);
  const [mission, setMission] = useState(false);
  const watch = (n: number) => {
    setMission(false);
    selectEpisode(n);
    show("Last Light");
  };
  const open = (s: string) => {
    type(seed);
    pick(mode);
    show(s);
  };
  const navigate = (p: string) => {
    pageTo(p);
    show("");
  };
  const enter = (j: number) => {
    select(j);
    navigate("Lab");
  };
  const startMission = (j: number) => {
    selectEpisode(j + 1);
    setMission(true);
    show("Last Light");
  };
  const set = (patch: Partial<Lab>) =>
    save({ ...store, history: { ...history, [key]: { ...l, ...patch } } });
  const newSeed = () =>
    "NOVA-" +
    crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase();
  const book = store.practice ?? {};
  const round = book[practiceKey];
  const standalone = book[roundKey(i, seed, false)];
  const linked = book[roundKey(i, seed, true)];
  const previous = l.final
    ? Object.values(history)
        .filter((p) => p.i === i && p.final && p.seed !== seed)
        .map((p) => assess(p).skill)
    : [];
  function record(r: Round) {
    const k = roundKey(r.i, r.parent, r.linked);
    save({ ...store, practice: { ...book, [k]: r } });
    return k;
  }
  function play(r: Round) {
    practiceAt(record(r));
    select(r.i);
    navigate("Practice");
  }
  function endPractice() {
    if (round.parent !== seed) {
      navigate("Progress");
      return;
    }
    if (round.linked) {
      save({ ...store, seed: round.parent });
      enter(round.i);
    } else navigate("Universes");
  }
  return (
    <>
      <a className="skip" href="#main">
        Skip to main content
      </a>
      <Header
        page={page === "Lab" ? "Universes" : page}
        navigate={navigate}
        modal={open}
      />
      <main id="main" className="wrap" tabIndex={-1}>
        {error && (
          <p role="alert">
            Storage unavailable. Export this session before leaving.
          </p>
        )}
        {page === "Practice" && round ? (
          <Puzzle
            key={practiceKey}
            round={round}
            differentSeed={round.parent !== seed}
            source={
              round.linked ? history[id(round.parent, round.i)] : undefined
            }
            sound={!!store.sound}
            save={record}
            finish={endPractice}
          />
        ) : page === "Universes" ? (
          <Atlas
            watch={watch}
            i={i}
            select={select}
            invitation={
              <Invitation
                i={i}
                round={standalone}
                play={() => play(standalone ?? start(i, seed, false))}
              />
            }
            enter={startMission}
            report={enter}
            brief={() => open("Mission brief")}
            labs={worlds.map((_, j) => history[id(seed, j)])}
          />
        ) : page === "Lab" ? (
          <Laboratory
            suspended={!!modal}
            watch={watch}
            key={key}
            l={l}
            set={set}
            discovery={{
              sound: !!store.sound,
              rank: l.final ? career(history, book).rank : "",
              previous: previous.length ? Math.max(...previous) : undefined,
              round: linked,
              play: () => play(linked ?? start(i, seed, true)),
              later: () => record(linked ?? start(i, seed, true)),
            }}
            back={() => navigate("Universes")}
            advance={() => startMission(i + 1)}
            again={() => {
              save({ ...store, seed: newSeed() });
            }}
            brief={() => open("Mission brief")}
          />
        ) : (
          <Records
            career={<Career book={book} history={history} resume={play} />}
            history={history}
            page={page}
            go={() => navigate("Universes")}
            open={(r) => {
              save({ ...store, seed: r.seed });
              enter(r.i);
            }}
          />
        )}
      </main>
      <footer className="wrap row">
        <button onClick={() => open("Settings")}>
          <Dices /> Seed · {seed}
        </button>
        <button onClick={() => open("Instructor resources")}>
          <GraduationCap /> Instructor resources
        </button>
      </footer>
      {modal && (
        <Modal
          key={modal}
          title={modal}
          header={
            modal === "Last Light" && (
              <FilmMenu episode={episode} play={watch} />
            )
          }
          close={() =>
            modal === "Last Light" && mission ? enter(episode - 1) : show("")
          }
        >
          {modal === "Last Light" ? (
            <Campaign
              key={episode}
              mission={mission}
              episode={episode}
              play={watch}
              enter={enter}
            />
          ) : modal === "Field guide" ? (
            <Guide
              l={l}
              enter={() => enter(i)}
              instructor={() => open("Instructor resources")}
            />
          ) : modal === "Instructor resources" ? (
            <Instructor seed={seed} />
          ) : modal === "Mission brief" ? (
            <>
              <div className="eyebrow">
                UNIVERSE {num(i)} · {w.topic}
              </div>
              <FilmLink episode={i + 1} play={watch} />
              <Brief l={l} />
              <div className="actions">
                <button
                  className="primary"
                  onClick={() =>
                    page === "Universes" && !l.final
                      ? startMission(i)
                      : enter(i)
                  }
                >
                  {l.final
                    ? "View report"
                    : page === "Lab"
                      ? "Continue"
                      : l.data.length
                        ? "Resume lab"
                        : "Enter lab"}
                  <ArrowRight />
                </button>
                <button
                  className="secondary"
                  onClick={() => open("Field guide")}
                >
                  <BookOpen />
                  Field guide
                </button>
              </div>
            </>
          ) : (
            <>
              <p>
                Each seed defines a reproducible set of universes. Change it to
                start fresh. Return to earlier work in Notebook.
              </p>
              <label className="check">
                <input
                  type="checkbox"
                  checked={!!store.sound}
                  onChange={(e) => {
                    save({ ...store, sound: e.target.checked });
                    chime(e.target.checked);
                  }}
                />
                Discovery sounds
              </label>
              <small>
                Sound changes immediately. Visual feedback follows your device’s
                reduced motion preference.
              </small>
              <label>
                Universe seed
                <div className="row">
                  <input
                    maxLength={32}
                    value={draft}
                    onChange={(e) => type(e.target.value)}
                  />
                  <button
                    aria-label="Random seed"
                    onClick={() => type(newSeed())}
                  >
                    <Dices />
                  </button>
                </div>
              </label>
              <label>
                Difficulty for new labs
                <select value={choice} onChange={(e) => pick(e.target.value)}>
                  {["Adaptive", ...levels].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <p>
                Adaptive starts with guidance in universe 01. It uses up to
                three preceding completed universes on this seed, nearest first.
                Mean scores below 55 or a nearest predictive index below 35 give
                guidance. Expert needs at least two reports averaging 80 or
                higher, each with a predictive index of at least 65. Other labs
                start on Standard. Existing investigations retain their
                settings.
              </p>
              <button
                className="primary"
                disabled={!draft.trim()}
                onClick={() => {
                  if (page === "Practice" && draft.trim() !== seed)
                    navigate("Universes");
                  save({ ...store, seed: draft.trim(), mode: choice });
                  show("");
                }}
              >
                Apply settings
              </button>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
