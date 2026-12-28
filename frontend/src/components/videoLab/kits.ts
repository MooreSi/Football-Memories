import type { Official } from "./officials";
import type { AppearanceTrack, Assignment, Observation, Role, Team, TrackLabel } from "./labTypes";

/**
 * Team by shirt colour, moment by moment (spec 660).
 *
 * Tracklets are short and the tracker sometimes swaps one player for another, so a label on a
 * tracklet cannot simply colour the whole tracklet. Instead each sampled detection is matched to
 * the kits you have labelled (worker `colour_lab`: OpenCV Lab, a and b centred on 128) and a short
 * window of neighbouring samples on the same tracklet decides. Clearly coloured kits decide on their
 * own. A colourless team kit (white, grey, navy, claret in shadow) decides only where the spread of
 * your labelled players' readings shows it apart from every other kit in this match (261122 Wolves
 * indoors: claret against white). Black referee kits and coats look alike, so for them your label or
 * the appearance model still decides.
 */
export type KitObservation = Observation & { colour_lab?: number[] | null };
/** `spread`: how far your labelled players' readings of this kit lie from `lab`, per channel (L, a, b). */
export type KitPrototype = { team: Team | null; role: Role; lab: number[]; examples: number; spread?: number[] };
/** `officials` (spec 1410): the keepers and the referee found on a whole-pitch run's pitch tracks. */
export type TeamTimeline = { at: (track_id: number, time_s: number) => Assignment | undefined; tracks: Map<number, Assignment>; officials?: Map<number, Official[]>;
  /** Spec 2080: whether a follow-cam track's shirt is plainly ours at a moment (`plainlyOurs`). */ plain?: (track_id: number, time_s: number) => boolean };

const RADIUS = 20;      // how far a sample may sit from a kit (Lab units, brightness weighted down)
const MARGIN = 6;       // and how much nearer it must be than the next kit
const CHROMA = 15;      // kits less colourful than this (black, grey, white) never decide alone
const WINDOW_S = 1.05;  // neighbouring samples that vote, either side (about three at 3 per second)
const PLAIN = 25;       // a reading this much nearer one kit than any other decides alone
const CARRY_S = 2.0;    // an unreadable sample takes the nearest decided one within this time
const SWAP_S = 2.0;     // a team colour held this long on your dark-kit label is the tracker on someone else
const LABELLED_S = 1.5; // colours seen this close to the moment you labelled someone were in front of you
const MIN_EXAMPLES = 3;
const NEAR = 4;         // ...and inside an overlap, where the tracklet's vote cannot be trusted
const CROWDS = 2 * MARGIN; // a kit from elsewhere this near a team kit read in the window leaves it no clear readings
const OVERLAP = 0.25;    // boxes overlapping this much (intersection over union) hold two people
// A colourless team kit decides by colour only within its learned spread (z, in spreads)...
const Z_IN = 3;
// ...and when every other kit's own range sits this much further from the reading.
const Z_MARGIN = 2;
// Smallest spread trusted per channel (L, a, b), so a handful of steady readings cannot make a kit razor-thin.
const SPREAD_FLOOR = [6, 2.5, 2.5];

function iou(a: number[], b: number[]) {
  const w = Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])), h = Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  const inter = w * h, union = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter;
  return union > 0 ? inter / union : 0;
}

const keyOf = (team: Team | null, role: Role) => `${team}|${role}`;
const chroma = (lab: number[]) => Math.hypot(lab[1] - 128, lab[2] - 128);
const valid = (c: number[] | null | undefined): c is number[] => !!c && c.length === 3 && c.every(Number.isFinite);

export function kitDistance(colour: number[], kit: number[]) {
  // Lightness counts for little against a colourful kit: sun washes a shirt out (lighter, less colour;
  // NL sunny: white-looking readings of the opponents' kit) and shade darkens it. But a colourless
  // reading DARKER than a colourful kit is not that kit: on 261108 Stoke, navy shirts in shadow
  // (L ~20, almost no colour) sat inside a colourful kit's range and showed as that kit.
  const light = chroma(kit) >= CHROMA && (chroma(colour) >= CHROMA || colour[0] >= kit[0]) ? 0.25 : 0.8;
  return Math.hypot(colour[1] - kit[1], colour[2] - kit[2], light * (colour[0] - kit[0]));
}

/** Does a kit from elsewhere sit so near one of `kits` that no reading is clearly nearer either? */
const crowds = (k: { lab: number[] }, kits: { lab: number[] }[]) => kits.some(w => Math.min(kitDistance(k.lab, w.lab), kitDistance(w.lab, k.lab)) < CROWDS);

