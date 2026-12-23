import type { TagSeen } from "./squadNumbers";
import type { VeoGeometry } from "./veoPitch";

const CHILD_M = 1.55;
/** How tall somebody standing at this row of the whole-pitch picture is in it, in its pixels (as the worker crops). */
export function heightInView(view: VeoGeometry["view"], foot: number): number {
  if (!view.camera_m || view.focal === undefined || view.phi0 === undefined) return 70;
  const above = -view.camera_m[1], down = foot / view.focal + view.phi0;
  if (above <= CHILD_M || down <= 0.01) return 70;
  return foot - view.focal * (Math.atan2(above - CHILD_M, above / Math.tan(down)) - view.phi0);
}

/** The part of the whole-pitch picture a close-up shows (its pixels, twice as wide as high): the player about
 *  the middle, nearer in on one farther away, and never past the edge of the film. */
export function closeUp(view: VeoGeometry["view"], { x, y }: { x: number; y: number }): { left: number; top: number; across: number } {
  const within = (v: number, most: number) => Math.min(most, Math.max(0, v));
  const across = Math.min(760, Math.max(380, heightInView(view, y) * 9));
  return { across, left: within(x - across / 2, view.width - across), top: within(y - across * 0.31, view.height - across / 2) };
}

/** The goalkeeper's and an added player's shirt was never read, so there is none to show. */
const shirtOf = (player: string) => player === "gk" ? "GK" : player.startsWith("x") ? "?" : player;

/** App spec 1470: a player's number on the video. A dashed ring is one the app is only carrying. */
export function NumberTag({ tag, shirts, x, y, r }: { tag: TagSeen; shirts: boolean; x: number; y: number; r: number }) {
  const text = shirts ? shirtOf(tag.player) : tag.tag;
  return <g role="img" aria-label={`Number ${text}, ${tag.sure ? "sure" : "not sure"}`}>
    <circle cx={x} cy={y} r={r} fill={tag.sure ? "var(--color-accent)" : "var(--color-ink-950)"} fillOpacity={tag.sure ? 1 : 0.75} stroke={tag.sure ? "var(--color-ink-950)" : "var(--color-pin)"} strokeWidth={r * 0.16} strokeDasharray={tag.sure ? undefined : `${r * 0.4} ${r * 0.25}`} />
    <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={r * 1.15} fontWeight={700} fill={tag.sure ? "var(--color-ink-950)" : "white"}>{text}</text>
  </g>;
}
