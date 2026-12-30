import { describe, expect, it } from "vitest";
import { labTimeline, type TeamInputs } from "./decisions";
import type { PeopleDoc } from "./identityLayer";
import type { KitPrototype } from "./kits";
import type { Observation } from "./labTypes";
import { pitchOfficials, officialsTimeline, officialsView, stretches } from "./officials";
import { cameraEye, heights } from "./refereeLooks";
import { judge, refereeByWeights } from "./refereeModel";
import type { PitchPerson } from "./veoPitch";
import type { VeoGeometry } from "./veoPitch";

// Ten players a side in blue and in yellow and one man in black who follows play; a coach in black who stands by the
// line; three minutes at three looks a second. The camera is behind the near line.
const SIZE = { length_m: 100, width_m: 60 }, S = 180, eye = { x: 50, y: -3, up: 5 };
const BLUE = [90, 130, 90], YELLOW = [180, 125, 190], BLACK = [40, 128, 126];
const kit = (team: "own" | "opponent", lab: number[]) => ({ id: team, team, role: "player", lab, samples: 50, source: "auto" }) as unknown as KitPrototype;
const kits = [kit("own", BLUE), kit("opponent", YELLOW)];
type Who = { id: number; lab: number[]; tall: number; at: (t: number) => [number, number] };
const play = (t: number) => 50 + 30 * Math.sin(t / 14);
const players: Who[] = Array.from({ length: 20 }, (_, i) => ({ id: i + 1, lab: i % 2 ? YELLOW : BLUE, tall: 1.4, at: t => [play(t) + 12 * Math.sin(i * 2.4 + t / 6), 30 + 20 * Math.cos(i * 1.7 + t / 8)] }));
const REF = 30, COACH = 31;
const ref: Who = { id: REF, lab: BLACK, tall: 1.85, at: t => [play(t) - 6 + 4 * Math.sin(t / 5), 30 + 9 * Math.sin(t / 9)] };
const coach: Who = { id: COACH, lab: BLACK, tall: 1.85, at: t => [40 + .3 * Math.sin(t / 7), .8] };

function scene(all: Who[]) {
  const people: PitchPerson[] = all.map(w => ({ id: w.id, samples: Array.from({ length: S * 3 }, (_, k) => { const t = k / 3, [x, y] = w.at(t); return { t, x, y, vx: 0, vy: 0, follow: w.id, lab: w.lab }; }) }));
  const rows = people.flatMap((p, i) => p.samples.map(s => { const h = all[i].tall * .25 / Math.hypot(s.x - eye.x, s.y - eye.y, eye.up) * 4; return { track_id: p.id, time_s: s.t, image_box: [.4, .5 - h / 2, .45, .5 + h / 2] }; })) as unknown as Observation[];
  const print = (id: number) => { let r = id * 7919; return btoa(String.fromCharCode(...Array.from({ length: 32 }, () => { r = (r * 1103515245 + 12345) % 2147483648; return Math.floor(r / 65536) % 256; }))); };
  const doc: PeopleDoc = { version: 1, source_sha256: "s", dims: 32, encoding: "int8/127 base64", identities: all.map(w => ({ id: w.id, pieces: [{ track_id: w.id, start_s: 0, end_s: S }], views: Array.from({ length: S / 2 }, (_, k) => ({ track_id: w.id, time_s: k * 2, q: print(w.id) })) })) } as unknown as PeopleDoc;
  return { people, parts: people.flatMap(stretches), inputs: { rows, people: doc, eye } };
}
const share = (found: { stretch: number; from: number; to: number }[], parts: { track: number }[], id: number) => found.filter(f => parts[f.stretch].track === id).reduce((a, f) => a + f.to - f.from, 0) / S;

