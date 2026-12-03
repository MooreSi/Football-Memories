import { type RefObject, useEffect } from "react";

type Video = HTMLVideoElement & {
  webkitEnterFullscreen?: () => void;
  webkitExitFullscreen?: () => void;
  webkitDisplayingFullscreen?: boolean;
};

function landscape(): boolean {
  const type = typeof screen !== "undefined" ? screen.orientation?.type : undefined;
  if (type) return type.startsWith("landscape");
  // Older iPhone Safari has no screen.orientation, only the legacy window.orientation.
  const legacy = (window as Window & { orientation?: number }).orientation;
  return legacy === 90 || legacy === -90;
}

/** Owner request 2026-12-03: on a phone, turning it sideways while the video plays shows the
 *  video full screen instead of the whole page in landscape; turning it upright again leaves
 *  full screen. Only a full screen this hook started is ended. The request is made inside the
 *  orientation change event, which the Fullscreen spec allows without a tap. iPhone Safari
 *  cannot put an element full screen, so it uses the video's own full-screen player. */
export function useRotateFullscreen(video: RefObject<HTMLVideoElement | null>, shell?: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    let ours: "standard" | "webkit" | null = null;
    const onTurn = () => {
      const el = video.current as Video | null;
      if (!el || !window.matchMedia("(hover: none) and (pointer: coarse)").matches) return;
      if (landscape()) {
        if (ours || el.paused || el.ended || document.fullscreenElement || el.webkitDisplayingFullscreen) return;
        const target = shell?.current ?? el;
        if (typeof target.requestFullscreen === "function") {
          ours = "standard";
          void target.requestFullscreen().catch(() => {
            ours = null;
            if (el.webkitEnterFullscreen) { try { el.webkitEnterFullscreen(); ours = "webkit"; } catch { /* refused */ } }
          });
        } else if (el.webkitEnterFullscreen) {
          try { el.webkitEnterFullscreen(); ours = "webkit"; } catch { /* refused */ }
        }
      } else if (ours) {
        const was = ours;
        ours = null;
        if (was === "standard" && document.fullscreenElement) void document.exitFullscreen?.().catch(() => undefined);
        if (was === "webkit" && el.webkitDisplayingFullscreen) el.webkitExitFullscreen?.();
      }
    };
    const orientation = typeof screen !== "undefined" ? screen.orientation : undefined;
    if (orientation?.addEventListener) orientation.addEventListener("change", onTurn);
    else window.addEventListener("orientationchange", onTurn);
    return () => {
      if (orientation?.removeEventListener) orientation.removeEventListener("change", onTurn);
      else window.removeEventListener("orientationchange", onTurn);
    };
  }, [video, shell]);
}
