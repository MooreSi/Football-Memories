import type { AnalyticsTag, AnalyticsType } from "./analyticsTags";
import type { Strikers } from "./shooters";

/* App spec 900: match moments a whole-pitch Veo run's model suggested (the worker's
 * match_moments.json): Veo-style events (kick-off, shot, goal, out of play, restarts) with the team,
 * spotted from every player's pitch position, the ball and Veo's camera path by a model trained on
 * Veo's own match events. Always unconfirmed suggestions, shown as pitch analytics, never as Veo tags.
 *
 * Teams: the worker learns the two kits of the window. When it was given the kit you taught
 * (own_ref_ab) its "own" is our team; otherwise its "own" is only its first kit (kits_ab[0]), so the
 * page maps the teams by the kit you taught here (ours, else the opponent's), and with none taught
 * shows no team. */
export type MatchMoment = { type: string; side: "own" | "opponent"; time_s: number; source_time_s: number; score: number; rule: string | null; label_origin: string; confirmed: boolean;
  /** Spec 1460: shots judged on film only, the chance that the keeper saved it. */
  saved?: number;
  /** Spec 2070: shots read on film only, how likely each person near it struck it: [track, log odds], best first. */
  strikers?: [number, number][];
  /** Spec 2590: corners and throw-ins only, the longest the ball stayed still in the 4 s before (and 1 s after), seconds. */
  ball_still_s?: number;
  /** Spec 2640: at a shot or goal, the picture's spells with the ball before it, [track, from, to, sightings]. */
  holders?: unknown;
  /** Spec 2070: the follow-cam track of who struck it, checked on film by eye. The worker never writes this. */
  struck_by?: number;
  /** Spec 2540: his shirt number, checked on film by eye where the app could not name him. The worker never writes this. */
  struck_shirt?: number };
export type MatchMoments = { version: number; label_origin: string; model_sha256: string | null; kits_ab: number[][] | null; own_ref_ab: number[] | null; moments: MatchMoment[];
  /** Spec 2070: how the worker read the strikers; `rule` is what the app's own answer counts beside their scores. */
  strikers?: { named: number; rule?: number } };

export const KINDS: Record<string, AnalyticsType> = {
  "KICK OFF": "kick_off", SHOT: "shot", GOAL: "goal", "OUT OF PLAY": "ball_out_of_play", "GOAL KICK": "goal_kick",
  "CORNER KICK": "corner", "THROW IN": "throw", FOUL: "foul", "FREE KICK": "free_kick", "PENALTY KICK": "penalty",
};

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export function isMatchMoments(value: unknown): value is MatchMoments {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<MatchMoments>;
  return typeof v.version === "number" && Array.isArray(v.moments) && v.moments.every(m =>
    !!m && typeof m.type === "string" && (m.side === "own" || m.side === "opponent") && finite(m.time_s) && finite(m.score));
}

/** Which of the file's kits is ours: the file's own word when it was given a taught kit, else the
 * kit nearer (in a, b) the one you taught as ours; else (spec 980) the kit that is not the one you
 * taught as the opponent's; null when neither is known. */
function ourKitIndex(file: MatchMoments, ownKit?: number[], opponentKit?: number[]): 0 | 1 | null {
  if (file.own_ref_ab) return 0;
  if (!file.kits_ab || file.kits_ab.length < 2) return null;
  const nearer = ([, a, b]: number[]): 0 | 1 => { const d = file.kits_ab!.map(([ka, kb]) => Math.hypot(a - ka, b - kb)); return d[0] <= d[1] ? 0 : 1; };
  if (ownKit && ownKit.length >= 3) return nearer(ownKit);
  if (opponentKit && opponentKit.length >= 3) return nearer(opponentKit) === 0 ? 1 : 0;
  return null;
}

/** The least sure the model may be of a goal for the app to count it. Over the whole Easington and
 *  Cropredy matches (14 Dec 2026) every goal Veo had scored 75% or more and every goal Veo did not
 *  have 50% or less (the shot before it, the restart after it, were the model's surer calls). */
export const GOAL_MIN_SCORE = 0.6;
/** Spec 1290: the least sure the model may be of a moment, by kind, for the app to count it (the
 *  model's own cut-offs, tuned on 4-minute clips, let through two to three times Veo's fouls and free
 *  kicks). Fouls 75%, free kicks 85%: better against Veo on both whole matches, each tuned on the other,
 *  and on the unseen clips of 17 other matches (fouls F1 0.34 -> 0.39, free kicks 0.48 -> 0.56). Shots,
 *  corners, goal kicks and throw-ins stay at the model's own (goal kicks at 95% lost on the clips;
 *  Veo logs too few throw-ins to tune them against). Applied after the model's football rules, which
 *  gives the same moments as cutting while decoding (checked on both matches). */
