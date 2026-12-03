import type { Frame } from "./markingSnap";

/** The video's paused frame at its full size, as RGBA pixels (spec 1040, for snapping lines to the
 * markings); null when there is no picture yet, or the browser will not share it (a video from another
 * site taints the canvas). */
export function grabFrame(video: HTMLVideoElement): Frame | null {
  const width = video.videoWidth, height = video.videoHeight;
  if (!width || !height || video.readyState < 2) return null;
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  try {
    context.drawImage(video, 0, 0, width, height);
    const image = context.getImageData(0, 0, width, height);
    return { width: image.width, height: image.height, data: image.data };
  } catch {
    return null;
  }
}
