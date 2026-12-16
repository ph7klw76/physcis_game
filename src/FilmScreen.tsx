import {
  useEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type RefObject,
} from "react";
import { filmUrl } from "./filmUrls";

// The optional file:// edition embeds VTT data so no cross-file request is needed.
declare const __INLINE_TRACKS__: Record<string, string> | undefined;

type Props = Omit<
  ComponentPropsWithoutRef<"video">,
  "src" | "poster" | "children"
> & {
  film: string;
  player?: RefObject<HTMLVideoElement | null>;
};

// Keep caption text off the picture while it is embedded. This leaves the
// apparatus and the numeric scales visible even at the smallest lab width.
// Native controls still select the track and render the full-screen captions.
export function FilmScreen({ film, player, ...props }: Props) {
  const local = useRef<HTMLVideoElement>(null);
  const ref = player ?? local;
  const [caption, showCaption] = useState("");
  useEffect(() => {
    const video = ref.current!;
    const track = video.textTracks[0];
    function update() {
      const cue =
        track?.mode === "showing"
          ? (track.activeCues?.[0] as VTTCue | undefined)
          : undefined;
      showCaption(cue?.text.replace(/\s+/g, " ") ?? "");
    }
    track?.addEventListener("cuechange", update);
    video.textTracks.addEventListener("change", update);
    update();
    return () => {
      track?.removeEventListener("cuechange", update);
      video.textTracks.removeEventListener("change", update);
    };
  }, [film, ref]);
  return (
    <div className="filmFrame">
      <video
        {...props}
        ref={ref}
        src={filmUrl(film, "mp4")}
        poster={filmUrl(film, "jpg")}
        controls
        playsInline
        data-has-cue={!!caption}
      >
        <track
          default
          kind="captions"
          label="English"
          srcLang="en"
          src={
            typeof __INLINE_TRACKS__ === "undefined"
              ? filmUrl(film, "vtt")
              : __INLINE_TRACKS__[film]
          }
        />
      </video>
      <div className="captionStrip" aria-hidden="true">
        {caption}
      </div>
    </div>
  );
}