const median = (values: number[]) => { const s = [...values].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const centre = (points: number[][]) => [0, 1, 2].map(i => median(points.map(p => p[i])));

/** The colour seen most on a set of samples: densest point, then the median of its neighbours, and
 * how far those neighbours lie from it per channel (median absolute deviation, as a standard deviation). */
function mode(points: number[][]): { lab: number[]; examples: number; spread: number[] } | null {
  if (points.length < MIN_EXAMPLES) return null;
  const step = Math.max(1, Math.floor(points.length / 300));
  let best: number[] = points[0], most = -1;
  for (let i = 0; i < points.length; i += step) {
    let n = 0;
    for (const q of points) if (kitDistance(q, points[i]) <= RADIUS) n++;
    if (n > most) { most = n; best = points[i]; }
  }
  let lab = best, near = points;
  for (let k = 0; k < 3; k++) {
    near = points.filter(p => kitDistance(p, lab) <= RADIUS);
    if (near.length < MIN_EXAMPLES) return null;
    lab = centre(near);
  }
  const spread = [0, 1, 2].map(i => Math.round(1.4826 * median(near.map(p => Math.abs(p[i] - lab[i]))) * 10) / 10);
  return { lab: lab.map(v => Math.round(v * 10) / 10), examples: near.length, spread };
}

const SECOND_SHADE = 0.2; // a second shade (sun or shadow) needs this share of the label's samples

/**
 * Up to two shades per label you used (team and role), learned from the samples of the people you
 * labelled: low winter sun can wash a shirt out and shadow can turn orange to red. A second shade must
 * be common on its own and must not sit on another label's kit (a tracker swap is not a shade).
 * Kits remembered from earlier matches fill in labels you have not used in this match yet; any label
 * you use here replaces the remembered kit for it (a team can wear an away kit).
 */
export function learnKits(rows: KitObservation[], labels: TrackLabel[], remembered: KitPrototype[] = []): KitPrototype[] {
  const label = new Map(labels.map(l => [l.track_id, l]));
  const samples = new Map<string, { team: Team | null; role: Role; points: number[][] }>();
  for (const row of rows) {
    const l = label.get(row.track_id);
    if (!l || !valid(row.colour_lab)) continue;
    const key = keyOf(l.team, l.role);
    const bucket = samples.get(key) ?? { team: l.team, role: l.role, points: [] };
    bucket.points.push(row.colour_lab);
    samples.set(key, bucket);
  }
  const learned: KitPrototype[] = [];
  for (const { team, role, points } of samples.values()) {
    const found = mode(points);
    if (found) learned.push({ team, role, ...found });
  }
  const firsts = [...learned];
  for (const { team, role, points } of samples.values()) {
    const first = firsts.find(k => k.team === team && k.role === role);
    if (!first) continue;
    const rest = points.filter(p => kitDistance(p, first.lab) > RADIUS);
    if (rest.length < Math.max(MIN_EXAMPLES, points.length * SECOND_SHADE)) continue;
    const found = mode(rest);
    if (!found || found.examples < points.length * SECOND_SHADE) continue;
    // Sun and shadow change how light a kit looks, not its hue: a referee in black has no colourful
    // shade; one is what showed behind him (261109: grass behind a thin referee in low sun). Not for
    // teams: a team's first kit can come out dark (shorts, shadow, a swap) with the shirt as the shade.
    if (role === "referee" && chroma(first.lab) < CHROMA && chroma(found.lab) >= CHROMA) continue;
    if (firsts.some(k => (k.team !== team || k.role !== role) && kitDistance(found.lab, k.lab) <= RADIUS + MARGIN)) continue;
    learned.push({ team, role, ...found });
  }
  const here = new Set(labels.map(l => keyOf(l.team, l.role)));
  // A remembered kit sitting on a kit your labels teach here gives way to it, as in publishedSeed
  // (Leamington: our keeper's kit from Cropredy lay 5.9 from the navy you labelled).
  return [...learned, ...remembered.filter(k => !here.has(keyOf(k.team, k.role)) && valid(k.lab) && !crowds(k, learned))];
}

const sameKit = (a: KitPrototype, b: KitPrototype) => a.team === b.team && a.role === b.role;
const teamKit = (k: KitPrototype) => !!k.team && (k.role === "player" || k.role === "goalkeeper");

/** How many of the kit's own spreads a reading lies from it; a kit with no learned spread is measured
 * by `kitDistance`, scaled so its RADIUS counts as Z_IN. */
function spreads(colour: number[], kit: KitPrototype) {
  if (!kit.spread) return kitDistance(colour, kit.lab) * Z_IN / RADIUS;
  return Math.hypot(...[0, 1, 2].map(i => (colour[i] - kit.lab[i]) / Math.max(kit.spread![i], SPREAD_FLOOR[i])));
}

/** White itself, not another colour washed out: that keeps some of its hue. */
const isWhite = (k: KitPrototype) => k.lab[0] >= 200 && chroma(k.lab) < 6;
/** Far darker than white, and bluer than it is any other colour. */
const skyShade = (k: KitPrototype) => k.lab[0] < 150 && 128 - k.lab[2] > Math.abs(k.lab[1] - 128);

/**
 * A colourless team kit (white, grey, black, navy, claret in shadow) decides a reading by colour only
 * where your labels show it apart in this match: the reading lies within the kit's own learned spread,
 * every other kit's range is clearly further away, and the other team's kit is known too (otherwise
 * nothing says what the alternative looks like). Lightness then counts as much as the labelled
 * players' own readings allow: indoors under steady light a white and a claret kit never meet, while
 * outdoors sun and shade widen a kit's spread and lightness counts for less. Referee, "not a player",
 * kits with no learned spread and pale shades of a colourful kit never decide this way: a black
 * referee kit also fits coats.
 */
function colourless(colour: number[], first: KitPrototype, kits: KitPrototype[]) {
  if (!first.spread || !teamKit(first) || !kits.some(k => teamKit(k) && k.team !== first.team)) return false;
  // A pale shade of a colourful kit is that kit washed out by the sun, and sunlit kits of other colours
  // wash out the same way (261116 RCW v RMC: yellow and orange both read near white): never decisive.
  // A white shirt is the exception: in open shade only the sky lights it, so its other shade is a dark
  // blue (Stratford, spec 1420: Warwick's white read 246,130,127 in the sun and 100,144,97 in the shade).
  if (kits.some(k => sameKit(k, first) && chroma(k.lab) >= CHROMA && !(isWhite(first) && skyShade(k)))) return false;
  const own = spreads(colour, first);
  return own <= Z_IN && kits.every(k => sameKit(k, first) || spreads(colour, k) - own >= Z_MARGIN);
}

/**
 * The decisive kit a sample matches: the nearest of ALL kits, when it is clearly nearer than any other
 * and either colourful or a colourless team kit your labels show apart in this match (`colourless`).
 * Otherwise a reading nearest a dark kit is not decided by colour (Stoke: navy shirts went to the
 * nearest colourful kit while only colourful kits were compared). `onPitch` false (the person stands
 * off the known pitch) rules out a colourless kit: coats along the fence look like a dark kit.
 */
function match(colour: number[] | null | undefined, kits: KitPrototype[], margin = MARGIN, onPitch = true): KitPrototype | null {
  if (!valid(colour)) return null;
  let first: KitPrototype | null = null, d1 = Infinity;
  for (const kit of kits) { const d = kitDistance(colour, kit.lab); if (d < d1) { d1 = d; first = kit; } }
  // "Not a player" is said of one person (a coach, a parent, a substitute in team kit): never a colour
  // that claims others (261108 Stoke: one such label claimed 2221 people, 844 in the opponents' kit).
  if (!first || first.role === "other") return null;
  let d2 = Infinity;
  for (const kit of kits) if (!sameKit(kit, first)) d2 = Math.min(d2, kitDistance(colour, kit.lab));
  if (d2 - d1 < margin) return null;
  if (chroma(first.lab) >= CHROMA) return d1 <= RADIUS ? first : null;
  return onPitch && colourless(colour, first, kits) ? first : null;
}

/** Kit of a reading so plain that it decides its moment alone (a tracker swap starts exactly here). */
function plainly(colour: number[] | null | undefined, kits: KitPrototype[], onPitch = true): KitPrototype | null {
  const first = match(colour, kits, MARGIN, onPitch);
  if (!first) return null;
  const d1 = kitDistance(colour!, first.lab);
  let d2 = Infinity;
  for (const kit of kits) if (!sameKit(kit, first)) d2 = Math.min(d2, kitDistance(colour!, kit.lab));
  return d2 - d1 >= PLAIN ? first : null;
}

/**
 * Does this colour show a different known kit from `label`'s own? (The tracker moved from a labelled
 * player onto someone else, often the referee in black.) Only a colourful label kit can be contradicted.
 */
function contradicts(colour: number[] | null | undefined, own: KitPrototype | KitPrototype[] | undefined, kits: KitPrototype[]) {
  const shades = own === undefined ? [] : Array.isArray(own) ? own : kits.filter(k => sameKit(k, own));
  if (!shades.length || !valid(colour) || !shades.some(k => chroma(k.lab) >= CHROMA) || shades.some(k => kitDistance(colour, k.lab) <= 2 * RADIUS)) return false;
  return kits.some(k => !shades.includes(k) && kitDistance(colour, k.lab) <= RADIUS);
}

/**
 * Appearance views prepared for the appearance model, which now only has to settle what colour cannot
 * (dark kits: referee, a keeper in black, coats). Labelled people lose views showing another known kit,
 * so a tracker swap cannot teach the wrong label; unlabelled people lose views in a clear team kit,
 * because those moments are decided by kit and would otherwise outvote their dark views.
 */
export function cleanAnchors(tracks: AppearanceTrack[], labels: TrackLabel[], kits: KitPrototype[]): AppearanceTrack[] {
  const label = new Map(labels.map(l => [l.track_id, l]));
  const swaps: AppearanceTrack[] = [];
  const prepared = tracks.map(track => {
    if (!track.views?.length) return track;
    const l = label.get(track.track_id);
    const own = l ? kits.filter(k => k.team === l.team && k.role === l.role) : [];
    if (l) {
      // The stretch after a tracker swap is judged separately, as track -id, never with your label.
      const swapped = track.views.filter(v => contradicts(v.kit, own, kits));
      if (swapped.length) swaps.push({ ...track, track_id: -track.track_id, views: swapped.filter(v => !match(v.kit, kits)).length ? swapped.filter(v => !match(v.kit, kits)) : swapped });
    }
    const views = l ? track.views.filter(v => !contradicts(v.kit, own, kits)) : track.views.filter(v => !match(v.kit, kits));
    return views.length === track.views.length || !views.length ? track : { ...track, views };
  });
  return [...prepared, ...swaps];
}

const assignment = (kit: KitPrototype, source: Assignment["source"], confidence: number): Assignment => ({ team: kit.team, role: kit.role, source, confidence });

/** A label with the moments (run time) you made it at, when they are known. */
export type MomentLabel = TrackLabel & { moments?: number[] };

/**
 * Team and role for every sampled detection. Order of evidence: a clear kit nearby on the same
 * tracklet; then your label for the tracklet; then `fallback` (the appearance model). A label you gave
 * yields to the kit only where the kit belongs to a different labelled team or role than yours, or
 * where your label is a dark kit (referee, keeper in black) and the tracklet mostly shows a team kit.
 * Never at the moment you made it: whatever kit the colour read as there, you saw it and said otherwise,
 * so that kit does not overrule you anywhere on this person (Stratford, 22 Dec 2026: a white shirt in
 * shade read as the referee's kit, and no label could change it).
 */
export function kitTimeline(rows: KitObservation[], kits: KitPrototype[], labels: MomentLabel[], fallback: Map<number, Assignment>, onPitch?: (row: KitObservation) => boolean | null): TeamTimeline {
  // One team in a dark kit, the other colourful (261108 Stoke: navy against red and white stripes). A
  // dark kit cannot be told from the referee's black by colour, so dark shirts were left unassigned.
  // There, a dark, colourless shirt standing on the pitch is the dark team, unless your label or the
  // look-alike model says otherwise; the one-referee rule below still keeps one referee per moment.
  const teamKits = kits.filter(k => k.team && k.role === "player");
  const darkTeams = [...new Set(teamKits.filter(k => chroma(k.lab) < CHROMA).map(k => k.team))];
  const darkTeam = darkTeams.length === 1 && !teamKits.some(k => k.team === darkTeams[0] && chroma(k.lab) >= CHROMA)
    && teamKits.some(k => k.team !== darkTeams[0] && chroma(k.lab) >= CHROMA)
    ? teamKits.find(k => k.team === darkTeams[0])! : null;
  const darkHere = (row: KitObservation): Assignment | undefined => {
    const c = row.colour_lab;
    if (!darkTeam || !onPitch || !valid(c) || chroma(c) >= CHROMA || onPitch(row) !== true) return undefined;
    let nearest: KitPrototype | null = null, d = Infinity;
    for (const k of kits) { const e = kitDistance(c, k.lab); if (e < d) { d = e; nearest = k; } }
    return nearest && chroma(nearest.lab) < CHROMA && nearest.role !== "goalkeeper" && teamKits.some(k => k.team === darkTeam.team && kitDistance(c, k.lab) <= 2 * RADIUS) ? assignment(darkTeam, "kit", 0.5) : undefined;
  };
  // Off the known pitch, a colourless kit never decides (unknown or no outline: it may).
  const standing = (row: KitObservation) => !onPitch || onPitch(row) !== false;
  const canon = new Map<string, KitPrototype>();
  for (const k of kits) if (!canon.has(keyOf(k.team, k.role))) canon.set(keyOf(k.team, k.role), k);
  const label = new Map(labels.map(l => [l.track_id, l]));
  // People whose box overlaps someone else's at that moment (two players in one place): the tracker
  // may be on either, so only the colour seen in the box can say who is in front.
  const overlapped = new Set<KitObservation>();
  const atTime = new Map<number, KitObservation[]>();
  for (const row of rows) { const list = atTime.get(row.time_s) ?? []; list.push(row); atTime.set(row.time_s, list); }
  for (const list of atTime.values()) for (const a of list) for (const b of list) if (a !== b && a.image_box && b.image_box && iou(a.image_box, b.image_box) >= OVERLAP) overlapped.add(a);
  const byTrack = new Map<number, KitObservation[]>();
  for (const row of rows) { const list = byTrack.get(row.track_id) ?? []; list.push(row); byTrack.set(row.track_id, list); }
  const timelines = new Map<number, { times: number[]; values: (Assignment | undefined)[] }>();
  const tracks = new Map<number, Assignment>();
  for (const [track, list] of byTrack) {
    list.sort((a, b) => a.time_s - b.time_s);
    // Shades of one kit vote as that kit.
    const matched = list.map(r => { const m = match(r.colour_lab, kits, MARGIN, standing(r)); return m && canon.get(keyOf(m.team, m.role))!; });
    // A short window of samples votes, so one odd frame cannot flip a player.
    const decided: ({ kit: KitPrototype; share: number } | null)[] = list.map((r, i) => {
      // A plain reading decides a tracklet's first or last sample, where the tracker has just moved on
      // to someone else; in the middle of another kit it is one odd frame and the window votes.
      const plain = i === 0 || i === list.length - 1 ? plainly(r.colour_lab, kits, standing(r)) : null;
      if (plain) return { kit: canon.get(keyOf(plain.team, plain.role))!, share: 1 };
      const votes = new Map<KitPrototype, number>();
      let total = 0, inWindow = 0;
      for (let j = i; j >= 0 && r.time_s - list[j].time_s <= WINDOW_S; j--) { inWindow++; const m = matched[j]; if (m) { votes.set(m, (votes.get(m) ?? 0) + 1); total++; } }
      for (let j = i + 1; j < list.length && list[j].time_s - r.time_s <= WINDOW_S; j++) { inWindow++; const m = matched[j]; if (m) { votes.set(m, (votes.get(m) ?? 0) + 1); total++; } }
      const top = [...votes].sort((a, b) => b[1] - a[1])[0];
      return top && top[1] >= Math.min(2, inWindow) && top[1] / total >= 0.6 ? { kit: top[0], share: top[1] / total } : null;
    });
    // An unreadable sample (bending over, crossing someone) keeps the nearest decided kit.
    const filled = decided.map((d, i) => {
      if (d) return d;
      // A split window (a swap inside it): the sample's own reading, when it shows a kit, says who this is.
      if (matched[i]) return { kit: matched[i]!, share: 0.5 };
      let best: { kit: KitPrototype; share: number } | null = null, gap = Infinity;
      for (let j = 0; j < list.length; j++) {
        const g = Math.abs(list[j].time_s - list[i].time_s);
        if (decided[j] && g <= CARRY_S && g < gap) { gap = g; best = decided[j]; }
      }
      // ...unless this sample plainly shows another known kit (the tracker moved onto someone else).
      return best && !contradicts(list[i].colour_lab, kits.filter(k => sameKit(k, best!.kit)), kits) ? best : null;
    });
    // How long the kit at sample i is seen without a break: seconds of it is someone else, not a passer-by.
    const held = (i: number) => {
      let from = i, to = i;
      while (from > 0 && filled[from - 1]?.kit === filled[i]?.kit) from--;
      while (to < list.length - 1 && filled[to + 1]?.kit === filled[i]?.kit) to++;
      return list[to].time_s - list[from].time_s;
    };
    const counts = new Map<KitPrototype, number>();
    for (const f of filled) if (f) counts.set(f.kit, (counts.get(f.kit) ?? 0) + 1);
    const mine = label.get(track);
    const ownKit = mine ? kits.filter(k => k.team === mine.team && k.role === mine.role) : [];
    const ownKitDecides = ownKit.some(k => chroma(k.lab) >= CHROMA);
    // A track that never shows your label's kit is not a tracker swap: you looked at the person and
    // overruled the colour (owner report, 261108 Stoke: "Our player" did not change the tag), so your
    // label holds. A swap shows both kits on one track, and then the kit decides each stretch.
    const nearestIsMine = (c: number[] | null | undefined) => {
      if (!mine || !valid(c)) return false;
      let best: KitPrototype | null = null, d = Infinity;
      for (const k of kits) { const e = kitDistance(c, k.lab); if (e < d) { d = e; best = k; } }
      return !!best && best.team === mine.team && best.role === mine.role;
    };
    const overruled = !!mine && mine.role !== "other" && ownKit.length > 0 && !list.some(r => nearestIsMine(r.colour_lab));
    const labelledHere = (t: number) => !!mine?.moments?.some(m => Math.abs(m - t) <= LABELLED_S);
    const refused = new Set<KitPrototype>();
    if (mine?.moments?.length) filled.forEach((f, i) => { if (f && labelledHere(list[i].time_s)) refused.add(f.kit); });
    const refusedColour = !!mine?.moments?.length && list.some(r => labelledHere(r.time_s) && contradicts(r.colour_lab, ownKit, kits));
    // In an overlap the vote along the tracklet is unreliable, so a nearer kit decides with a smaller lead.
    const matchedNear = (r: KitObservation) => { const m = match(r.colour_lab, kits, NEAR, standing(r)); return m && canon.get(keyOf(m.team, m.role))!; };
    const values = filled.map((f, i) => {
      if (mine && (labelledHere(list[i].time_s) || (f ? refused.has(f.kit) : refusedColour))) return { team: mine.team, role: mine.role, source: "you" as const, confidence: 1 };
      const seen = overlapped.has(list[i]) ? matchedNear(list[i]) : null;
      if (seen && f?.kit !== seen) return mine && seen.team === mine.team && seen.role === mine.role ? { team: mine.team, role: mine.role, source: "you" as const, confidence: 1 } : assignment(seen, "kit", 0.5);
      if (!f) {
        if (!mine) { const other = fallback.get(track); return other && other.source !== "none" ? other : darkHere(list[i]) ?? other; }
        if (!contradicts(list[i].colour_lab, ownKit, kits)) return { team: mine.team, role: mine.role, source: "you" as const, confidence: 1 };
        const other = fallback.get(-track) ?? fallback.get(track);
        return other?.source === "you" ? undefined : other;
      }
      if (!mine) return assignment(f.kit, "kit", f.share);
      if (f.kit.team === mine.team && f.kit.role === mine.role) return assignment(f.kit, "you", 1);
      if (overruled) return { team: mine.team, role: mine.role, source: "you" as const, confidence: 1 };
      // Your label disagrees with the kit here: a tracker swap, unless your label is itself a dark kit
      // and this colour is only a passing minority of the tracklet (someone crossing in front).
      const minority = (counts.get(f.kit) ?? 0) < list.length / 2;
      // "Not a player" on someone in team kit (a substitute by the bags) is said knowingly: it yields only
      // to a later stretch in another kit, the tracker moving onto a player.
      const swap = mine.role === "other" ? minority && held(i) >= SWAP_S : ownKitDecides || !minority || held(i) >= SWAP_S;
      return swap ? assignment(f.kit, "kit", f.share) : { team: mine.team, role: mine.role, source: "you" as const, confidence: 1 };
    });
    timelines.set(track, { times: list.map(r => r.time_s), values });
    const top = [...counts].sort((a, b) => b[1] - a[1])[0];
    tracks.set(track, mine ? { team: mine.team, role: mine.role, source: "you", confidence: 1 }
      : top && top[1] >= list.length / 2 ? assignment(top[0], "kit", top[1] / list.length)
      : fallback.get(track) ?? { team: null, role: null, source: "none", confidence: 0 });
  }
  // There is one referee and they work on the pitch. A suggested referee (by kit or look) seen mostly
  // off the marked pitch is a coat or shirt of the same colour on the sideline, so stays unassigned.
  // Your own referee label always holds; without a known outline nobody is ruled out.
  if (onPitch) for (const [track, list] of byTrack) {
    const line = timelines.get(track)!;
    const suggested = (a?: Assignment) => a?.role === "referee" && a.source !== "you";
    if (!line.values.some(suggested) && !suggested(tracks.get(track))) continue;
    let on = 0, known = 0;
    for (const row of list) { const inside = onPitch(row); if (inside === null) continue; known++; if (inside) on++; }
    if (!known || on / known >= 0.5) continue;
    line.values.forEach((a, i) => { if (suggested(a)) line.values[i] = undefined; });
    if (suggested(tracks.get(track))) tracks.set(track, { team: null, role: null, source: "none", confidence: 0 });
  }
  // One referee and one keeper per team on the pitch: at each moment your label wins, then a kit
  // match, then the strongest look-alike; other people suggested for that role stay unassigned.
  const unique = (a?: Assignment) => a && a.source !== "none" && (a.role === "referee" || a.role === "goalkeeper") ? `${a.role}|${a.team}` : null;
  const rank = (a: Assignment) => (a.source === "you" ? 2 : a.source === "kit" ? 1 : 0) + a.confidence / 10;
  const moments = new Map<string, { values: (Assignment | undefined)[]; i: number }[]>();
  for (const line of timelines.values()) line.times.forEach((t, i) => {
    const key = unique(line.values[i]);
    if (!key) return;
    const slot = `${t}|${key}`, list = moments.get(slot) ?? [];
    list.push({ values: line.values, i }); moments.set(slot, list);
  });
  for (const list of moments.values()) {
    if (list.length < 2) continue;
    const best = list.reduce((a, b) => rank(b.values[b.i]!) > rank(a.values[a.i]!) ? b : a);
    for (const entry of list) if (entry !== best && entry.values[entry.i]!.source !== "you") entry.values[entry.i] = undefined;
  }
  for (const [track, value] of fallback) if (track >= 0 && !tracks.has(track)) tracks.set(track, value);
  const at = (track_id: number, time_s: number) => {
    const line = timelines.get(track_id);
    if (!line) return fallback.get(track_id);
    let lo = 0, hi = line.times.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (line.times[mid] <= time_s) lo = mid; else hi = mid - 1; }
    const i = lo + 1 < line.times.length && line.times[lo + 1] - time_s < time_s - line.times[lo] ? lo + 1 : lo;
    return line.values[i];
  };
  return { at, tracks };
}

