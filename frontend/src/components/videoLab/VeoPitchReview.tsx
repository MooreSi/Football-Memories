import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "../ui/Button";
import { AtlasReview } from "./AtlasReview";
import type { GroundCalibration } from "./atlasGeometry";
import { clock } from "./labTypes";
import type { Panorama, PanoramaReview } from "./panorama";

/** One frame of the run's own video as a picture (an object URL), read in the browser: nothing is
 * stored or sent. The previous picture stays until the next one is ready. */
export function useVideoStill(src: string, time: number): { url: string | null; error: string } {
  const [state, setState] = useState<{ url: string | null; error: string }>({ url: null, error: "" });
  const current = useRef<string | null>(null);
  useEffect(() => () => { if (current.current) URL.revokeObjectURL(current.current); }, []);
  useEffect(() => {
    let alive = true;
    const video = document.createElement("video");
    video.muted = true; video.playsInline = true; video.preload = "auto";
    const fail = () => { if (alive) setState(s => ({ url: s.url, error: "The whole-pitch picture could not be read. Try another moment." })); };
    video.addEventListener("loadedmetadata", () => { video.currentTime = Math.max(0.001, Math.min(time, (video.duration || time) - 0.05)); }, { once: true });
    video.addEventListener("seeked", () => {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth; canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx || !canvas.width) { fail(); return; }
      ctx.drawImage(video, 0, 0);
      canvas.toBlob(blob => {
        if (!alive || !blob) { if (alive) fail(); return; }
        if (current.current) URL.revokeObjectURL(current.current);
        current.current = URL.createObjectURL(blob);
        setState({ url: current.current, error: "" });
      }, "image/jpeg", 0.92);
    }, { once: true });
    video.addEventListener("error", fail, { once: true });
    video.src = src;
    return () => { alive = false; video.removeAttribute("src"); video.load(); };
  }, [src, time]);
  return state;
}

type Props = {
  jobId: string; sourceHash: string; data: Panorama; ground: GroundCalibration | null; goals?: [number, number][] | null;
  /** The run's whole-pitch view (panorama_view.mp4). */ video: string; at: number;
  review?: PanoramaReview | null; onAccept: (r: PanoramaReview | null) => void; onQueued: (id: string) => void;
};

/** App spec 910: the whole-pitch calibration of a Veo run, on a picture of Veo's whole-pitch view. */
export function VeoPitchReview({ jobId, sourceHash, data, ground, goals, video, at, review, onAccept, onQueued }: Props) {
  const [time, setTime] = useState(at);
  const still = useVideoStill(video, time);
  const picture: ReactNode = <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
    <span>Picture from the whole-pitch view at {clock(time)}.</span>
    {Math.abs(at - time) > 0.5 && <Button onClick={() => setTime(at)}>Use the picture at {clock(at)}</Button>}
    {still.error && <span role="alert" className="text-warn">{still.error}</span>}
  </div>;
  return <AtlasReview jobId={jobId} sourceHash={sourceHash} data={data} review={review} onAccept={onAccept} onQueued={onQueued} veo={{ src: still.url, ground, picture, goals }} />;
}
