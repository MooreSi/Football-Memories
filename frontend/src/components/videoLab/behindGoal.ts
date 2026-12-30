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

/** App spec 2340: where the tracker keeps renaming a waiting team nobody stays six seconds. So the place is what stays: CROWD people in
 *  a team's shirt within NEAR_M of each other behind one line. `shirt` says who is in one: parents at the fence are not, and one of
 *  ours waiting for a restart beside them is playing (Wolves). CROWD_S: teams waiting stood there 20 seconds and more; players at a
 *  corner, their feet hidden and so placed behind the line, about six. */
const CROWD = 3, NEAR_M = 6, CROWD_S = 12;

export function crowdBehind(people: { samples: PitchSample[] }[], size: { length_m: number; width_m: number }, shirt: (stretch: number, t: number) => boolean): Spell[] {
  const took = new Map<number, number[]>();
  for (const end of [0, 1]) {
    const at = new Map<number, { stretch: number; t: number; y: number }[]>();
    people.forEach((p, stretch) => { for (const s of p.samples) {
      if (!(end ? s.x > size.length_m + BEHIND_M : s.x < -BEHIND_M) || s.y < CORNER_M || s.y > size.width_m - CORNER_M || !shirt(stretch, s.t)) continue;
      const k = Math.round(s.t * 3), list = at.get(k);
      if (list) list.push({ stretch, t: s.t, y: s.y }); else at.set(k, [{ stretch, t: s.t, y: s.y }]);
    } });
    const crowded = [...at].filter(([, here]) => here.some(a => new Set(here.filter(b => Math.abs(a.y - b.y) < NEAR_M).map(b => b.stretch)).size >= CROWD)).map(([k]) => k).sort((a, b) => a - b);
    for (let i = 0, j = 0; i < crowded.length; i = ++j) {
      while (j + 1 < crowded.length && (crowded[j + 1] - crowded[j]) / 3 <= GAP_S + 1 / 6) j++;
      if ((crowded[j] - crowded[i]) / 3 < CROWD_S) continue;
      for (let k = crowded[i]; k <= crowded[j]; k++) {
        const here = at.get(k) ?? [];
        // Between two crowded looks one or two may be all the tracker has: they are of it too.
        for (const p of here) if (here.length < CROWD || here.some(b => b !== p && Math.abs(b.y - p.y) < NEAR_M)) took.set(p.stretch, [...(took.get(p.stretch) ?? []), p.t]);
      }
    }
  }
  return [...took].flatMap(([stretch, times]) => {
    times.sort((a, b) => a - b);
    const out: Spell[] = [];
    for (const t of times) { const last = out[out.length - 1]; if (last && t - last.to < GAP_S) last.to = t; else out.push({ stretch, from: t, to: t }); }
    return out;
  });
}
