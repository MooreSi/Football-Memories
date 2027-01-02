import type { Appearance, Assignment, Assignments, Observation, Review, TrackLabel } from "./labTypes";
import { bindPanorama, bridgePoses, motionPoses, pitchProposal, registrationSteady, type GoalCandidate, type Panorama, type PanoramaReview } from "./panorama";
import { buildCamera, insidePitch, offPitchTracks, outlineAt, stabilise, standingOnPitch, type Camera, type CameraMotion, type Corners } from "./pitch";
import { boundaryAt, type Boundary } from "./boundary";
import { buildMarkers } from "./pitchMarkers";
import { isLineMark } from "./pitchLines";
import { lineMarkers } from "./lineMarkModel";
import { marksBox } from "./penaltyBox";
import { shapedAt, type BoxShape } from "./boxShapes";
import { mergeDense, type DenseTracks } from "./playArea";
import { propagateTeams } from "./teams";
import { cleanAnchors, kitTimeline, plainlyOurs, learnKits, type KitObservation, type KitPrototype, type TeamTimeline } from "./kits";
import { denseBalls, parseBalls, trackBall, type BallPoint } from "./ball";
import type { PassModel, Picture } from "./passJudge";
import type { LinkModel } from "./passLinker";
import passWeights from "./passWeights.json";
import passLinkWeights from "./passLinkWeights.json";
import type { TouchModel } from "./touchJudge";
import wonWeights from "./wonWeights.json";
import { CARRY_REACH_S, carryBall } from "./ballCarrier";
import { chainBall, readChains, type BallChains, type BallPerson, type ChainContext, type ChainReading } from "./ballChains";
import type { GapContext } from "./ballGaps";
import type { WholeCheck } from "./ballWhole";
import { goalPitch } from "./goalPitch";
import { playShare } from "./playShare";
import { PITCH_PRESETS, type PitchSize } from "./metres";
import { ballPath, pitchSource, sidelineTracks, trackPaths, type PitchSource } from "./livePitch";
import { analyticsTags, ballsHeld, type AnalyticsParams, type AnalyticsTag } from "./analyticsTags";
import type { PitchKeyframe } from "./pitch";
import { indexObservations, overlayAt } from "./LabVideo";
import { holdReferee, officialsTimeline, pitchOfficials, stretches, type Stretch } from "./officials";
import type { Eye } from "./refereeLooks";
import { awayByWeights } from "./bystanderModel";
import { refereeByWeights } from "./refereeModel";
import type { PitchPerson, PitchSample } from "./veoPitch";
import { IDENTITY_KEY, exemplarVerdicts, identityIndex, identityLabels, identityTimeline, joinByPitchTracks, rekeyRows, sidelineByPitch, sidelineByStillness, standingByPitch, type PeopleDoc, type PitchLink } from "./identityLayer";

/**
 * The Video Lab's own decisions as plain functions: the page calls them inside its memos, and the
 * spec 760 exporter calls the same ones on a run's files, so a benchmark scores what the lab shows.
 */
export type LabCamera = Camera;

export function labCamera(motion: CameraMotion | undefined, panorama: Panorama | undefined, review: Review | null | undefined, sourceSha: string | undefined): LabCamera | undefined {
  if (!motion) return undefined;
  // Views the registration left unsolved (often the opening seconds) borrow the nearest solved pose, carried with the camera motion.
  const base = buildCamera(motion), poses = panorama && bridgePoses(panorama, base);
  // Spec 800: with registered poses for this source, your pitch marks are reference points on the ground.
  const atlas = !!(poses && sourceSha && poses.source_sha256 === sourceSha);
  // The pitch line editor works in poses carried by the frame-to-frame camera motion (motionPoses),
  // and once a line mark is saved every pitch mark of the run follows them. Corner marks on a run
  // with no line mark keep the registered poses they were placed and accepted through.
  const carried = (atlas && panorama && motionPoses(panorama, base)) || undefined;
  // Spec 1150: until you place the pitch, the worker's fit to the painted lines (Hudl) does. Its marks
  // were fitted in each frame's picture, so like line marks they follow the measured motion.
  const automatic = automaticMarks(motion, review, sourceSha), marks = automatic ?? review?.pitch_keyframes ?? [];
  // Spec 1020: line marks place each line where it was seen in the picture (lineMarkModel.ts).
  const markers = atlas ? lineMarkers(carried ?? poses, marks) ?? buildMarkers(carried && (automatic || marks.some(isLineMark)) ? carried : poses, marks) : null;
  // Where the registered poses rock against the measured motion (some Hudl footage), the outline set on
  // the atlas, its halfway line and the automatic proposal are carried by the motion too: drawn through
  // the registered poses they jump as the camera moves (261108 U11 v Stoke: up to 364 px between samples
  // 0.2 s apart). They are then as right as the shot's anchor pose; a pitch set on the video corrects them.
  const unsteady = !!(carried && poses && !registrationSteady(panorama!, base)), drawn = unsteady ? carried : poses;
  return { ...base, panorama: bindPanorama(drawn, review?.pitch_panorama, sourceSha), proposal: pitchProposal(drawn, sourceSha), ...(atlas ? { atlas, poses: carried ?? poses } : {}), ...(markers ? { markers } : {}), ...(unsteady ? { unsteady } : {}), ...(automatic ? { automatic: true, automaticMarks: automatic } : {}) };
}

