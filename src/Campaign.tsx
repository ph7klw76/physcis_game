import { useEffect, useRef, useState } from "react";
import { ArrowRight, Download, Play, Subtitles } from "lucide-react";
import { worlds } from "./physics.ts";
import { starters } from "./inquiry.ts";
import films from "../film/timeline.json";
import "./campaign.css";

export const timecode = (seconds: number) =>
  Math.floor(seconds / 60) +
  ":" +
  String(Math.floor(seconds % 60)).padStart(2, "0");
export function FilmLink({
  episode,
  play,
}: {
  episode: number;
  play: (n: number) => void;
}) {
  return (
    <button className="filmLink" onClick={() => play(episode)}>
      <Play fill="currentColor" />
      {episode ? "Watch briefing" : "Opening film"}
      <span>{timecode(Math.ceil(films[episode].frames / 30))}</span>
    </button>
  );
}

function FirstTest({ i }: { i: number }) {
  const w = worlds[i];
  const pairs = starters[i].pairs;
  // Invisible Fields includes a zero-velocity control between the two launches.
  const a = pairs[0],
    b = pairs[i === 5 ? 2 : 1];
  const change = a[0] === b[0] ? 1 : 0;
  const [variable, constant] = change ? [w.z, w.x] : [w.x, w.z];
  return (
    <section className="flightTest" aria-label="First experiment">
      <strong>First experiment</strong>
      <p>
        Keep {constant[0].toLowerCase()} at {a[1 - change]} {constant[1]}. Set{" "}
        {variable[0].toLowerCase()} to {a[change]} {variable[1]}, then{" "}
        {b[change]} {variable[1]}. Compare the two readings for{" "}
        {w.y.toLowerCase()}.
      </p>
    </section>
  );
}

export function Campaign({
  mission,
  episode,
  play,
  enter,
}: {
  episode: number;
  play: (n: number) => void;
  mission: boolean;
  enter: (i: number) => void;
}) {
  const f = films[episode],
    url = "./films/" + f.id;
  const player = useRef<HTMLVideoElement>(null);
  const [failed, error] = useState(false);
  const [ended, finish] = useState(false);
  const [silent, setSilent] = useState(false);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    const v = player.current!;
    if (!v.hasAttribute("src")) v.src = url + ".mp4";
    let active = true;
    async function begin() {
      try {
        await v.play();
      } catch (err) {
        if (
          !active ||
          !(err instanceof DOMException) ||
          err.name !== "NotAllowedError"
        )
          return;
        v.muted = true;
        try {
          await v.play();
        } catch {
          if (active) setBlocked(true);
        }
      }
    }
    void begin();
    return () => {
      active = false;
      // Release the audio device, decoder and pending range requests on skip.
      v.pause();
      v.removeAttribute("src");
      v.load();
    };
  }, [url]);
  function seek(t: number) {
    const v = player.current;
    if (!v) return;
    v.currentTime = t;
    v.focus();
    v.scrollIntoView({ block: "nearest" });
    void v.play().catch(() => {});
  }
  return (
    <section className="filmRoom">
      <label>
        Campaign films
        <select value={episode} onChange={(e) => play(+e.target.value)}>
          {films.map((a, i) => (
            <option value={i} key={a.id}>
              {i ? String(i).padStart(2, "0") + " · " + a.world : "Prologue"} —{" "}
              {a.title}
            </option>
          ))}
        </select>
      </label>
      <video
        key={f.id}
        ref={player}
        controls
        playsInline
        aria-label={f.title + " video"}
        poster={url + ".jpg"}
        src={url + ".mp4"}
        onError={() => error(true)}
        onVolumeChange={(e) => setSilent(e.currentTarget.muted)}
        onPlay={() => {
          finish(false);
          setBlocked(false);
        }}
        onEnded={() => (mission ? enter(episode - 1) : finish(true))}
      >
        <track
          kind="captions"
          label="English"
          srcLang="en"
          src={url + ".vtt"}
          default
        />
      </video>
      {failed && (
        <p role="alert">
          Playback failed. Download the film or open the transcript below. You
          can still enter the lab.
        </p>
      )}
      <div className="actions">
        {blocked && !failed && (
          <button className="secondary" onClick={() => seek(0)}>
            Play briefing
          </button>
        )}
        {silent && !failed && (
          <button
            className="secondary"
            onClick={() => {
              if (player.current) player.current.muted = false;
            }}
          >
            Turn sound on
          </button>
        )}
        {!episode && (
          <button className="primary" onClick={() => play(1)}>
            Watch briefing 01 <ArrowRight />
          </button>
        )}
        <button
          className={episode ? "primary" : "secondary"}
          onClick={() => enter(Math.max(0, episode - 1))}
        >
          {episode
            ? "Go to lab " + String(episode).padStart(2, "0")
            : "Go to lab 01"}{" "}
          <ArrowRight />
        </button>
        {episode > 0 && episode < 10 && (
          <button className="secondary" onClick={() => play(episode + 1)}>
            Next film
          </button>
        )}
        {ended && <button onClick={() => seek(0)}>Replay</button>}
      </div>
      {mission && (
        <p className="autoLab">
          The lab opens when the film ends. Choose Go to lab or press Esc to
          skip.
        </p>
      )}
      {episode > 0 && <FirstTest i={episode - 1} />}
      <details className="lesson">
        <summary>Transcript and chapters</summary>
        <p>
          Choose a time to play that section. The instrument views use simulated
          examples from a separate seed.
        </p>
        {f.events.map((beat, j) => (
          <div key={beat.id} className="chapterLine">
            <button onClick={() => seek(beat.start / 30)}>
              {timecode(beat.start / 30)} · {beat.chapter}
            </button>
            <p>
              <b>{j ? "Control" : "Captain"}</b> · {beat.text}
            </p>
          </div>
        ))}
      </details>
      <div className="actions filmFiles">
        <a download href={url + ".mp4"}>
          <Download /> Download MP4
        </a>
        <a download href={url + ".vtt"}>
          <Subtitles /> English captions
        </a>
      </div>
    </section>
  );
}
