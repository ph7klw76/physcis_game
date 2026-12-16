import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowRight, BookOpen, Dices, GraduationCap } from "lucide-react";
import {
  Header,
  Guide,
  Instructor,
  Atlas,
  Records,
  Modal,
  levels,
  num,
  type History,
} from "./home.tsx";
import { Laboratory } from "./Lab.tsx";
import { init, assess, adaptiveLevel, type Lab } from "./analysis.ts";
import { worlds } from "./physics.ts";
import "./style.css";
type Store = { seed: string; mode: string; history: History };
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
  const set = (patch: Partial<Lab>) =>
    save({ ...store, history: { ...history, [key]: { ...l, ...patch } } });
  const randomSeed = () =>
    type(
      "NOVA-" +
        crypto
          .getRandomValues(new Uint32Array(1))[0]
          .toString(36)
          .toUpperCase(),
    );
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
        {page === "Universes" ? (
          <Atlas
            i={i}
            select={select}
            enter={enter}
            brief={() => open("Mission brief")}
            labs={worlds.map((_, j) => history[id(seed, j)])}
          />
        ) : page === "Lab" ? (
          <Laboratory
            key={key}
            l={l}
            set={set}
            back={() => navigate("Universes")}
            advance={() => enter(i + 1)}
            again={() => {
              open("Settings");
              randomSeed();
            }}
            brief={() => open("Mission brief")}
          />
        ) : (
          <Records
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
        <Modal key={modal} title={modal} close={() => show("")}>
          {modal === "Field guide" ? (
            <Guide instructor={() => open("Instructor resources")} />
          ) : modal === "Instructor resources" ? (
            <Instructor seed={seed} />
          ) : modal === "Mission brief" ? (
            <>
              <div className="eyebrow">
                UNIVERSE {num(i)} · {w.topic}
              </div>
              <h3>{w.title}</h3>
              <p>{w.question}</p>
              <p>
                Control {w.x[0].toLowerCase()} (x) and {w.z[0].toLowerCase()}{" "}
                (z). Measure {w.y.toLowerCase()} {w.unit}. Use {l.budget}{" "}
                credits to distinguish two models and predict three blind cases.
              </p>
              <details>
                <summary>Research hint</summary>
                <p>{w.hint}</p>
              </details>
              <div className="actions">
                <button className="primary" onClick={() => enter(i)}>
                  {page === "Lab" ? "Continue" : "Enter lab"}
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
              <label>
                Universe seed
                <div className="row">
                  <input
                    maxLength={32}
                    value={draft}
                    onChange={(e) => type(e.target.value)}
                  />
                  <button aria-label="Random seed" onClick={randomSeed}>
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