/** The game's size when the painted lines place it (spec 1150): measured on the full pitch it sits on
 * (U11 9v9 across half of 105 x 68 is 68 x 52.5 m, not the FA's 73 x 46). */
export function automaticPitchSize(motion: CameraMotion | undefined, camera: Camera | undefined): PitchSize | undefined {
  const rect = camera?.automatic ? motion?.pitch_calibration?.game?.rect_m : undefined;
  if (rect?.length !== 4 || !rect.every(Number.isFinite)) return undefined;
  const a = Math.abs(rect[2] - rect[0]), b = Math.abs(rect[3] - rect[1]);
  return a > 0 && b > 0 ? { length_m: Math.max(a, b), width_m: Math.min(a, b) } : undefined;
}

/** The worker's pitch marks from the painted lines (spec 1150), only for this source and only while
 * nothing of yours places the pitch: no pitch marks and no outline accepted on the whole-pitch picture. */
export function automaticMarks(motion: CameraMotion | undefined, review: Review | null | undefined, sourceSha: string | undefined): PitchKeyframe[] | undefined {
  const keys = motion?.pitch_calibration?.keyframes;
  if (!keys?.length || !sourceSha || motion?.source_sha256 !== sourceSha) return undefined;
  if (review?.pitch_keyframes?.length || review?.pitch_panorama?.accepted) return undefined;
  return keys;
}

/** The marks that place the pitch. On an atlas run they act only through the atlas; when it can use
 * none of them (a mark whose points cannot fix the pitch), they place nothing, rather than falling
 * back to being carried by camera_motion.json. The marks panel still lists every saved mark. */
export function usableMarks(camera: Camera | undefined, review: Review | null | undefined): PitchKeyframe[] {
  const marks = camera?.automaticMarks ?? review?.pitch_keyframes ?? [];
  return camera?.atlas && !camera.markers ? [] : marks;
}

/** The goal outline must hold at least this share of central play... */
const GOAL_PLAY = 0.85;
/** ...and no less than the painted-lines outline, less this much. */
const GOAL_SLACK = 0.03;

/**
 * The automatic pitch outline the lab uses. The worker's comes from painted lines, which can belong
 * to a bigger pitch the game is laid inside (261108 U11 v Stoke: a 9v9 between a full pitch's
 * penalty boxes, cones for touchlines; the painted outline ran to the far fence). The goals always
 * belong to the game, so an outline built from them (`goalPitch`: equal halves, equal width either
 * side of the goals, the format's shape) replaces it when it holds the play at least as well. A wrong
 * goal pair (spare goals, mid-pitch detections on some Veo games) holds little play and is ignored.
 * Your accepted outline always wins over either; this only changes the unreviewed proposal.
 */
export function labPanorama(data: Panorama | undefined, observations: Observation[] | undefined, title: string | undefined, size: PitchSize | null | undefined, marked?: GoalCandidate[]): Panorama | undefined {
  if (!data?.projection) return data;
  // Spec 1060: the goals you marked and ticked as checked are the goals. The play test below is there
  // to throw out a wrong automatic pair, so it does not apply to yours.
  const yours = marked && goalPitch(data, { title, size, observations, goals: marked });
  if (yours) {
    const share = observations?.length ? playShare(data, yours.points, observations) : null;
    const painted = observations?.length && data.suggested_boundary.length >= 3 ? playShare(data, data.suggested_boundary, observations) : null;
    return { ...data, suggested_boundary: yours.points, pitch_outline: { method: "goal_symmetric", marked: true, halfway: yours.halfway, kickoff: yours.kickoff, format: yours.format, size: yours.size, widened: yours.widened, play: share ?? undefined, painted_play: painted } };
  }
  if (!observations?.length) return data;
  const goal = goalPitch(data, { title, size, observations });
  if (!goal) return data;
  const share = playShare(data, goal.points, observations);
  const painted = data.suggested_boundary.length >= 3 ? playShare(data, data.suggested_boundary, observations) : null;
  if (share === null || share < GOAL_PLAY || (painted !== null && share < painted - GOAL_SLACK)) return data;
  return { ...data, suggested_boundary: goal.points, pitch_outline: { method: "goal_symmetric", halfway: goal.halfway, kickoff: goal.kickoff, format: goal.format, size: goal.size, widened: goal.widened, play: share, painted_play: painted } };
}

