import weights from "./bystanderWeights.json";
import type { KitPrototype } from "./kits";
import type { Stretch } from "./officials";
import { judge, measure, type Net, type RefereeInputs, type RefereePiece } from "./refereeModel";

/* App spec 2140: who is at the match but not playing in it, by trained weights.
 *
 * A coach or a parent in a coat of a team's colour gets that team's ring by his colour, and on a pitch whose far line is
 * hardly seen no place gives him away. Trained on 576 groups of pictures from eight matches read by eye, every match
 * scored by weights that never saw it: each ten seconds of everybody by what is measured for the referee (how tall he is
 * beside the others, how he moves, where he stands) and by his fingerprint along the 32 directions people differ most in. */

type Size = { length_m: number; width_m: number };
export type Model = { nets: Net[]; dims: number; directions: string; middle: number[] };

/** The score somebody needs: on a match the weights never saw, 87% of what is measured of such people goes, and 0.5% of players. */
export const SURE_AWAY = 2;

const read = new WeakMap<Model, Int8Array>();
/** A fingerprint along the trained directions; null for somebody without one, whom the weights hardly learnt from. */
export function printLooks(print: Float32Array | null, model: Model): number[] | null {
  if (!print || print.length !== model.dims) return null;
  let along = read.get(model);
  if (!along) { along = Int8Array.from(atob(model.directions), c => c.charCodeAt(0)); read.set(model, along); }
  return model.middle.map((m, d) => { let s = -m; for (let k = 0; k < model.dims; k++) s += print[k] * along[d * model.dims + k]; return s; });
}

/** When each stretch is somebody who is not playing. `skip`: the keepers; `told`: not 0 for a stretch you labelled. */
export function awayByWeights(parts: Stretch[], skip: ReadonlySet<number>, size: Size, kits: KitPrototype[], inputs: RefereeInputs, told: (stretch: number) => number = () => 0, model: Model = weights): RefereePiece[] {
  if (new Set(kits.filter(k => k.team && k.role === "player" && k.lab.length >= 3).map(k => k.team)).size < 2) return [];
  const { all, print } = measure(parts, size, kits, inputs), out: RefereePiece[] = [];
  all.forEach((p, k) => {
    if (skip.has(p.stretch) || told(p.stretch)) return;
    const looks = printLooks(print[k], model), score = looks ? judge(model.nets, [...p.x, ...looks]) : 0;
    if (score <= SURE_AWAY) return;
    const last = out[out.length - 1];
    if (last && last.stretch === p.stretch && p.from - last.to < .5) { last.to = p.to; last.score = Math.max(last.score, score); }
    else out.push({ stretch: p.stretch, from: p.from, to: p.to, score, role: "other" });
  });
  return out;
}