const STRONG_KIT = 40, PLAIN_SHARE = 0.6, PLAIN_WITHIN = 0.45, PLAIN_NEAR_S = 0.2;

/**
 * Spec 2080: whether a look at somebody plainly shows our shirt. Only a kit of strong colour (orange, bright yellow) can
 * say so: a coat, a referee's kit or grass showing through takes our ring by being nearest to it, but is much paler. A
 * white shirt in the shade is the dark blue of a coat, and a yellow one in low sun no stronger than grass, so there the
 * shirt settles nothing.
 */
export function plainlyOurs(rows: KitObservation[], kits: KitPrototype[]): (track_id: number, time_s: number) => boolean {
  const ours = kits.filter(k => k.team === "own" && k.role === "player");
  if (!ours.length || ours.some(k => chroma(k.lab) < STRONG_KIT)) return () => false;
  const is = (c: number[]) => ours.some(k => {
    const a = k.lab[1] - 128, b = k.lab[2] - 128, full = a * a + b * b;
    return ((c[1] - 128) * a + (c[2] - 128) * b) / full >= PLAIN_SHARE && Math.hypot(c[1] - k.lab[1], c[2] - k.lab[2]) <= PLAIN_WITHIN * Math.sqrt(full);
  });
  const plain = new Map<number, number[]>();
  for (const r of rows) if (valid(r.colour_lab) && is(r.colour_lab)) { const held = plain.get(r.track_id); if (held) held.push(r.time_s); else plain.set(r.track_id, [r.time_s]); }
  for (const times of plain.values()) times.sort((a, b) => a - b);
  return (track, t) => {
    const times = plain.get(track);
    if (!times) return false;
    let lo = 0, hi = times.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (times[mid] < t - PLAIN_NEAR_S) lo = mid + 1; else hi = mid; }
    return lo < times.length && times[lo] <= t + PLAIN_NEAR_S;
  };
}