/** Four goal ground contacts in the review's order (left near, left far, right far, right near) as the two goals. */
export function goalsFromPosts(posts: Corners | null | undefined): GoalCandidate[] | undefined {
  if (posts?.length !== 4 || !posts.every(p => p.length === 2 && p.every(Number.isFinite))) return undefined;
  const goal = (id: string, a: [number, number], b: [number, number]): GoalCandidate => ({ id, posts: [a, b], tops: [], time_s: 0, support: 0, score: 1, requires_review: true });
  return [goal("marked-left", posts[0], posts[1]), goal("marked-right", posts[3], posts[2])];
}

/** Your goals, only from an accepted review of this panorama in which you ticked them as checked. */
export function markedGoals(data: Panorama | undefined, review: PanoramaReview | null | undefined): GoalCandidate[] | undefined {
  return data && review?.accepted && review.panorama_id === data.panorama_id && review.goals_confirmed ? goalsFromPosts(review.goal_posts) : undefined;
}

/** The outline and halfway line from four goal contacts, as `labPanorama` would build them (the review's
 * "Build the outline from these goals"), or null when they cannot be one game's two goals. */
export function labGoalOutline(data: Panorama | undefined, observations: Observation[] | undefined, title: string | undefined, size: PitchSize | null | undefined, posts: Corners): { points: Corners; halfway: Corners } | null {
  const goals = goalsFromPosts(posts), goal = data?.projection && goals ? goalPitch(data, { title, size, observations, goals }) : null;
  return goal ? { points: goal.points, halfway: goal.halfway } : null;
}

export function automaticBoundariesFor(motion: CameraMotion | undefined, sourceSha: string | undefined) {
  return sourceSha && motion?.source_sha256 === sourceSha ? motion?.pitch_boundaries ?? [] : [];
}

export type TeamInputs = {
  assignments: Assignments | undefined; dense: DenseTracks | undefined; appearance: Appearance | undefined;
  review: Review | null | undefined; camera: LabCamera | undefined;
  automaticBoundaries: ReturnType<typeof automaticBoundariesFor>; remembered: KitPrototype[];
  /** Spec 930: the worker's people (identities.json) for this run's source, when it has them. */
  people?: PeopleDoc;
  /** A whole-pitch run's pitch tracks and Veo's pitch size: people who stay beyond the lines are sideline. */
  pitch?: PitchLink[]; pitchSize?: { length_m: number; width_m: number };
  /** Spec 2090, for the referee's weights: where Veo's camera stands (they judge height), and identities.json as the worker wrote it (`people` keeps only some looks of each person). */
  eye?: Eye; looks?: PeopleDoc;
};

/** The run's people document, only when it was made from this run's footage. On a whole-pitch run
 * (`pitch`: its pitch tracks) follow-cam people the panorama kept as one pitch track are one person. */
export function labPeople(people: PeopleDoc | undefined, sourceSha: string | undefined, pitch: PitchLink[] = []): PeopleDoc | undefined {
  return people && sourceSha && people.source_sha256 === sourceSha ? joinByPitchTracks(people, pitch) : undefined;
}

/** Rows the lab decides on: a whole-clip refinement that carries balls adds the ball only. */
export function labRows(assignments: Assignments | undefined, dense: DenseTracks | undefined): KitObservation[] | undefined {
  // Its people are each linked to one sampled tracklet across the whole clip, which moved labels onto the wrong people on a real run.
  const peopleDense = dense?.balls ? undefined : dense;
  return assignments ? mergeDense(assignments.observations, peopleDense) as KitObservation[] : undefined;
}

export function labOffPitch(i: TeamInputs): Set<number> {
  const { camera, review, automaticBoundaries, assignments } = i;
  const marks = usableMarks(camera, review), boundaries = review?.pitch_boundaries ?? [];
  return camera && (marks.length || boundaries.length || automaticBoundaries.length || camera.panorama || camera.proposal)
    ? offPitchTracks(assignments?.observations ?? [], camera, marks, t => boundaryAt(camera, boundaries, automaticBoundaries, t) ?? outlineAt(camera, marks, t))
    : new Set<number>();
}

/**
 * Spec 760 Part B: the worker may add `colour_lab_balanced`, the shirt colour corrected by the
 * light on the ground beside the player. It did not pass the adoption gate (26 Nov 2026: worse
 * on the withheld matches, most in low sun), so the lab uses raw colour unless a caller asks
 * for balanced, and then only when every coloured row has one: never a mix.
 */
export type ColourSpace = "raw" | "balanced";
type Coloured = KitObservation & { colour_lab_balanced?: number[] | null };
const validLab = (c: number[] | null | undefined): c is number[] => !!c && c.length === 3 && c.every(Number.isFinite);

export function labSpace(rows: KitObservation[] | undefined, asked?: ColourSpace): ColourSpace {
  if (asked !== "balanced") return "raw";
  const list = (rows ?? []) as Coloured[];
  return list.some(r => validLab(r.colour_lab)) && list.every(r => !validLab(r.colour_lab) || validLab(r.colour_lab_balanced)) ? "balanced" : "raw";
}

function inSpace(rows: KitObservation[], space: ColourSpace): KitObservation[] {
  return space === "balanced" ? (rows as Coloured[]).map(r => ({ ...r, colour_lab: r.colour_lab_balanced ?? null })) : rows;
}

