import { createElement, useEffect, useRef, useState } from "react";
import { Download, X } from "lucide-react";
import { canvasMeasure } from "../../lib/frameCapture";
import { Button } from "../ui/Button";
import { AnalysisProgress } from "./AnalysisProgress";
import { callLayerSvg, rasterAhead, svgPicture } from "./analysedCallLayer";
import type { Scene } from "./analyticsGraphic";
import { browserDeps, exportAnalysedVideo, paintOverlay, saveRecording } from "./analysedRecording";
import type { OverlayFrame } from "./LabVideo";
import { AnalyticsGraphic, type Calls } from "./LiveAnalytics";

type Markup = (element: ReturnType<typeof createElement>) => string;

/** Spec 1070 (owner request 4 December 2026): the playback bar's Download analysed video. Records the
 *  clean clip with what the player draws over it, with its switches as they are: people, outline and
 *  ball, and the call pills, the strap and the analytics graphic. */
export function AnalysedExport({ src, title, frameAt, callAt, whole = false }: {
  src: string; title: string; frameAt: (time: number) => OverlayFrame;
  /** The call and its scene at a moment (LabVideo's callSceneAt, as the player asks it). */
  callAt?: (time: number) => { calls: Calls | null; scene: Scene | null };
  /** The Whole pitch view is showing: the download is still the follow-cam. */
  whole?: boolean;
}) {
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const abort = useRef<AbortController | null>(null);
  const latest = useRef({ frameAt, callAt });
  latest.current = { frameAt, callAt };
  // The graphic is the player's own component as markup; loaded with the page's Video Lab, not before.
  const markup = useRef<Markup | null>(null);
  useEffect(() => {
    let live = true;
    void import("react-dom/server").then(m => { if (live) markup.current = m.renderToStaticMarkup; }).catch(() => undefined);
    return () => { live = false; abort.current?.abort(); };
  }, []);
  const deps = browserDeps();
  const name = `${title.replace(/[\\/:*?"<>|]+/g, "-").trim() || "Video Lab"} - analysed`;
  const start = () => {
    if (!deps) return;
    const controller = new AbortController();
    abort.current = controller;
    setProgress(0); setMessage("");
    const measure = canvasMeasure() ?? undefined;
    let size = { w: 1920, h: 1080 };
    const layer = rasterAhead({
      raster: svgPicture,
      close: image => { if (typeof ImageBitmap !== "undefined" && image instanceof ImageBitmap) image.close(); },
      svgAt: time => {
        const at = latest.current.callAt?.(time);
        if (!at) return null;
        const { calls, scene } = at, render = markup.current;
        const graphic = scene && calls?.app && render ? render(createElement(AnalyticsGraphic, { scene, call: calls.app, w: size.w, h: size.h, now: time })) : null;
        return callLayerSvg({ calls, scene, w: size.w, h: size.h, graphic, measure });
      },
    });
    exportAnalysedVideo({ src, deps, signal: controller.signal, onProgress: setProgress,
      draw: (ctx, time, width, height) => {
        const frame = latest.current.frameAt(time);
        size = { w: frame.w, h: frame.h };
        paintOverlay(ctx, frame, width, height);
        const picture = layer.at(time);
        if (picture) ctx.drawImage(picture, 0, 0, width, height);
      } })
      .then(({ blob, ext }) => { saveRecording(blob, `${name}.${ext}`); setMessage(`Saved ${name}.${ext} to your downloads.`); })
      .catch((e: unknown) => setMessage(e instanceof Error ? e.message : "The export stopped."))
      .finally(() => { layer.clear(); if (abort.current === controller) abort.current = null; setProgress(null); });
  };
  const help = !deps ? "This browser cannot record video. Try the latest Chrome, Edge or Safari."
    : `Saves the clip with the pitch, the players, the ball and the analytics graphics as shown here, with these switches.${whole ? " It records the follow-cam video, not the whole pitch." : ""} It records at normal speed: keep this tab open and in front until it finishes.`;
  return <>
    <Button disabled={!deps || progress !== null} title={help} onClick={start}><Download size={16} aria-hidden />Download analysed video</Button>
    {progress !== null && <span className="flex min-w-48 items-center gap-1">
      <span className="flex-1"><AnalysisProgress label="Recording analysed video" fraction={progress} /></span>
      <button type="button" aria-label="Stop recording the analysed video" onClick={() => abort.current?.abort()} className="grid size-7 place-items-center rounded-full hover:bg-white/10"><X size={14} aria-hidden /></button>
    </span>}
    {progress !== null && <span className="basis-full text-xs text-fg-muted">Recording at normal speed. Keep this tab open and in front until it finishes.</span>}
    {message && <span role="status" className="basis-full text-sm text-fg-muted">{message}</span>}
  </>;
}
