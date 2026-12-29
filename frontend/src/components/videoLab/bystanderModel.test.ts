import { describe, expect, it } from "vitest";
import { awayByWeights, printLooks, type Model } from "./bystanderModel";
import shipped from "./bystanderWeights.json";
import { labTimeline, type TeamInputs } from "./decisions";
import type { PeopleDoc } from "./identityLayer";
import type { KitPrototype } from "./kits";
import { LOOKS } from "./refereeLooks";
import { officialsTimeline, officialsView, pitchOfficials, stretches } from "./officials";
import type { RefereeInputs } from "./refereeModel";
import type { PitchPerson } from "./veoPitch";

// Ten a side in blue and in yellow; a coach in a blue coat, taller than all of them, who stands behind the far line.
const SIZE = { length_m: 100, width_m: 60 }, S = 180, eye = { x: 50, y: -3, up: 5 }, COACH = 31;
const BLUE = [90, 130, 90], YELLOW = [180, 125, 190];
const kit = (team: "own" | "opponent", lab: number[]) => ({ id: team, team, role: "player", lab, samples: 50, source: "auto" }) as unknown as KitPrototype;
const kits = [kit("own", YELLOW), kit("opponent", BLUE)];
type Who = { id: number; lab: number[]; tall: number; at: (t: number) => [number, number] };
const play = (t: number) => 50 + 30 * Math.sin(t / 14);
const players: Who[] = Array.from({ length: 20 }, (_, i) => ({ id: i + 1, lab: i % 2 ? YELLOW : BLUE, tall: 1.4, at: t => [play(t) + 12 * Math.sin(i * 2.4 + t / 6), 30 + 20 * Math.cos(i * 1.7 + t / 8)] }));
const coach: Who = { id: COACH, lab: BLUE, tall: 1.85, at: t => [40 + .2 * Math.sin(t / 9), 61.5] };

function scene(all: Who[]) {
  const people: PitchPerson[] = all.map(w => ({ id: w.id, samples: Array.from({ length: S * 3 }, (_, k) => { const t = k / 3, [x, y] = w.at(t); return { t, x, y, vx: 0, vy: 0, follow: w.id, lab: w.lab }; }) }));
  const rows = people.flatMap((p, i) => p.samples.map(s => { const h = all[i].tall / Math.hypot(s.x - eye.x, s.y - eye.y, eye.up); return { track_id: p.id, time_s: s.t, image_box: [.4, .5 - h / 2, .45, .5 + h / 2] }; })) as unknown as RefereeInputs["rows"];
  const doc = { version: 1, source_sha256: "s", dims: 2, encoding: "int8/127 base64", identities: all.map(w => ({ id: w.id, pieces: [{ track_id: w.id, start_s: 0, end_s: S }], views: Array.from({ length: S / 2 }, (_, k) => ({ track_id: w.id, time_s: k * 2, q: w === coach ? btoa("\x64\x00") : btoa("\x00\x64") })) })) } as unknown as PeopleDoc;
  return { people, parts: people.flatMap(stretches), inputs: { rows, people: doc, eye } };
}
// Away: a coat by his fingerprint (the first number of it), and standing still (`still`), each worth 4 of the 2 he needs.
const inputs22 = LOOKS.length, only = (at: number, n = inputs22 + 1) => Array.from({ length: n }, (_, i) => i === at ? 5 : 0);
const small: Model = { nets: [{ mu: only(-1), sd: only(-1).map(() => 1), a: [only(inputs22), only(LOOKS.indexOf("still"))], b: [0, 0], c: [2, 2], d: -1 }], dims: 2, directions: btoa("\x01\x00"), middle: [0] };
const who = (found: { stretch: number }[] | null, parts: { track: number }[]) => [...new Set((found ?? []).map(f => parts[f.stretch].track))];

describe("bystanderModel (spec 2140)", () => {
  it("finds the coach in the other side's colour behind the line, and no player", () => {
    const { parts, inputs } = scene([...players, coach]), found = awayByWeights(parts, new Set(), SIZE, kits, inputs, undefined, small);
    expect(who(found, parts)).toEqual([COACH]);
    expect(found.reduce((a, f) => a + f.to - f.from, 0)).toBeGreaterThan(S * .8);
    expect(found.every(f => f.role === "other")).toBe(true);
  });
  it("leaves out keepers and whoever you labelled", () => {
    const { parts, inputs } = scene([...players, coach]), his = parts.findIndex(p => p.track === COACH);
    expect(awayByWeights(parts, new Set([his]), SIZE, kits, inputs, undefined, small)).toEqual([]);
    expect(awayByWeights(parts, new Set(), SIZE, kits, inputs, k => k === his ? -1 : 0, small)).toEqual([]);
  });
  it("says nothing without both teams' kits", () => {
    const { parts, inputs } = scene([...players, coach]);
    expect(awayByWeights(parts, new Set(), SIZE, [kits[0]], inputs, undefined, small)).toEqual([]);
  });
  it("reads a fingerprint along the trained directions, and nothing from none or from one of another size", () => {
    const model = { nets: [], dims: 2, directions: btoa(String.fromCharCode(1, 2, 255, 0)), middle: [1, 0] };
    expect(printLooks(new Float32Array([3, 4]), model)).toEqual([10, -3]);
    expect(printLooks(null, model)).toBeNull();
    expect(printLooks(new Float32Array([3, 4, 5]), model)).toBeNull();
  });
  it("does not judge somebody without a fingerprint", () => {
    const { parts, inputs } = scene([...players, coach]), blind = { ...inputs, people: { ...inputs.people, identities: inputs.people.identities.map(p => ({ ...p, views: [] })) } };
    expect(awayByWeights(parts, new Set(), SIZE, kits, blind, undefined, small)).toEqual([]);
  });
  it("ships weights that fit what is measured", () => {
    expect(atob(shipped.directions).length).toBe(shipped.dims * shipped.middle.length);
    for (const n of shipped.nets) { expect(n.mu.length).toBe(LOOKS.length + shipped.middle.length); expect(n.a.every(row => row.length === n.mu.length)).toBe(true); }
  });
});