/** Kits in the run's colour space. Kits remembered from other runs are raw colours, so they apply only to raw runs. */
export function labKits(rows: KitObservation[] | undefined, review: Review | null | undefined, remembered: KitPrototype[], space: ColourSpace = labSpace(rows), people?: PeopleDoc) {
  const labels = review?.track_labels ?? [];
  if (people) {
    // Spec 930: a kit is learned from the person you labelled, in every piece of them, and not from
    // whoever else the labelled track went on to follow.
    const layer = identityLabels(people, identityIndex(people), labels, review?.label_moments);
    return learnKits(inSpace(rekeyRows(rows ?? [], layer.index), space), layer.labels, space === "raw" ? remembered : []);
  }
  return learnKits(inSpace(rows ?? [], space), labels, space === "raw" ? remembered : []);
}

/** Spec 660: shirt colours learned from your labels decide teams moment by moment; the appearance model settles only what colour cannot. */
export function labTimeline(i: TeamInputs, rows: KitObservation[] | undefined, kits: KitPrototype[], offPitch: Set<number>, space: ColourSpace = labSpace(rows)): TeamTimeline {
  const { appearance, review, camera, automaticBoundaries } = i;
  const labels = review?.track_labels ?? [];
  // The appearance model's view colours are raw, so its anchors are checked against raw kits.
  const anchorKits = space === "raw" ? kits : labKits(rows, review, i.remembered, "raw", i.people);
  const marks = usableMarks(camera, review), boundaries = review?.pitch_boundaries ?? [];
  const fallback = propagateTeams(appearance ? cleanAnchors(appearance.tracks, labels, anchorKits) : [], labels, review?.group_labels ?? [], appearance ? [] : rows ?? [], offPitch);
  // One referee, on the pitch: suggested referees seen mostly off the marked pitch are sideline people.
  const onPitch = camera && (marks.length || boundaries.length || automaticBoundaries.length || camera.panorama || camera.proposal) ? standingOnPitch(t => boundaryAt(camera, boundaries, automaticBoundaries, t) ?? outlineAt(camera, marks, t)) : undefined;
  // Someone you labelled is never dropped for standing outside the outline: your label must show.
  const named = new Set(labels.map(l => l.track_id));
  const shown = (rows ?? []).filter(o => !offPitch.has(o.track_id) || named.has(o.track_id));
  const plain = plainlyOurs(inSpace(shown, space), kits);
  if (!i.people) return { ...withOfficials(kitTimeline(inSpace(shown, space), kits, labels, fallback, onPitch), i, kits, track => track, labels), plain };
  // Spec 930: decide on people. Rows take their person's key, your labels become labels on people,
  // and the look-alike model compares people (its verdicts fill what colour leaves open; a look-alike
  // of your sideline people or referee is never given a team by colour).
  const layer = identityLabels(i.people, identityIndex(i.people), labels, review?.label_moments);
  const verdicts = exemplarVerdicts(i.people, layer.byKey);
  // A group label still suggests, for a person the look-alike model says nothing about.
  for (const [track, value] of fallback) {
    const key = layer.index.main(track);
    if (value.source === "group" && key >= IDENTITY_KEY && !verdicts.has(key) && !layer.byKey.has(key)) verdicts.set(key, value);
  }
  if (i.pitch?.length && i.pitchSize) for (const key of [...sidelineByPitch(i.people, i.pitch, i.pitchSize), ...standingByPitch(i.people, i.pitch, i.pitchSize)]) {
    if (!layer.byKey.has(key)) verdicts.set(key, { team: null, role: "other", source: "model", confidence: 0.85 });
  }
  // Follow-cam runs with a pitch on the ground: people who stand by a touchline for many seconds.
  const ground = !i.pitch?.length && camera && (marks.length || camera.panorama || camera.proposal) ? pitchSource(camera, marks, review?.pitch_size ?? ASSUMED_PITCH) : null;
  if (ground) for (const key of sidelineByStillness(trackPaths(rekeyRows(rows ?? [], layer.index), ground), review?.pitch_size ?? ASSUMED_PITCH)) {
    if (!layer.byKey.has(key) && !verdicts.has(key)) verdicts.set(key, { team: null, role: "other", source: "model", confidence: 0.7 });
  }
  const labelled = layer.labels.map(l => ({ ...l, moments: layer.momentsOf.get(l.track_id) }));
  const inner = kitTimeline(inSpace(rekeyRows(shown, layer.index), space), kits, labelled, verdicts, onPitch);
  return { ...withOfficials(identityTimeline(inner, layer.index, verdicts, new Set(layer.byKey.keys()), i.people), i, kits, layer.index.key, layer.labels), plain };
}

