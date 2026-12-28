import { Smartphone } from "lucide-react";
import { HOSTED } from "../api/hostedFlag";

const matches = (query: string) => typeof window.matchMedia === "function" && window.matchMedia(query).matches;

/** Spec 1950: how to put the app on this phone's home screen. Only on a touch screen, and not once it is there. */
export function InstallHint() {
  const installed = matches("(display-mode: standalone)") || (navigator as { standalone?: boolean }).standalone === true;
  if (!HOSTED || installed || !matches("(pointer: coarse)")) return null;
  const apple = /iPhone|iPad|Macintosh/.test(navigator.userAgent);
  return <section aria-label="Add to your home screen" className="panel flex items-start gap-3 p-4">
    <Smartphone size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden />
    <div><h2 className="text-sm font-semibold">Add to your home screen</h2>
      <p className="text-xs text-fg-muted">{apple ? "In Safari, tap Share, then Add to Home Screen." : "Open your browser's menu, then tap Install app or Add to Home screen."} It then opens full screen, like any other app.</p></div>
  </section>;
}
