import type { HudlMoment } from "../api/hudl";
import { codeKey } from "./codes";
import { codeSides } from "./matchProfile";

/** Owner request 2026-12-08: where a Hudl match was played. Each third-entry tag names the side
 *  with the ball and the third it is in from that side's view, so "OPPOSITION ATTACKING THIRD
 *  ENTRY" and "<us> DEFENSIVE THIRD ENTRY" both put the ball in our third. The ball stays in that
 *  third until the next entry, a gap counting at most CAP_S (stoppages, untagged spells) and
 *  stopping at END HALF. The middle third straddles halfway, so this is thirds, never halves. */
export type Territory = { ours: number; middle: number; theirs: number; oursPct: number; middlePct: number; theirsPct: number };

const CAP_S = 30;
type Zone = "ours" | "middle" | "theirs";
const ZONES: Record<"ours" | "theirs", Record<string, Zone>> = {
  ours: { "DEFENSIVE THIRD ENTRY": "ours", "MIDFIELD THIRD ENTRY": "middle", "ATTACKING THIRD ENTRY": "theirs" },
  theirs: { "DEFENSIVE THIRD ENTRY": "theirs", "MIDFIELD THIRD ENTRY": "middle", "ATTACKING THIRD ENTRY": "ours" },
};

export function territory(moments: HudlMoment[], club: string | null): Territory | null {
  const place = codeSides(moments, club);
  const marks: { time: number; zone: Zone | null }[] = [];
  for (const m of moments) {
    const code = codeKey(m.category);
    if (code === "END HALF") { marks.push({ time: m.time_s, zone: null }); continue; }
    const { side, stem } = place(code);
    const zone = side === "neutral" ? undefined : ZONES[side][stem];
    if (zone) marks.push({ time: m.time_s, zone });
  }
  marks.sort((a, b) => a.time - b.time);
  const time = { ours: 0, middle: 0, theirs: 0 };
  for (let i = 0; i + 1 < marks.length; i++) {
    const zone = marks[i].zone;
    if (zone) time[zone] += Math.min(CAP_S, Math.max(0, marks[i + 1].time - marks[i].time));
  }
  const total = time.ours + time.middle + time.theirs;
  if (total <= 0) return null;
  const oursPct = Math.round((time.ours / total) * 100);
  const theirsPct = Math.round((time.theirs / total) * 100);
  return { ...time, oursPct, middlePct: 100 - oursPct - theirsPct, theirsPct };
}

/** A lean is called when one end third holds 8 points more than the other. */
export const LEAN_POINTS = 8;
export function territoryVerdict(t: Territory, ours: string, theirs: string): string {
  const lean = t.theirsPct - t.oursPct;
  return lean >= LEAN_POINTS ? `Mostly in the ${theirs} third` : lean <= -LEAN_POINTS ? `Mostly in the ${ours} third` : "Played evenly between both ends";
}