const cuts = new WeakMap<PitchLink[], { seen: PitchPerson[]; cut: Stretch[] }>();
/** The pitch tracks that have a place, and the stretches they are cut into; the same for every label you give. */
function cutPitch(pitch: PitchLink[]) {
  const held = cuts.get(pitch);
  if (held) return held;
  const seen: PitchPerson[] = pitch.map(p => ({ id: p.id, samples: p.samples.flatMap(s => s.x === undefined || s.y === undefined ? [] : [{ vx: 0, vy: 0, lab: null, ...s, x: s.x, y: s.y }]) }));
  const made = { seen, cut: seen.flatMap(stretches) };
  cuts.set(pitch, made);
  return made;
}

const colours = new WeakMap<object, Map<number, Map<number, number[]>>>();
/** Everybody's shirt colour on the match video, by tracker label and hundredth of a second; the same for every label you give. */
function videoColours(rows: KitObservation[] | undefined): Map<number, Map<number, number[]>> {
  if (!rows) return new Map();
  let made = colours.get(rows);
  if (!made) {
    colours.set(rows, made = new Map());
    for (const r of rows) if (r.colour_lab && r.colour_lab.length >= 3) { const held = made.get(r.track_id), at = Math.round(r.time_s * 100); if (held) held.set(at, r.colour_lab); else made.set(r.track_id, new Map([[at, r.colour_lab]])); }
  }
  return made;
}

/** Spec 1410: the keepers and the referee by where they stand and how they move, at each moment (runs
 *  with whole-pitch tracks). `key` names a follow-cam track's person as `labels` do. */
function withOfficials(timeline: TeamTimeline, i: TeamInputs, kits: KitPrototype[], key: (track: number, t: number) => number, labels: TrackLabel[]): TeamTimeline {
  if (!i.pitch?.length || !i.pitchSize) return timeline;
  const { seen, cut } = cutPitch(i.pitch), named = (v: PitchSample) => ({ ...v, follow: v.follow === null ? null : key(v.follow, v.t) });
  const pitch = seen.map(p => ({ ...p, samples: p.samples.map(named) })), parts = cut.map(p => ({ ...p, samples: p.samples.map(named) }));
  const size = i.pitchSize, { eye, looks, assignments } = i, said = new Map(labels.map(l => [l.track_id, l.role]));
  // Spec 2090: the weights read each person's own tracks (`cut`), the same stretches as `parts`; your labels count for a stretch they cover most of.
  // Spec 2350: a referee you pointed out is him on the label you clicked; the labels joined to it are for the weights to judge.
  const clicked = i.people ? new Set((i.review?.track_labels ?? []).map(l => l.track_id)) : undefined;
  const told = (k: number) => {
    const roles = parts[k].samples.flatMap((s, n) => {
      const role = s.follow === null ? undefined : said.get(s.follow), raw = cut[k].samples[n].follow;
      return s.follow === null ? [] : [role === "referee" && clicked && (raw === null || !clicked.has(raw)) ? undefined : role];
    }), named = roles.filter(r => r), ref = named.filter(r => r === "referee").length;
    return named.length <= roles.length / 2 ? 0 : ref > named.length / 2 ? 1 : -1;
  };
  const weighed = eye && looks && assignments ? (_: Stretch[], keepers: ReadonlySet<number>) => {
    const inputs = { rows: assignments.observations, people: looks, eye }, referee = refereeByWeights(cut, keepers, size, kits, inputs, told);
    return referee && [...referee, ...awayByWeights(cut, keepers, size, kits, inputs, told)];
  } : undefined;
  // Spec 2190: far off, the whole-pitch view's colour for him is mostly grass; the match video's is his own.
  const worn = videoColours(assignments?.observations), onVideo = seen.map((p, k) => ({ id: p.id, samples: p.samples.map((v, n) => ({ ...pitch[k].samples[n], lab: v.follow === null ? v.lab : worn.get(v.follow)?.get(Math.round(v.t * 100)) ?? v.lab })) }));
  return officialsTimeline(timeline, key, pitch, holdReferee(onVideo, pitchOfficials(pitch, size, kits, labels, weighed, parts)), new Set(labels.map(l => l.track_id)), clicked);
}

/** Spec 940: what the chain ball needs to know about the people and the pitch. */
export type BallWho = {
  rows: Observation[] | undefined; timeline: TeamTimeline; offPitch: Set<number>; marks: PitchKeyframe[]; size: PitchSize | null | undefined;
  /** The pitch outline in the picture at a moment, as the lab draws it (null: none then). */
  outline?: (time_s: number) => Corners | null;
};

/** What the chain ball needs, from the same pitch and people the page shows. */
export function labBallWho(rows: Observation[] | undefined, timeline: TeamTimeline, offPitch: Set<number>, camera: LabCamera | undefined, review: Review | null | undefined, automaticBoundaries: Boundary[]): BallWho {
  const marks = usableMarks(camera, review), boundaries = review?.pitch_boundaries ?? [];
  const outlined = camera && (marks.length || boundaries.length || automaticBoundaries.length || camera.panorama || camera.proposal);
  return { rows, timeline, offPitch, marks, size: review?.pitch_size, outline: outlined ? t => boundaryAt(camera, boundaries, automaticBoundaries, t) ?? outlineAt(camera, marks, t) : undefined };
}