describe("refereeModel (spec 2090)", () => {
  it("weighs what it is given, clipped to five deviations", () => {
    const net = { mu: [1, 0], sd: [2, 1], a: [[1, 0], [0, 2]], b: [0, .5], c: [3, 1], d: .25 };
    expect(judge([net], [3, .5])).toBeCloseTo(.25 + 3 * Math.tanh(1) + Math.tanh(1.5), 9);
    expect(judge([net], [1e6, 0])).toBeCloseTo(.25 + 3 * Math.tanh(5) + Math.tanh(.5), 9);
  });
  it("measures height against the others at that moment, distance allowed for, and never off a cut-off box", () => {
    const { parts, inputs } = scene([...players, ref]), tall = heights(parts, inputs.rows, eye), his = parts.find(p => p.track === REF)!.samples[30];
    expect(tall.get(his)).toBeCloseTo(1.85 / 1.4, 5);
    const cut = inputs.rows.map(r => r.track_id === REF ? { ...r, image_box: [.4, .7, .45, .999] } : r) as typeof inputs.rows;
    expect(heights(parts, cut, eye).has(his)).toBe(false);
  });
  it("finds the man in black who follows play, not the coach in black by the line, and no player", () => {
    const { parts, inputs } = scene([...players, ref, coach]), found = refereeByWeights(parts, new Set(), SIZE, kits, inputs)!;
    expect(share(found, parts, REF)).toBeGreaterThan(.8);
    expect(found.every(f => parts[f.stretch].track === REF)).toBe(true);
  });
  it("names nobody when the referee is not seen", () => {
    const { parts, inputs } = scene([...players, coach]);
    expect(refereeByWeights(parts, new Set(), SIZE, kits, inputs)).toEqual([]);
  });
  it("cannot judge without both teams' kits or without anybody's looks", () => {
    const { parts, inputs } = scene([...players, ref]);
    expect(refereeByWeights(parts, new Set(), SIZE, [kits[0]], inputs)).toBeNull();
    expect(refereeByWeights(parts, new Set(), SIZE, kits, { ...inputs, people: { ...inputs.people, identities: [] } })).toBeNull();
  });
  it("never has two referees at once, and takes your word over its own", () => {
    const { parts, inputs } = scene([...players, ref, { ...ref, id: 40, at: t => { const [x, y] = ref.at(t); return [x + 8, y + 5]; } }]);
    const found = refereeByWeights(parts, new Set(), SIZE, kits, inputs, i => parts[i].track === 40 ? 1 : parts[i].track === REF ? -1 : 0)!;
    expect(found.length).toBeGreaterThan(0);
    expect(found.every(f => parts[f.stretch].track === 40)).toBe(true);
    const free = refereeByWeights(parts, new Set(), SIZE, kits, inputs)!;
    for (const a of free) for (const b of free) if (a !== b) expect(Math.min(a.to, b.to) - Math.max(a.from, b.from)).toBeLessThanOrEqual(0.001);
  });
});

