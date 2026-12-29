import { useEffect, useRef } from "react";
import { H, TRANSITIONS, type TransitionStyle, W } from "../../lib/reelCards";
import { stingerArt } from "../../lib/reelStinger";
import { TRANSITION_PREVIEW_SECONDS, drawTransition } from "../../lib/transitionPreview";

/** Spec 1310: how the reel's parts join. */
export function TransitionPicker({ value, onChange }: { value: TransitionStyle; onChange: (t: TransitionStyle) => void }) {
  return (
    <fieldset className="tile space-y-2 p-4">
      <legend className="sr-only">Transitions</legend>
      <p className="text-sm font-semibold">Transitions</p>
      <div className="grid grid-cols-2 gap-2">
        {TRANSITIONS.map((t) => (
          <label key={t.id} className={`cursor-pointer rounded-xl border p-2.5 text-xs ${value === t.id ? "border-accent ring-1 ring-accent/60" : "border-white/10 hover:border-white/30"}`}>
            {/* onClick too: picking the chosen one again shows its preview again. */}
            <input type="radio" name="reel-transition" className="sr-only" checked={value === t.id} onChange={() => onChange(t.id)} onClick={() => { if (value === t.id) onChange(t.id); }} aria-label={t.label} />
            <span className="block font-semibold text-fg">{t.label}</span>
            <span className="block text-[11px] text-fg-muted">{t.blurb}</span>
          </label>
        ))}
      </div>
      {value === "stinger" ? <p className="text-xs text-fg-muted">Between every two moments. Into and out of a title card the reel dissolves.</p>
        : value !== "cut" && <p className="text-xs text-fg-muted">Between every two moments, and into and out of the title cards.</p>}
    </fieldset>
  );
}

/** Spec 1850: two made-up moments joined in the chosen style, looping, as the reel will join them. */
export function TransitionPreview({ style, name = "Highlights", crest }: { style: TransitionStyle; /** For the stinger: whose name and crest it carries. */ name?: string; crest?: HTMLImageElement | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let ctx: CanvasRenderingContext2D | null = null;
    try { ctx = ref.current?.getContext("2d") ?? null; } catch { ctx = null; }
    if (!ctx) return;
    const canvas = ctx, start = performance.now(), art = style === "stinger" ? stingerArt(name, crest) : null;
    let frame = 0;
    const tick = () => {
      drawTransition(canvas, style, ((performance.now() - start) / 1000) % TRANSITION_PREVIEW_SECONDS, art);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [style, name, crest]);
  const label = TRANSITIONS.find((t) => t.id === style)?.label ?? style;
  return <canvas ref={ref} width={W} height={H} role="img" aria-label={`${label} preview`} className="aspect-video w-full rounded-xl border border-white/10 bg-black" />;
}