const BALL_ON_LINE = 0.02;  // a ball this close to the outline (fraction of the picture) is on the line
const SAMPLE_NEAR_S = 0.06; // a chain sighting meets the people sampled this close in time

/** Spec 1080 (Advanced tab): carry an unseen ball with the player who has it. On unless turned off. */
export type BallOptions = { carry?: boolean;
  /** Spec 1250: a whole-pitch Veo run's check of each chain sighting against the whole pitch. */ whole?: WholeCheck;
  /** Spec 1300 trials, off by default: see `ChainContext`. */ chain?: Pick<ChainContext, "hide" | "restarts" | "restartGround" | "restartSize">;
  /** Spec 1300: real sightings fill the path's gaps. Whole-pitch Veo runs only: on Hudl film half of them were cones and spares. */ gaps?: GapContext };

export function labBall(dense: DenseTracks | undefined, detections: string | undefined, assignments: Assignments | undefined, camera: LabCamera | undefined, chains?: BallChains, who?: BallWho, readings?: ChainReading[], options: BallOptions = {}): BallPoint[] {
  const path = seenBall(dense, detections, assignments, camera, chains, who, readings, options.whole, options.chain, options.gaps);
  if (options.carry === false) return path;
  const w = assignments?.image_width ?? 1920, h = assignments?.image_height ?? 1080;
  // Carriers are players and keepers: never a sideline person or someone standing off the pitch.
  const rows = (who?.rows ?? assignments?.observations ?? []).filter(o => !who || (!who.offPitch.has(o.track_id)
    && (who.timeline.at(o.track_id, o.time_s) ?? who.timeline.tracks.get(o.track_id))?.role !== "other"));
  return carryBall(path, rows, w / h, CARRY_REACH_S);
}

function seenBall(dense: DenseTracks | undefined, detections: string | undefined, assignments: Assignments | undefined, camera: LabCamera | undefined, chains?: BallChains, who?: BallWho, readings?: ChainReading[], whole?: WholeCheck, trial?: BallOptions["chain"], gaps?: GapContext): BallPoint[] {
  const w = assignments?.image_width ?? 1920, h = assignments?.image_height ?? 1080;
  if (chains?.chains.length) {
    // Spec 940: the worker's ball chains, judged by who is beside the ball and where the pitch is.
    const byTime = new Map<number, BallPerson[]>();
    for (const o of who?.rows ?? []) {
      if (o.image_box?.length !== 4) continue;
      const role = (who!.timeline.at(o.track_id, o.time_s) ?? who!.timeline.tracks.get(o.track_id))?.role;
      const list = byTime.get(o.time_s) ?? [];
      list.push({ x: (o.image_box[0] + o.image_box[2]) / 2, y: o.image_box[3], h: o.image_box[3] - o.image_box[1], sideline: role === "other" || who!.offPitch.has(o.track_id) });
      byTime.set(o.time_s, list);
    }
    const times = [...byTime.keys()].sort((a, b) => a - b);
    const peopleAt = (t: number) => {
      let lo = 0, hi = times.length - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (times[mid] < t) lo = mid + 1; else hi = mid; }
      const near = [times[lo - 1], times[lo]].filter(v => v !== undefined && Math.abs(v - t) <= SAMPLE_NEAR_S).sort((a, b) => Math.abs(a - t) - Math.abs(b - t))[0];
      return near === undefined ? null : byTime.get(near)!;
    };
    const size = who?.size ?? ASSUMED_PITCH;
    const source = who && camera && (who.marks.length || camera.panorama || camera.proposal) ? pitchSource(camera, who.marks, size) : null;
    const outlines = new Map<number, Corners | null>();
    const offPitch = who?.outline ? (t: number, x: number, y: number) => {
      if (!outlines.has(t)) outlines.set(t, who.outline!(t));
      const outline = outlines.get(t);
      if (!outline) return null;
      // The far side only: the camera stands on the near touchline, where a ball on the line is in play
      // and the drawn outline is least exact (NL vs Boldmere 3:27: the ball in front of the camera read as outside).
      const middle = outline.reduce((sum, c) => sum + c[1], 0) / outline.length;
      return y < middle && !insidePitch([x, y], outline, BALL_ON_LINE);
    } : undefined;
    const ctx = { width: w, height: h, peopleAt: times.length ? peopleAt : undefined, ground: source ? (t: number, x: number, y: number) => source.project(t, [x, y]) : undefined, size, offPitch, ...(whole ? { whole } : {}), ...trial, ...(gaps ? { gaps } : {}) };
    readings?.push(...readChains(chains, ctx)); // for scoring a run (scripts/lab-ball-path.mjs)
    return chainBall(chains, ctx);
  }
  const toPitch = camera ? (t: number, x: number, y: number) => stabilise(camera, t, x, y) : undefined;
  if (dense?.balls?.length) return trackBall(denseBalls(dense, w, h), w, h, toPitch);
  return detections ? trackBall(parseBalls(detections), w, h, toPitch) : [];
}

