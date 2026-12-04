/** A tag code as the helper merges spellings (spec 230): case and spacing ignored. */
export function plainKey(code: string): string {
  return code.split(/\s+/).filter(Boolean).join(" ").toUpperCase();
}

// Owner request 4 December 2026: other spellings of one player (lib/playerNames), set when
// the Hudl library loads, so every stored name (notebook, goal scorers, minutes, the chosen
// player) compares equal to the spelling now shown.
let aliases = new Map<string, string>();
export function setCodeAliases(next: Map<string, string>): void {
  aliases = next;
}

/** Tag codes compared case- and spacing-blind, with a player's other spellings as one. */
export function codeKey(code: string): string {
  const key = plainKey(code);
  return aliases.get(key) ?? key;
}
export function sameCode(a: string, b: string): boolean {
  return codeKey(a) === codeKey(b);
}
