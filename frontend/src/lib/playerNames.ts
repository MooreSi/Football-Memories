import type { HudlMatch } from "../api/hudl";
import { plainKey } from "./codes";
import { looksLikePlayer } from "./hudlPlayer";

/** Owner request 4 December 2026: coaches tag one child under several spellings
 *  ("Sammy Exampel", "Sami Example"); counted apart, the player and their numbers split.
 *  Spellings close enough to be a slip are one player, named by the spelling tagged in the
 *  most matches (then the most moments). Two spellings tagged in the same match are two
 *  players and never merge. Returns other spelling -> chosen spelling, both as `plainKey`. */
export function playerSpellings(library: HudlMatch[]): Map<string, string> {
  const matches = new Map<string, Set<string>>(), moments = new Map<string, number>();
  for (const m of library) for (const t of m.moments ?? []) {
    const code = plainKey(t.category);
    if (!looksLikePlayer(code)) continue;
    if (!matches.has(code)) matches.set(code, new Set());
    matches.get(code)!.add(m.id);
    moments.set(code, (moments.get(code) ?? 0) + 1);
  }
  const names = [...matches.keys()].sort();
  const pairs: [number, string, string][] = [];
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
    const s = likeness(names[i], names[j]);
    if (s !== null) pairs.push([s, names[i], names[j]]);
  }
  pairs.sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1]) || a[2].localeCompare(b[2]));
  // Closest pairs first, so a borderline pair cannot pull two players together.
  const group = new Map(names.map(n => [n, [n]]));
  const together = (a: string[], b: string[]) => a.some(x => b.some(y => [...matches.get(x)!].some(id => matches.get(y)!.has(id))));
  for (const [, x, y] of pairs) {
    const a = group.get(x)!, b = group.get(y)!;
    if (a === b || together(a, b)) continue;
    const joined = [...a, ...b];
    for (const n of joined) group.set(n, joined);
  }
  const out = new Map<string, string>();
  for (const members of new Set(group.values())) {
    if (members.length < 2) continue;
    const best = [...members].sort((a, b) => matches.get(b)!.size - matches.get(a)!.size || moments.get(b)! - moments.get(a)! || a.localeCompare(b))[0];
    for (const n of members) if (n !== best) out.set(n, best);
  }
  return out;
}

// Familiar forms that are not simply the start of the full name (Ben/Benjamin is).
const FAMILIAR: Record<string, string> = { OLLIE: "OLIVER", ALFIE: "ALFRED", FREDDIE: "FREDERICK", CHARLIE: "CHARLES", ZAK: "ZACHARY", ZACH: "ZACHARY", JAKE: "JACOB", JOE: "JOSEPH", BILLY: "WILLIAM", HARRY: "HENRY" };
const parts = (code: string) => code.replace(/'/g, "").split(/[\s-]+/).filter(Boolean);

/** How far apart two names are (0 = the same letters), or null when they are not one player. */
function likeness(a: string, b: string): number | null {
  const x = parts(a), y = parts(b);
  if (x.join("") === y.join("")) return 0;
  if (x.length !== y.length) return null;
  let total = 0;
  for (let i = 0; i < x.length; i++) {
    const s = wordLikeness(x[i], y[i], i === 0);
    if (s === null) return null;
    total += s;
  }
  return total <= 3 ? total : null;
}

function wordLikeness(a: string, b: string, first: boolean): number | null {
  if (a === b) return 0;
  if (first && (FAMILIAR[a] === b || FAMILIAR[b] === a)) return 1;
  if (first && Math.min(a.length, b.length) >= 3 && (a.startsWith(b) || b.startsWith(a))) return 1;
  const d = editDistance(a, b);
  return d <= (Math.min(a.length, b.length) <= 4 ? 1 : 2) ? d : null;
}

/** Edits (insert, delete, change, swap two neighbours) turning a into b. */
function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
