/**
 * App spec 1220: one player across a whole Veo match.
 *
 * A match is analysed as whole-pitch windows of at most ten minutes that overlap by 12 s
 * (`wholeMatchPlan`); the "Match identities" run reads every window (`matchWindows`) and writes
 * `match_identities.json`: people (pitch-track pieces chained through meetings and seams) and
 * players (people joined by one team's shirt number or the owner's own player identity), with
 * movement stats for players only.
 */
import { FRAGMENT_S } from "./preAnalysis";

export const WINDOW_S = 600, OVERLAP_S = 12, SLIVER_S = 30;
export type PlanWindow = { start_s: number; duration_s: number };

/** Windows covering each half (Veo's halves; a listed half under five minutes is a fragment), or the
 *  whole recording when Veo lists none. A tail under SLIVER_S after the last window is left out. */
export function wholeMatchPlan(matchDurationS: number | null | undefined, halves?: number[][] | null): PlanWindow[] {
  const known = typeof matchDurationS === "number" && Number.isFinite(matchDurationS) && matchDurationS > 0;
  if (!known) return [];
  const spans = (halves ?? []).filter(h => h.length === 2 && h[0] >= 0 && h[1] - h[0] >= FRAGMENT_S && h[1] <= matchDurationS + 1);
  const out: PlanWindow[] = [];
  for (const [from, to] of spans.length ? spans : [[0, matchDurationS]]) {
    for (let start = from; ; start += WINDOW_S - OVERLAP_S) {
      const duration = Math.min(WINDOW_S, to - start);
      if (duration < SLIVER_S) break;
      out.push({ start_s: Math.round(start * 10) / 10, duration_s: Math.round(duration * 10) / 10 });
      if (start + duration >= to) break;
    }
  }
  return out;
}

type RunLike = { id: string; sample_id?: string; state: string; created_at?: string; artifacts?: string[]; mode?: string };
type SampleLike = { id: string; veo_match_id?: string; source_offset_s?: number };
export type MatchWindow<J extends RunLike = RunLike> = { job: J; offset_s: number; numbers: boolean };

/** One finished whole-pitch run per window of this run's Veo match, in match order: a window's run
 *  with shirt numbers read first, then its latest. */
export function matchWindows<J extends RunLike>(job: J, jobs: J[], samples: SampleLike[]): MatchWindow<J>[] {
  const sampleOf = new Map(samples.map(s => [s.id, s]));
  const match = sampleOf.get(job.sample_id ?? "")?.veo_match_id;
  if (!match) return [];
  const best = new Map<string, J>();
  const score = (j: J) => [j.artifacts?.includes("jersey_observations.json") ? 1 : 0, Date.parse(j.created_at ?? "") || 0];
  for (const j of jobs) {
    const sample = sampleOf.get(j.sample_id ?? "");
    if (!sample || sample.veo_match_id !== match || j.state !== "complete" || j.mode === "match-identities") continue;
    if (!j.artifacts?.includes("pitch_tracks.json") || !j.artifacts.includes("veo_geometry.json")) continue;
    const held = best.get(sample.id);
    const [a1, a2] = score(j), [b1, b2] = held ? score(held) : [-1, -1];
    if (!held || a1 > b1 || (a1 === b1 && a2 > b2)) best.set(sample.id, j);
  }
  return [...best].map(([sample, j]) => ({ job: j, offset_s: sampleOf.get(sample)?.source_offset_s ?? 0, numbers: !!j.artifacts?.includes("jersey_observations.json") }))
    .sort((a, b) => a.offset_s - b.offset_s);
}

export type Stretch = { job_id: string; track: number; from_s: number; to_s: number; match_from_s: number; match_to_s: number };
/** Spec 1260 added `role` and `end` (the window's goal a keeper kept); older documents have neither. */
export type MatchPerson = { id: number; team: string | null; role?: "player" | "goalkeeper"; end?: "low" | "high" | null; number: number | null; number_votes: number; number_source: string | null; player_id: string | null; seconds: number; stretches: Stretch[] };
export type MatchPlayer = { people: number[]; player_id: string | null; number: number | null; team: string | null; role?: "player" | "goalkeeper"; keeper_s?: number; distance_m: number; top_speed_ms: number; sprints: number; seconds: number; coverage: number; heat: number[][]; average_position: [number, number] | null };
export type MeetingToCheck = { job_id: string; a: number; b: number; start_s: number; end_s: number; verdict: string };
export type MatchIdentities = {
  version: 1; pitch: { length_m: number; width_m: number }; analysed_s: number;
  windows: { job_id: string; offset_s: number; duration_s: number; own_from_s: number; own_to_s: number; sideline_tracks: number; keepers?: { track: number; end: "low" | "high"; team: string | null }[] }[];
  kits: { team: string; lab: number[] }[]; meetings: Record<string, number>;
  summary: { people: number; seconds: number; median_s: number; share_at_least: Record<string, number> };
  people: MatchPerson[]; players: MatchPlayer[]; checks: MeetingToCheck[]; limitations: string[];
};

export function isMatchIdentities(v: unknown): v is MatchIdentities {
  const d = v as MatchIdentities;
  return !!d && d.version === 1 && Array.isArray(d.windows) && Array.isArray(d.people) && Array.isArray(d.players) && Array.isArray(d.checks)
    && typeof d.analysed_s === "number" && !!d.pitch && d.players.every(p => Array.isArray(p.people) && typeof p.distance_m === "number");
}

type SquadMember = { id: number; display_name: string; shirt_number: string | null };
export type MatchName = { number: number; player_id: number };

/** How a player is shown (owner decision 033, provisional): only the owner's own identity or our
 *  team's number names a child; opponents and unknown kits go by number only. */
export function playerLabel(player: Pick<MatchPlayer, "player_id" | "team" | "number" | "role">, squad: SquadMember[], names: MatchName[]): string {
  const name = baseLabel(player, squad, names);
  return player.role === "goalkeeper" ? `${name} · GK` : name;
}

function baseLabel(player: Pick<MatchPlayer, "player_id" | "team" | "number">, squad: SquadMember[], names: MatchName[]): string {
  if (player.player_id) {
    const named = squad.find(s => String(s.id) === player.player_id);
    if (named) return player.number !== null && player.team === "own" ? `${named.display_name} (${player.number})` : named.display_name;
  }
  if (player.number === null) return "Unassigned";
  if (player.team === "own") {
    const chosen = names.find(n => n.number === player.number);
    const usual = squad.filter(s => s.shirt_number?.trim() === String(player.number));
    const member = chosen ? squad.find(s => s.id === chosen.player_id) : usual.length === 1 ? usual[0] : undefined;
    return member ? `${member.display_name} (${player.number})` : `Our ${player.number}`;
  }
  if (player.team === "opponent") return `Opponent ${player.number}`;
  const kit = player.team ? player.team[0].toUpperCase() + player.team.slice(1) : "Unknown kit";
  return `${kit} · ${player.number}`;
}