/** A saved human-only learned model of another run (gateway `review/learned-model`), with its match title. */
export type SavedModel = { title: string; examples: { team: Team | null; role: Role; views?: { kit?: number[] | null }[] }[] };

// "261107 RCW vs Kidderminster CG", "Racing Club Warwick vs Kidderminster RMC · 16 Nov 2026 · 18:00–28:00"
const clubs = (title: string) => title.split("·")[0].replace(/^\s*\d+\s+/, "").split(/\s+vs\.?\s+/i).map(c => c.trim().toLowerCase()).filter(Boolean);
const initials = (club: string) => club.split(/\s+/).map(w => w.replace(/[^a-z0-9]/g, "")[0] ?? "").join("");
/** The same club, written in full or as its initials (RCW = Racing Club Warwick). */
const sameClub = (a: string, b: string) => a === b || (!a.includes(" ") && a.length >= 2 && initials(b) === a) || (!b.includes(" ") && b.length >= 2 && initials(a) === b);

/**
 * Kits taught in your other runs. Another window of the same match brings back every kit; another
 * match sharing a club name in its title brings back only your team's kits (opponents change). Kits
 * from runs you have not titled are never reused. Learned here, they are replaced by any label here.
 */
export function rememberKits(models: SavedModel[], title: string): KitPrototype[] {
  const here = clubs(title);
  if (!here.length) return [];
  const samples = new Map<string, { team: Team | null; role: Role; points: number[][] }>();
  for (const model of models) {
    const same = model.title.trim() !== "" && model.title.trim() === title.trim();
    if (!same && !clubs(model.title).some(c => here.some(h => sameClub(c, h)))) continue;
    for (const example of model.examples) {
      if (!same && example.team !== "own") continue;
      const key = keyOf(example.team, example.role);
      const bucket = samples.get(key) ?? { team: example.team, role: example.role, points: [] };
      for (const view of example.views ?? []) if (valid(view.kit)) bucket.points.push(view.kit);
      samples.set(key, bucket);
    }
  }
  const out: KitPrototype[] = [];
  for (const { team, role, points } of samples.values()) { const found = mode(points); if (found) out.push({ team, role, ...found }); }
  return out;
}