export const MIN_SCORE: Readonly<Record<string, number>> = { GOAL: GOAL_MIN_SCORE, FOUL: 0.75, "FREE KICK": 0.85 };
/** Spec 1420: the worker's word for a goal settled by the restart after it. It has its own cut-off, so
 *  the app's (which only ever stood in for that) does not apply. */
const JUDGED = "next restart";
/** Whether the app counts a moment of the model's: sure enough for its kind. */
export const trustedMoment = (m: Pick<MatchMoment, "type" | "score"> & { rule?: string | null }): boolean =>
  (m.type === "GOAL" && m.rule === JUDGED) || m.score >= (MIN_SCORE[m.type] ?? 0);

const momentId = (m: MatchMoment, i: number): string => `moment-${KINDS[m.type]}-${i}-${Math.round(m.time_s * 100)}`;

/** Spec 2070: the film network's scores for each shot, by the id its tag gets below; none on a run read before it. */
export function strikersOf(file: MatchMoments): Strikers | undefined {
  const rule = file.strikers?.rule;
  if (!finite(rule)) return undefined;
  return { rule, shots: new Map(file.moments.flatMap((m, i) => m.type === "SHOT" && Array.isArray(m.strikers) ? [[momentId(m, i), m.strikers] as const] : [])),
    checked: new Map(file.moments.flatMap((m, i) => m.type === "SHOT" && finite(m.struck_by) ? [[momentId(m, i), m.struck_by] as const] : [])) };
}

/** Spec 2540: the shirt of who took the shot at a moment of the run, where somebody read it on film; null everywhere else. */
export function shirtsOf(file: MatchMoments | null | undefined): (t: number) => string | null {
  const read = (file?.moments ?? []).flatMap(m => m.type === "SHOT" && finite(m.struck_shirt) ? [{ t: m.time_s, shirt: String(m.struck_shirt) }] : []);
  return t => read.find(r => Math.abs(r.t - t) < 0.01)?.shirt ?? null;
}

export function momentsAsAnalytics(file: MatchMoments, ownKit?: number[], opponentKit?: number[]): AnalyticsTag[] {
  const ours = ourKitIndex(file, ownKit, opponentKit);
  const team = (side: "own" | "opponent") => ours === null ? null : (side === "own") === (ours === 0) ? "own" : "opponent";
  return file.moments.flatMap((m, i) => {
    const type = KINDS[m.type];
    if (!type || !trustedMoment(m)) return [];
    return [{
      id: momentId(m, i), type, team: team(m.side), time_s: m.time_s, end_s: m.time_s, track_id: null,
      evidence: `Match moments model, ${Math.round(m.score * 100)}%${m.rule ? ` (${m.rule} rule)` : ""}: trained on Veo's match events, unconfirmed`,
    }];
  });
}

/** What a whole-pitch run adds to the model's events from the pitch reader: every Hudl-style tag the
 *  model never names (possession, passes and crosses, so its video draws pass arrows and rings the player
 *  on the ball; the entries into thirds and the box; chances and efforts on target). The model's own
 *  kinds (shots, goals, restarts, the ball going out) stay the model's alone. Owner, 7 December 2026:
 *  a Veo match gets the Hudl-style analytics in its moments, as other runs do. */
const MODEL_KINDS = new Set<AnalyticsType>(Object.values(KINDS));
export function withReaderPlay(model: AnalyticsTag[], reader: AnalyticsTag[]): AnalyticsTag[] {
  return [...model, ...reader.filter(t => !MODEL_KINDS.has(t.type))].sort((a, b) => a.time_s - b.time_s);
}

/** Spec 1420 (owner, 22 December 2026): where the model read the run, its shots are the chances. The
 *  pitch reader's "chance" is any fast ball towards goal, and over six whole matches only a third of
 *  them were near a shot of Veo's (the model's shots: two thirds); its "on target" needs the ball seen
 *  crossing the line, which it almost never is (none in a 5-0 win). A run without the model keeps them. */
const READER_ATTEMPTS = new Set<AnalyticsType>(["chance", "on_target"]);
export function withoutReaderAttempts<T extends { id: string; type: AnalyticsType }>(tags: T[]): T[] {
  const model = (t: T) => t.id.startsWith("moment-");
  return tags.some(model) ? tags.filter(t => model(t) || !READER_ATTEMPTS.has(t.type)) : tags;
}
