import type { KitPrototype } from "../videoLab/kits";
import type { MatchMoments } from "../videoLab/matchMoments";
import { beforeRules, matchKits, type LibraryVersion } from "./libraryVersion";

/* Spec 1290 (owner, 14 December 2026): one match, one set of corrections. A published whole match
 * is analysed in parts, and which of a part's two kits is ours used to come only from the record
 * (chosen per part from Veo's sides). On Easington the record said red on every part; the owner's
 * labels in part 1 said yellow, and the other five parts stayed the wrong way round. Now the team
 * player kits you taught in any part decide every part's side; the record is the last resort. */

export type Side = 0 | 1 | null;

/** How decided the taught kits must be (summed distance gaps, worker Lab a/b units) to name a side. */
const SIDE_MARGIN = 10;

/** Which of a part's two kits (the worker's kits_ab, a/b chroma) is ours, from the team player kits
 *  you taught: our kit nearer one of them, their kit nearer the other, each kit's gap summed. No
 *  answer without a taught team player kit, without two kits, or when the gaps do not decide. */
export function taughtSide(kitsAb: number[][] | null | undefined, taught: KitPrototype[]): Side {
  if (!kitsAb || kitsAb.length < 2) return null;
  const [k0, k1] = kitsAb;
  let lean = 0; // > 0: kit 0 is ours
  for (const k of taught) {
    if (k.role !== "player" || !k.team || k.lab.length < 3) continue;
    const [, a, b] = k.lab;
    const gap = Math.hypot(a - k1[0], b - k1[1]) - Math.hypot(a - k0[0], b - k0[1]); // > 0: nearer kit 0
    lean += k.team === "own" ? gap : -gap;
  }
  return Math.abs(lean) < SIDE_MARGIN ? null : lean > 0 ? 0 : 1;
}

/** A part's side: from the kits its own labels taught, else from the kits taught in the match's
 *  other parts, else the record's. */
export function partSide(kitsAb: number[][] | null | undefined, taughtHere: KitPrototype[], taughtElsewhere: KitPrototype[], record: Side): Side {
  return taughtSide(kitsAb, taughtHere) ?? taughtSide(kitsAb, taughtElsewhere) ?? record;
}

/** The side a stored library version was saved with, read from its model moments (id
 *  `moment-<kind>-<index>-...`, libraryVersion keeps it) against the part's match moments: the
 *  majority, or null when no model moment has a team. */
export function versionSide(version: LibraryVersion | null | undefined, file: MatchMoments | null | undefined): Side {
  if (!version || !file) return null;
  let kept = 0, swapped = 0;
  for (const tag of version.tags) {
    const found = /^moment-[a-z_]+-(\d+)-/.exec(tag.id);
    const moment = found ? file.moments[Number(found[1])] : undefined;
    if (!moment || !tag.team) continue;
    if ((tag.team === "own") === (moment.side === "own")) kept++; else swapped++;
  }
  return kept + swapped === 0 ? null : kept >= swapped ? 0 : 1;
}

export type PartState = { job_id: string; own_kit_index: Side; file: MatchMoments | null; version: LibraryVersion | null };

/** The parts whose library version is out of date: none saved yet, saved before the rules changed, or saved with a side that is not
 *  the one your labels now give (a part whose side cannot be read from its version is left alone). */
export function staleParts(parts: PartState[]): string[] {
  const versions = parts.map(p => p.version ? { ...p.version, job_id: p.version.job_id ?? p.job_id } : null);
  return parts.filter(p => {
    if (!p.version || beforeRules(p.version)) return true;
    const used = versionSide(p.version, p.file);
    if (used === null) return false;
    return partSide(p.file?.kits_ab, p.version.kits ?? [], matchKits(versions, p.job_id), p.own_kit_index) !== used;
  }).map(p => p.job_id);
}