/** Hex colour of a worker Lab colour (OpenCV 8-bit Lab, D65), for kit swatches. */
export function kitColour(lab: number[]): string {
  const L = lab[0] * 100 / 255, a = lab[1] - 128, b = lab[2] - 128;
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
  const inv = (t: number) => t ** 3 > 0.008856 ? t ** 3 : (t - 16 / 116) / 7.787;
  const [x, y, z] = [0.95047 * inv(fx), inv(fy), 1.08883 * inv(fz)];
  const lin = [3.2406 * x - 1.5372 * y - 0.4986 * z, -0.9689 * x + 1.8758 * y + 0.0415 * z, 0.0557 * x - 0.204 * y + 1.057 * z];
  return "#" + lin.map(c => { const v = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; return Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0"); }).join("");
}

/** App spec 1280 (revision 2): the two kits of a window of a published whole match, from the
 *  worker's two kit colours there (match moments' kits_ab, chroma only) and which of them is ours
 *  (the record's own_kit_index, checked against Veo's sides of the same moments). Each kit is the
 *  colour seen most among the window's readings near its chroma. They stand in for the kits
 *  remembered from other matches, which can be wrong when our kit changes (Easington, 7 Dec 2026:
 *  Veo had the teams the wrong way round, so the record's choice follows the owner: we wore yellow); kits
 *  you label in the run still win. */
export function windowKits(rows: KitObservation[], kitsAb: number[][] | null | undefined, own: 0 | 1 | null | undefined): KitPrototype[] {
  if (own !== 0 && own !== 1 || !kitsAb || kitsAb.length < 2) return [];
  const out: KitPrototype[] = [];
  kitsAb.slice(0, 2).forEach(([a, b], i) => {
    const near = rows.map(r => r.colour_lab).filter((c): c is number[] => valid(c) && Math.hypot(c[1] - a, c[2] - b) <= RADIUS / 2);
    const found = mode(near);
    if (found) out.push({ team: i === own ? "own" : "opponent", role: "player", ...found });
  });
  return out;
}

/** The kits a published window starts from: its own two team kits (windowKits), then every other kit
 *  taught in another part of the same match: the referee, the keepers, anyone labelled not a player
 *  (Easington, 14 Dec 2026: keepers and referee labelled in part 6 reached no other part). Kits the
 *  other parts' labels taught (`taught`, from their library versions) come before kits remembered
 *  from a run's learned model (a handful of views each; in the parts 5 and 6 overlap they found the
 *  referee 0 times in 18, the taught kits 13). A team kit from elsewhere gives way to this part's own,
 *  and a label used in this part still wins over all of them (learnKits).
 *  A kit from elsewhere that sits on one of this part's own team kits gives way to it: no reading
 *  is then clearly nearer either, so that team's shirts would decide nothing (Leamington, 15 Dec 2026:
 *  our keeper's dark kit remembered from Cropredy lay 5.9 from Leamington's navy, and parts 4 and 5
 *  gave Leamington 0% and 2% of the ball). Kits kept this way lay 18.9 or more from a team kit. */
export function publishedSeed(fromWindow: KitPrototype[], taught: KitPrototype[], remembered: KitPrototype[] = []): KitPrototype[] {
  const seen = new Set(fromWindow.map(k => keyOf(k.team, k.role)));
  const out = [...fromWindow];
  // Spec 1420: this part's own kit is one shade; the same shirt in the other light is known only where
  // someone was labelled in it (Stratford: Warwick's white read blue in the shade, which was the part's
  // kit, so everyone in the sun had no team and Warwick 19% of the ball in part 2).
  out.push(...taught.filter(k => k.role === "player" && k.team && valid(k.lab)
    && fromWindow.some(w => sameKit(w, k)) && !fromWindow.some(w => sameKit(w, k) && kitDistance(k.lab, w.lab) <= RADIUS)
    && !fromWindow.some(w => !sameKit(w, k) && Math.min(kitDistance(k.lab, w.lab), kitDistance(w.lab, k.lab)) <= RADIUS + MARGIN)));
  for (const group of [taught, remembered]) {
    const added = group.filter(k => !seen.has(keyOf(k.team, k.role)) && !(valid(k.lab) && crowds(k, fromWindow)));
    out.push(...added);
    for (const k of added) seen.add(keyOf(k.team, k.role));
  }
  return out;
}
