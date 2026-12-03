import { containRect, drawingSvg } from "./drawing";
import type { Shape } from "./viewerState";

/** Spec 240: the frame on screen plus its drawing, as a 1920x1080 PNG. The frame is
 *  letterboxed the way the player shows it, so marks land where they were drawn.
 *  `frame` is false when the browser would not let the page read the video picture;
 *  the PNG then has the drawing over a plain background. `layer` (owner request 3 December
 *  2026): an SVG of the broadcast graphics, drawn over the frame and under the drawing. */
export async function captureDrawing(video: HTMLVideoElement | null, shapes: Shape[], note: string, layer?: string): Promise<{ blob: Blob; frame: boolean }> {
  const OUT_W = 1920, OUT_H = 1080;
  const make = () => {
    const canvas = document.createElement("canvas");
    canvas.width = OUT_W; canvas.height = OUT_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("This browser cannot make a screenshot.");
    ctx.fillStyle = "#05080f";
    ctx.fillRect(0, 0, OUT_W, OUT_H);
    return { canvas, ctx };
  };
  let { canvas, ctx } = make();
  let frame = false;
  // The picture on screen: the playing frame, or the poster before the stream has started.
  const picture = await framePicture(video);
  if (picture) {
    const box = containRect(picture.width, picture.height, OUT_W, OUT_H);
    try {
      ctx.drawImage(picture.source, box.x, box.y, box.w, box.h);
      ctx.getImageData(0, 0, 1, 1); // throws if the picture is not readable
      frame = true;
    } catch {
      ({ canvas, ctx } = make());
    }
  }
  for (const svg of [layer, drawingSvg(shapes, note)]) {
    if (!svg) continue;
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => { img.onload = () => resolve(); img.onerror = () => reject(new Error("The drawing could not be drawn.")); img.src = url; });
      ctx.drawImage(img, 0, 0, OUT_W, OUT_H);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("The screenshot could not be saved.");
  return { blob, frame };
}

async function framePicture(video: HTMLVideoElement | null): Promise<{ source: CanvasImageSource; width: number; height: number } | null> {
  if (!video) return null;
  if (video.videoWidth && video.readyState >= 2) return { source: video, width: video.videoWidth, height: video.videoHeight };
  if (!video.poster) return null;
  const img = new Image();
  img.crossOrigin = "anonymous";
  try {
    await new Promise<void>((resolve, reject) => { img.onload = () => resolve(); img.onerror = () => reject(new Error("poster")); img.src = video.poster; });
  } catch {
    return null;
  }
  return img.naturalWidth ? { source: img, width: img.naturalWidth, height: img.naturalHeight } : null;
}

export function saveFile(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Text widths for the broadcast graphics, from the browser's own font metrics; null where the
 *  browser has no canvas (the graphics then use an estimate). */
export function canvasMeasure(): ((text: string, px: number) => number) | null {
  const ctx = typeof document !== "undefined" ? document.createElement("canvas").getContext?.("2d") : null;
  if (!ctx) return null;
  return (text, px) => {
    ctx.font = `800 ${px}px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;
    return ctx.measureText(text).width + text.length * px * 0.04;
  };
}

/** A crest already showing on the page as a data URL, for the screenshot's graphics (an SVG drawn
 *  as a picture cannot fetch it); null when it has not loaded or the browser will not share it. */
export function crestDataUrl(img: HTMLImageElement | null): string | null {
  if (!img?.complete || !img.naturalWidth) return null;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}