describe("bystanders on the pitch (spec 2140)", () => {
  const { people, parts } = scene([...players, coach]), his = parts.findIndex(p => p.track === COACH), one = parts.findIndex(p => p.track === 1);
  const kitted = { at: (track: number) => ({ team: "opponent" as const, role: "player" as const, source: track === 5 ? "you" as const : "kit" as const, confidence: .8 }), tracks: new Map() } as unknown as Parameters<typeof officialsTimeline>[0];
  it("takes the team off him for as long as he is one, in the video and on the pitch; your label stays", () => {
    const found = pitchOfficials(people, SIZE, kits, [], () => [{ stretch: his, from: 10, to: 60, score: 3, role: "other" }, { stretch: parts.findIndex(p => p.track === 5), from: 0, to: 100, score: 3, role: "other" }]);
    const timeline = officialsTimeline(kitted, t => t, people, found, new Set([5])), view = officialsView(found);
    expect(timeline.at(COACH, 30)).toMatchObject({ team: null, role: "other" });
    expect(timeline.at(COACH, 100)?.team).toBe("opponent");
    expect(timeline.at(5, 30)?.team).toBe("opponent");
    expect(view(COACH, 30, { info: kitted.at(COACH, 30), basis: "kit" }).info).toMatchObject({ team: null, role: "other" });
  });
  it("never takes our own ring away: on film those were nearly all our players beside a grown-up", () => {
    const ours = { at: () => ({ team: "own" as const, role: "player" as const, source: "kit" as const, confidence: .8 }), tracks: new Map() } as unknown as Parameters<typeof officialsTimeline>[0];
    const found = pitchOfficials(people, SIZE, kits, [], () => [{ stretch: his, from: 10, to: 60, score: 3, role: "other" }]);
    expect(officialsTimeline(ours, t => t, people, found, new Set()).at(COACH, 30)?.team).toBe("own");
    expect(officialsView(found)(COACH, 30, { info: ours.at(COACH, 30), basis: "follow" })).toEqual({ info: ours.at(COACH, 30), basis: "follow" });
  });
  it("never makes a bystander of the referee", () => {
    const found = pitchOfficials(people, SIZE, kits, [], () => [{ stretch: one, from: 10, to: 60, score: 3 }, { stretch: one, from: 40, to: 80, score: 9, role: "other" }]).get(1)!;
    expect(found.filter(o => o.role === "other").every(o => o.from >= 60)).toBe(true);
    expect(found.some(o => o.role === "referee" && o.from === 10 && o.to === 60)).toBe(true);
  });
  it("reaches the rings: in the other side's colour on the pitch, he has their ring until the weights judge him", () => {
    const near: Who = { ...coach, at: t => [40 + 4 * Math.sin(t / 5), 52 + 3 * Math.cos(t / 5)] }, { people: all, inputs: given } = scene([...players, near]);
    const vec = (id: number) => { let r = id * 7919; const v = Array.from({ length: shipped.dims }, () => { r = (r * 1103515245 + 12345) % 2147483648; return Math.floor(r / 65536) % 255 - 127; }); return btoa(String.fromCharCode(...v.map(x => x & 255))); };
    // His fingerprint lies where the shipped weights put bystanders: along their own directions, by the sign that raises the score.
    const raw = atob(shipped.directions), at = (d: number, k: number) => (raw.charCodeAt(d * shipped.dims + k) << 24) >> 24;
    const lift = shipped.middle.map((_, d) => shipped.nets.reduce((a, n) => a + n.c.reduce((s, c, h) => s + c * n.a[h][LOOKS.length + d] / n.sd[LOOKS.length + d], 0), 0));
    const sum = Array.from({ length: shipped.dims }, (_, k) => lift.reduce((s, l, d) => s + l * at(d, k), 0)), top = Math.max(...sum.map(Math.abs)), coat = btoa(String.fromCharCode(...sum.map(v => Math.round(v / top * 127) & 255)));
    const looks = { ...given.people, dims: shipped.dims, identities: given.people.identities.map(p => ({ ...p, views: p.views.map(v => ({ ...v, q: p.id === COACH ? coat : vec(p.id) })) })) };
    const lab = new Map([...players, near].map(w => [w.id, w.lab])), observations = given.rows.map(r => ({ ...r, colour_lab: lab.get(r.track_id), split: "validation" }));
    const run = { assignments: { image_width: 1920, image_height: 1080, observations }, dense: undefined, appearance: undefined, review: null, camera: undefined, automaticBoundaries: [], remembered: [], pitch: all, pitchSize: SIZE, people: undefined } as unknown as TeamInputs;
    const red = (i: TeamInputs, id: number) => { const rings = labTimeline(i, observations as unknown as Parameters<typeof labTimeline>[1], kits, new Set()); return Array.from({ length: S }, (_, t) => rings.at(id, t)).filter(r => r?.team === "opponent" && r.role === "player").length; };
    expect(red(run, COACH)).toBeGreaterThan(S * .9);
    expect(red({ ...run, eye, looks }, COACH)).toBeLessThan(S * .1);
  });
});
