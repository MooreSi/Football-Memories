import { describe, expect, it } from "vitest";
import type { TrialMatch } from "../api/analysedMatches";
import type { HudlMatch } from "../api/hudl";
import type { AppTag } from "./appMatch";
import { OWN_KEYS } from "./namedPlayer";
import { EMPTY_SOURCE } from "./reelSource";
import { trialFootage } from "./trialFootage";
import { analysedOf, playerLabel, stillPicked, veoPlayerGroups, veoPlayerKinds, veoPlayers, type VeoSquad } from "./veoSource";

/* Spec 2100: players in the Reel Studio's Veo footage. Synthetic data only. */
const tag = (id: string, type: string, t: number) => ({ id, type, team: "own", time_s: t, end_s: t, evidence: "" }) as unknown as AppTag;
const game = (id: string, title: string, tags: AppTag[]) => ({ id, title, team: "RCW", analytics: tags, moments: tags.map((t) => ({ id: t.id, category: `RCW ${t.type}`, time_s: t.time_s, duration_s: 1 })),
  record: { id, veo_match_id: `veo-${id}`, match: {} } }) as unknown as TrialMatch;
const line = (player: string, did: Record<string, AppTag[]>) => ({ player, ...Object.fromEntries(OWN_KEYS.map((k) => [k, did[k] ?? []])) });
const squad = (match: TrialMatch, lines: unknown[], names: Record<string, string> = {}) => ({ match, names, found: { run: "r1", seconds: new Map(), tags: new Map([["x3", 12]]), credits: { lines } } }) as unknown as VeoSquad;
const asMatch = (t: TrialMatch) => ({ id: t.id, title: t.title, moments: trialFootage(t) }) as unknown as HudlMatch;

const goal = tag("g1", "goal", 100), shot = tag("s1", "shot", 98), pass = tag("p1", "pass", 20), taken = tag("p2", "pass", 40), hidden = tag("gone", "pass", 60);
const a = game("a", "261108 RCW vs Northgate CB", [goal, shot, pass, taken]);
const b = game("b", "261101 RCW vs Southgate", [tag("bp", "pass", 10), tag("bq", "pass", 30)]);
const squads = [
  squad(a, [line("7", { goals: [goal], shots: [shot], passes: [pass, hidden], received: [taken] }), line("8", { passes: [taken] }), line("gk", {}), line("x3", { passes: [taken] })], { "7": "Sam Example" }),
  squad(b, [line("9", { passes: [tag("bp", "pass", 10)] }), line("8", { passes: [tag("bq", "pass", 30)] })], { "9": "sam example" }),
];
const library = [asMatch(a), asMatch(b)];

describe("the players of the picked Veo games", () => {
  it("joins a named player's games, whatever the shirt, and keeps each unnamed shirt to its own game", () => {
    const a8 = "RCW vs Northgate CB, 8 November 2026", b8 = "RCW vs Southgate, 1 November 2026";
    expect(veoPlayers(squads, [])).toEqual([
      { key: "n:Sam Example", label: "Sam Example", count: 4 },
      { key: "a#8", label: "Shirt 8", group: a8, count: 1 },
      { key: "a#x3", label: "Player 12, shirt not read", group: a8, count: 1 },
      { key: "b#8", label: "Shirt 8", group: b8, count: 1 },
    ]);
  });
  it("needs no headings when one game is picked", () => {
    expect(veoPlayers([squads[0]], []).map((p) => [p.label, p.group])).toEqual([["Sam Example", undefined], ["Shirt 8", undefined], ["Player 12, shirt not read", undefined]]);
  });
  it("keeps a picked player on the list so it can be unpicked", () => {
    expect(veoPlayers([], ["n:Sam Example"])).toEqual([{ key: "n:Sam Example", label: "Sam Example", count: 0 }]);
    // Before its game has been worked out.
    expect([playerLabel("a#8", []), playerLabel("a#gk", []), playerLabel("a#x3", [])]).toEqual(["Shirt 8", "Goalkeeper", "Shirt not read"]);
  });
  it("counts only moments that can be cut, a pass received only when asked for", () => {
    const kinds = Object.fromEntries(veoPlayerKinds(squads, ["n:Sam Example"]).map((k) => [k.key, k.count]));
    expect(kinds).toEqual({ highlights: 1, goals: 1, shots: 1, passes: 2, received: 1 });
  });
  it("gives everything they did, oldest game first, and narrows to the kinds picked", () => {
    const ids = (players: string[], kinds: string[] = []) => veoPlayerGroups(library, squads, { ...EMPTY_SOURCE, players, kinds }).map((g) => [g.match.id, g.moments.map((m) => m.id)]);
    expect(ids(["n:Sam Example"])).toEqual([["b", ["bp"]], ["a", ["p1", "s1", "g1"]]]);
    expect(ids(["n:Sam Example"], ["goals"])).toEqual([["a", ["g1"]]]);
    expect(ids(["n:Sam Example", "a#8"], ["passes"])).toEqual([["b", ["bp"]], ["a", ["p1", "p2"]]]);
    expect(ids(["b#8"])).toEqual([["b", ["bq"]]]);
  });
  it("finds the analysed game behind a picked Veo match, and lets go of a shirt with its game", () => {
    expect(analysedOf([a, b], ["veo-a"])).toEqual([a]);
    expect(analysedOf([a, b], ["b"])).toEqual([b]);
    expect(analysedOf([b, a], ["veo-b", "a"])).toEqual([a, b]); // newest first
    expect(stillPicked(["n:Sam Example", "a#8", "b#8"], [b])).toEqual(["n:Sam Example", "b#8"]);
    expect(stillPicked(["n:Sam Example"], [])).toEqual([]);
  });
});