describe("the referee by weights on the pitch (spec 2090)", () => {
  const { people } = scene([...players, ref]);
  it("uses the weights' answer in place of the position rule, and the rule when they cannot judge", () => {
    const only = (found: ReturnType<typeof pitchOfficials>) => [...found].flatMap(([id, l]) => l.filter(o => o.role === "referee").map(() => id));
    const parts = people.flatMap(stretches), three = parts.findIndex(p => p.track === 3);
    expect(only(pitchOfficials(people, SIZE, kits, [], () => [{ stretch: three, from: 10, to: 20, score: 3 }]))).toEqual([3]);
    expect(only(pitchOfficials(people, SIZE, kits, [], () => []))).toEqual([]);
    expect(only(pitchOfficials(people, SIZE, kits, [], () => null))).toEqual(only(pitchOfficials(people, SIZE, kits, [])));
    expect(only(pitchOfficials(people, SIZE, kits, []))).toEqual([REF]);
  });
  it("lets no shirt colour or look-alike make a second referee once the weights have judged; your label stays", () => {
    const inner = { at: (track: number) => ({ team: null, role: "referee" as const, source: track === 5 ? "you" as const : "kit" as const, confidence: .7 }), tracks: new Map() } as unknown as Parameters<typeof officialsTimeline>[0];
    const judged = pitchOfficials(people, SIZE, kits, [], () => []), rule = new Map(), timeline = officialsTimeline(inner, t => t, people, judged, new Set([5]));
    expect(timeline.at(4, 50)).toBeUndefined();
    expect(timeline.at(5, 50)?.role).toBe("referee");
    expect(officialsTimeline(inner, t => t, people, rule, new Set()).at(4, 50)?.role).toBe("referee");
    expect(officialsView(judged)(4, 50, { info: inner.at(4, 50)!, basis: "kit" })).toEqual({ basis: null });
  });
  it("reaches the rings: a referee who mostly stands, whom the position rule takes for a coach, is found once the run says where the camera stands", () => {
    const { people: all, inputs } = scene([...players, { ...ref, at: t => [50 + 8 * Math.sin(t / 20), 30 + 3 * Math.sin(t / 15)] }]);
    const given = { assignments: { image_width: 1920, image_height: 1080, observations: inputs.rows.map(r => ({ ...r, colour_lab: BLACK })) }, dense: undefined, appearance: undefined, review: null, camera: undefined, automaticBoundaries: [], remembered: [], people: inputs.people, pitch: all, pitchSize: SIZE } as unknown as TeamInputs;
    const ringed = (i: TeamInputs) => { const rings = labTimeline(i, [], kits, new Set()); return Array.from({ length: S }, (_, t) => rings.at(REF, t)?.role).filter(r => r === "referee").length; };
    expect(ringed(given)).toBe(0);
    expect(ringed({ ...given, eye, looks: inputs.people })).toBeGreaterThan(S * .8);
    expect(ringed({ ...given, eye })).toBe(0);
  });
  it("keeps his ring where the whole-pitch view sees only grass and the weights are unsure, by his colours on the match video (spec 2190)", () => {
    const { people: all, inputs } = scene([...players, ref]), GRASS = [147, 110, 153], away = (t: number) => t > 60 && t < 64, him = all.find(p => p.id === REF)!;
    // Four seconds of him on another whole-pitch track, no taller than a player, in the colour of the grass, and with no fingerprint.
    const lost: PitchPerson = { id: 99, samples: him.samples.filter(s => away(s.t)).map(s => ({ ...s, lab: GRASS })) };
    him.samples = him.samples.filter(s => !away(s.t));
    const colour = new Map([...players, ref].map(w => [w.id, w.lab])), short = (b: number[]) => [b[0], b[3] - (b[3] - b[1]) * 1.3 / 1.85, b[2], b[3]];
    const looks = { ...inputs.people, identities: inputs.people.identities.map(p => p.id === REF ? { ...p, views: p.views.filter(v => !away(v.time_s)) } : p) };
    const page = (his: number[]) => {
      const observations = inputs.rows.map(r => ({ ...r, colour_lab: r.track_id === REF && away(r.time_s) ? his : colour.get(r.track_id), ...(r.track_id === REF && away(r.time_s) ? { image_box: short(r.image_box!) } : {}) }));
      const rings = labTimeline({ assignments: { image_width: 1920, image_height: 1080, observations }, dense: undefined, appearance: undefined, review: null, camera: undefined, automaticBoundaries: [], remembered: [], people: looks, pitch: [...all, lost], pitchSize: SIZE, eye, looks } as unknown as TeamInputs, [], kits, new Set());
      return [50, 61, 62, 63, 70].map(t => rings.at(REF, t)?.role ?? null);
    };
    expect(page(BLACK)).toEqual(Array(5).fill("referee"));
    // Somebody in other colours has his label: the weights' doubt stands.
    expect(page(YELLOW).slice(1, 4)).toEqual([null, null, null]);
  });
  it("holds your label on the man you clicked, and leaves whoever was joined to him to the weights (spec 2350)", () => {
    // You click the referee in the first minute (label 29). He then becomes 30, and a coach in black who walks on is joined to 29 as one person.
    const FIRST = 29, seen = scene([...players, ref, coach]), name = (id: number, t: number) => id === REF && t < 60 ? FIRST : id, on = (id: number, t: number) => id !== COACH || t >= 60;
    const pitch = seen.people.map(p => ({ ...p, samples: p.samples.filter(s => on(p.id, s.t)).map(s => ({ ...s, follow: name(p.id, s.t) })) }));
    const colour = new Map([...players, ref, coach].map(w => [w.id, w.lab]));
    const observations = seen.inputs.rows.filter(r => on(r.track_id, r.time_s)).map(r => ({ ...r, colour_lab: colour.get(r.track_id), track_id: name(r.track_id, r.time_s) }));
    const views = (id: number, from: number, to: number) => seen.inputs.people.identities.find(p => p.id === id)!.views.filter(v => v.time_s >= from && v.time_s < to).map(v => ({ ...v, track_id: name(id, v.time_s) }));
    const looks = { ...seen.inputs.people, identities: [...seen.inputs.people.identities.filter(p => p.id < FIRST),
      { id: FIRST, pieces: [{ track_id: FIRST, start_s: 0, end_s: 60 }, { track_id: COACH, start_s: 60, end_s: S }], views: [...views(REF, 0, 60), ...views(COACH, 60, S)] },
      { id: REF, pieces: [{ track_id: REF, start_s: 60, end_s: S }], views: views(REF, 60, S) }] } as unknown as PeopleDoc;
    const review = { track_labels: [{ track_id: FIRST, team: null, role: "referee" }] };
    const rings = labTimeline({ assignments: { image_width: 1920, image_height: 1080, observations }, dense: undefined, appearance: undefined, review, camera: undefined, automaticBoundaries: [], remembered: [], people: looks, pitch, pitchSize: SIZE, eye, looks } as unknown as TeamInputs, observations as unknown as Parameters<typeof labTimeline>[1], kits, new Set());
    const held = (id: number, from: number, to: number) => { let n = 0; for (let t = from; t < to; t++) if (rings.at(id, t)?.role === "referee") n++; return n / (to - from); };
    expect(rings.at(FIRST, 30)).toMatchObject({ role: "referee", source: "you" });
    expect(held(FIRST, 0, 60)).toBe(1);
    expect(held(COACH, 60, S)).toBe(0);
    expect(held(REF, 60, S)).toBeGreaterThan(.8);
  });
  it("knows where the camera stands from Veo's own calibration, and says when it does not", () => {
    const g = { pitch: SIZE, view: { camera_m: [-.5, -4.5, -33] } } as unknown as VeoGeometry;
    expect(cameraEye(g)).toEqual({ x: 49.5, y: -3, up: 4.5 });
    expect(cameraEye({ pitch: SIZE, view: {} } as unknown as VeoGeometry)).toBeUndefined();
    expect(cameraEye(undefined)).toBeUndefined();
  });
});
