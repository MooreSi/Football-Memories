import type { PitchSample } from "./veoPitch";

/* App spec 2300: who waits behind a goal is not playing.
 *
 * The next match's players, a substitute warming up and a team talk stand behind the goal line in a shirt like ours, and
 * kept our ring by it: the trained weights (spec 2140) may only take the other side's. On eight matches nobody playing was
 * behind the line this long but keepers and whoever takes a corner; five of the matches had nobody at all to take. */

export type Spell = { stretch: number; from: number; to: number };

/** This far behind the line (metres), this long (seconds), seen again within GAP_S; nearer the side line than CORNER_M is a corner. */
const BEHIND_M = 1, LEAST_S = 6, GAP_S = 1.5, CORNER_M = 6;

/** When each person stays behind a goal line. */
export function behindGoal(people: { samples: PitchSample[] }[], size: { length_m: number; width_m: number }): Spell[] {
  const out: Spell[] = [];
  people.forEach((p, stretch) => {
    let spell: PitchSample[] = [];
    const close = () => {
      const from = spell[0]?.t ?? 0, to = spell[spell.length - 1]?.t ?? 0, across = spell.map(s => s.y).sort((a, b) => a - b)[spell.length >> 1];
      if (to - from >= LEAST_S && across >= CORNER_M && across <= size.width_m - CORNER_M) out.push({ stretch, from, to });
      spell = [];
    };
    for (const s of p.samples) {
      const behind = s.x < -BEHIND_M || s.x > size.length_m + BEHIND_M;
      if (!behind || (spell.length && s.t - spell[spell.length - 1].t >= GAP_S)) close();
      if (behind) spell.push(s);
    }
    close();
  });
  return out;
}