/** The pitch the live map draws until the owner sets the real size. */
export const ASSUMED_PITCH: PitchSize = PITCH_PRESETS[2].size;

export type AnalyticsInputs = {
  rows: Observation[]; camera: LabCamera | undefined; marks: PitchKeyframe[]; size: PitchSize | null | undefined;
  ball: BallPoint[]; frame: { w: number; h: number }; timeline: TeamTimeline; params?: Partial<AnalyticsParams>;
  /** A whole-pitch Veo run's own placement (Veo's follow-cam calibration), used in place of the camera. */
  source?: PitchSource | null;
  /** Spec 1480: the penalty boxes you shaped, on the pitch as placed now. */
  shapes?: BoxShape[];
  /** Spec 2470: the touchline the camera stands by, when the run knows it (`nearSide` of a whole-pitch Veo run). */
  nearSide?: "low" | "high";
  /** Spec 2520: the weights that judge passes; null for the rule alone. The trained file by default. */
  passModel?: PassModel | null;
  /** Spec 2630: weights for passes found in the picture (passLinker); null for none. */
  linkModel?: LinkModel | null;
  /** Spec 2530: the weights that judge balls won; null for the rule alone. The trained file by default. */
  wonModel?: TouchModel | null;
};

/** Who was where on the pitch and where the ball was, exactly as the live 2D pitch shows them: the same
 * placement and paths, with people standing along the touchlines left off (your labelled people always kept). */
export function labPlay({ rows, camera, marks, size, ball, frame, timeline, source: given }: AnalyticsInputs) {
  if (!given && (!camera || !(marks.length || camera.panorama || camera.proposal))) return null;
  const drawn = size ?? ASSUMED_PITCH;
  const source = given ?? pitchSource(camera!, marks, drawn);
  if (!source || !ball.length) return null;
  const all = trackPaths(rows, source);
  const sideline = sidelineTracks(all, drawn, id => timeline.tracks.get(id)?.source === "you");
  return { paths: new Map([...all].filter(([id]) => !sideline.has(id))), ball: ballPath(ball, source, frame.w, frame.h), size: drawn,
    teamAt: (track: number, time: number) => timeline.at(track, time) ?? timeline.tracks.get(track) };
}

/** Spec 2520: everybody's box at the sample nearest a moment, for judging passes on the picture. */
function picture(rows: Observation[], ball: BallPoint[]): Picture {
  const byTime = new Map<number, Observation[]>();
  for (const o of rows) if (o.image_box?.length === 4) (byTime.get(o.time_s) ?? byTime.set(o.time_s, []).get(o.time_s)!).push(o);
  const times = [...byTime.keys()].sort((a, b) => a - b);
  return { ball, boxesAt: t => {
    let lo = 0, hi = times.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (times[mid] < t) lo = mid + 1; else hi = mid; }
    const near = [times[lo - 1], times[lo]].filter(v => v !== undefined && Math.abs(v - t) <= 0.15).sort((a, b) => Math.abs(a - t) - Math.abs(b - t))[0];
    return near === undefined ? null : byTime.get(near)!;
  }, boxesNear: t => {
    let lo = 0, hi = times.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (times[mid] < t) lo = mid + 1; else hi = mid; }
    const t1 = times[lo], t0 = times[lo - 1] ?? t1;
    if (t1 === undefined) return [];
    const A = new Map((byTime.get(t0) ?? []).map(o => [o.track_id, o])), B = new Map((byTime.get(t1) ?? []).map(o => [o.track_id, o]));
    // Moved between two samples a second or less apart; otherwise only a sample within 0.4 s of the moment counts.
    const f = t1 > t0 && t1 - t0 <= 1 ? Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) : null, out: Pick<Observation, "track_id" | "image_box">[] = [];
    for (const id of new Set([...A.keys(), ...B.keys()])) {
      const a = A.get(id)?.image_box, b = B.get(id)?.image_box;
      if (a && b && f !== null) out.push({ track_id: id, image_box: a.map((n, i) => n + (b[i] - n) * f) });
      else if (a && t - t0 <= 0.4) out.push({ track_id: id, image_box: a });
      else if (b && t1 - t <= 0.4) out.push({ track_id: id, image_box: b });
    }
    return out;
  } };
}

/** Pitch analytics tags from that play. */
export function labAnalytics(inputs: AnalyticsInputs, play = labPlay(inputs)): AnalyticsTag[] {
  const { rows, marks, ball, params, shapes = [], nearSide, passModel = passWeights as PassModel, linkModel = passLinkWeights as LinkModel, wonModel = wonWeights as TouchModel } = inputs;
  const ballKinds = new Map(ball.map(b => [b.time_s, b.held ? 1 : b.carried ? 2 : b.whole ? 3 : 0]));
  return play ? analyticsTags({ ...play, params, held: ballsHeld(rows, ball), box: marksBox(marks), nearSide, ballKinds, picture: picture(rows, ball), passModel, linkModel, wonModel, ...(shapes.length ? { shapedAt: (t: number) => shapedAt(shapes, t) } : {}) }) : [];
}

