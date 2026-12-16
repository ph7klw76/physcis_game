import { useRef, useState } from "react";
import { ArrowRight, Download, Play, Subtitles } from "lucide-react";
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

export function Campaign({
  episode,
  play,
  enter,
}: {
  episode: number;
  play: (n: number) => void;
  enter: (i: number) => void;
}) {
  const f = films[episode],
    url = "./films/" + f.id;
  const player = useRef<HTMLVideoElement>(null);
  const [failed, error] = useState(false);
  const [ended, finish] = useState(false);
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
        autoPlay
        aria-label={f.title + " video"}
        poster={url + ".jpg"}
        src={url + ".mp4"}
        onError={() => error(true)}
        onPlay={() => finish(false)}
        onEnded={() => finish(true)}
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
