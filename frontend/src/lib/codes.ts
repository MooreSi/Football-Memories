// A library holds some 300,000 tags under a few hundred codes, and pages compare them tag by
// tag: reading the text each time froze the page for seconds (25 December 2026).
const PLAIN_LIMIT = 20_000;
const plain = new Map<string, string>();

/** A tag code as the helper merges spellings (spec 230): case and spacing ignored. */
export function plainKey(code: string): string {
  let key = plain.get(code);
  if (key === undefined) {
    key = code.split(/\s+/).filter(Boolean).join(" ").toUpperCase();
    if (plain.size >= PLAIN_LIMIT) plain.clear();
    plain.set(code, key);
  }
  return key;
}

// Owner request 4 December 2026: other spellings of one player (lib/playerNames), set when
// the Hudl library loads, so every stored name (notebook, goal scorers, minutes, the chosen
// player) compares equal to the spelling now shown.
let aliases = new Map<string, string>(), version = 0;
export function setCodeAliases(next: Map<string, string>): void {
  if (next.size !== aliases.size || [...next].some(([from, to]) => aliases.get(from) !== to)) version += 1;
  aliases = next;
}
/** Changes when the spellings do: what was worked out by `codeKey` before then is out of date. */
export const codesVersion = (): number => version;

/** Tag codes compared case- and spacing-blind, with a player's other spellings as one. */
export function codeKey(code: string): string {
  const key = plainKey(code);
  return aliases.get(key) ?? key;
}
export function sameCode(a: string, b: string): boolean {
  return codeKey(a) === codeKey(b);
}