export type RunFiles = {
  sourceSha: string; assignments: Assignments; review: Review | null; appearance?: Appearance; dense?: DenseTracks;
  motion?: CameraMotion; panorama?: Panorama; detections?: string; remembered?: KitPrototype[];
  /** Spec 930: identities.json, and a whole-pitch run's pitch tracks (as `pitchPeople` reads them). */
  people?: PeopleDoc; pitch?: PitchLink[]; pitchSize?: { length_m: number; width_m: number }; eye?: Eye;
  /** Spec 940: ball_chains.json. */
  ballChains?: BallChains;
  /** Ask for balanced colour (benchmark candidates); raw otherwise. */
  colour?: ColourSpace;
  /** Match title: its age group gives the pitch shape for the goal outline, as on the page. */
  title?: string;
};
export type Prediction = { time_s: number; track_id: number; team: Assignment["team"]; role: Assignment["role"]; source: Assignment["source"] | null; shown: boolean };

/** Where the pitch is for a run's files, as the page builds it: the camera, the automatic
 * boundaries, and the people standing off the known pitch (spectators, other pitches). */
export function labPlace(f: RunFiles) {
  const panorama = labPanorama(f.panorama, f.assignments.observations, f.title, f.review?.pitch_size, markedGoals(f.panorama, f.review?.pitch_panorama));
  const camera = labCamera(f.motion, panorama, f.review, f.sourceSha), automaticBoundaries = automaticBoundariesFor(f.motion, f.sourceSha);
  const offPitch = labOffPitch({ assignments: f.assignments, dense: f.dense, appearance: f.appearance, review: f.review, camera, automaticBoundaries, remembered: [] });
  return { camera, automaticBoundaries, offPitch };
}

/**
 * Every person's team and role from a run's files, decided as the page decides them. Spec 890: the
 * Training tab's Set up teams shows these; `place` can be kept between label changes (it depends only
 * on the camera files, the observations and the pitch fields of the review).
 */
export function labTeams(f: RunFiles, place: ReturnType<typeof labPlace> = labPlace(f)) {
  const { camera, automaticBoundaries, offPitch } = place;
  const people = labPeople(f.people, f.sourceSha, f.pitch);
  const inputs: TeamInputs = { assignments: f.assignments, dense: f.dense, appearance: f.appearance, review: f.review, camera, automaticBoundaries, remembered: f.remembered ?? [], people, pitch: f.pitch, pitchSize: f.pitchSize, eye: f.eye, looks: labPeople(f.people, f.sourceSha) };
  const rows = labRows(f.assignments, f.dense);
  const space = labSpace(rows, f.colour);
  const kits = labKits(rows, f.review, inputs.remembered, space, people);
  return { camera, automaticBoundaries, kits, offPitch, timeline: labTimeline(inputs, rows, kits, offPitch, space) };
}

/**
 * Spec 760 predictions: for every sample time, each person as the lab's overlay shows them (a person
 * the overlay hides gets no team or role) and the match ball in image pixels.
 */
export function labPredictions(f: RunFiles) {
  const rows = labRows(f.assignments, f.dense);
  const space = labSpace(rows, f.colour);
  const { camera, automaticBoundaries, kits, timeline, offPitch } = labTeams(f);
  const ball = labBall(f.dense, f.detections, f.assignments, camera, f.ballChains, labBallWho(f.assignments.observations, timeline, offPitch, camera, f.review, automaticBoundaries));
  const w = f.assignments.image_width, h = f.assignments.image_height;
  const index = indexObservations(f.assignments.observations);
  const observations: Prediction[] = [], balls: { time_s: number; x: number; y: number }[] = [];
  for (const time of [...new Set(f.assignments.observations.map(o => o.time_s))].sort((a, b) => a - b)) {
    const frame = overlayAt({ w, h, index, teams: timeline.tracks, teamAt: timeline.at, selected: null, showBoxes: true, everyone: false, ball, showBall: true, camera, marks: usableMarks(camera, f.review), boundaries: f.review?.pitch_boundaries ?? [], automaticBoundaries }, time);
    const shown = new Map(frame.people.map(p => [p.row.track_id, p.info]));
    for (const o of f.assignments.observations.filter(r => r.time_s === time)) {
      const info = shown.get(o.track_id);
      const visible = shown.has(o.track_id);
      observations.push({ time_s: time, track_id: o.track_id, team: visible ? info?.team ?? null : null, role: visible ? info?.role ?? null : null, source: visible ? info?.source ?? null : null, shown: visible });
    }
    if (frame.ball) balls.push({ time_s: time, x: frame.ball.x * w, y: frame.ball.y * h });
  }
  return { source_sha256: f.sourceSha, observations, ball: balls, kits: kits.length, colour: space };
}
