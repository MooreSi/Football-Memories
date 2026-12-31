import { createContext, useContext } from "react";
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

/** The top of somebody's hair in the whole-pitch picture, taking them for a tall child: too high is only a longer line. */
export const headInView = (view: VeoGeometry["view"], foot: number) => foot - heightInView(view, foot) * 1.16;

/** Where a tag goes so the whole player shows: clear above their head on a short line down to it, or below their
 *  boots where the picture has no room above. */
export function tagPlace(head: number, foot: number, r: number): { y: number; stem: [number, number] | null } {
  const y = head - r * 1.7;
  return y - r * 1.1 >= 0 ? { y, stem: [y + r, head] } : { y: foot + r * 1.9, stem: null };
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
/** What a player's tag reads: the app's own number, or the shirt's where you chose shirt numbers. */
export const tagText = (tag: Pick<TagSeen, "player" | "tag">, shirts: boolean): string => shirts ? shirtOf(tag.player) : String(tag.tag);

/** Spec 2550 (owner): "mark the player shirt number to their actual position or player name if named in the app".
 *  Player Tags gives each player's caption at a moment of the film shown (its own time): name and position then. */
export const TagCaptions = createContext<((player: string, at: number) => string | undefined) | null>(null);

/** App spec 1470: a player's number on the video. A dashed ring is one the app is only carrying. */
export function NumberTag({ tag, shirts, x, head, foot, r, at = 0 }: { tag: TagSeen; shirts: boolean; x: number; head: number; foot: number; r: number; at?: number }) {
  const { y, stem } = tagPlace(head, foot, r);
  const text = tagText(tag, shirts), caption = useContext(TagCaptions)?.(tag.player, at);
  // Below the number when it sits above the head, above it when the number is down by the boots.
  const cy = stem ? y - r * 1.75 : y + r * 1.75, wide = caption ? caption.length * r * 0.62 + r : 0;
  return <g role="img" aria-label={`Number ${text}, ${tag.sure ? "sure" : "not sure"}${caption ? `, ${caption}` : ""}`}>
    {caption && <g aria-hidden>
      <rect x={x - wide / 2} y={cy - r * 0.62} width={wide} height={r * 1.24} rx={r * 0.62} fill="var(--color-ink-950)" fillOpacity={0.8} />
      <text x={x} y={cy} textAnchor="middle" dominantBaseline="central" fontSize={r * 0.95} fontWeight={600} fill="white">{caption}</text>
    </g>}
    {stem && <line x1={x} x2={x} y1={stem[0]} y2={stem[1]} stroke={tag.sure ? "var(--color-accent)" : "var(--color-pin)"} strokeWidth={r * 0.14} />}
    <circle cx={x} cy={y} r={r} fill={tag.sure ? "var(--color-accent)" : "var(--color-ink-950)"} fillOpacity={tag.sure ? 1 : 0.75} stroke={tag.sure ? "var(--color-ink-950)" : "var(--color-pin)"} strokeWidth={r * 0.16} strokeDasharray={tag.sure ? undefined : `${r * 0.4} ${r * 0.25}`} />
    <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={r * 1.15} fontWeight={700} fill={tag.sure ? "var(--color-ink-950)" : "white"}>{text}</text>
  </g>;
}
