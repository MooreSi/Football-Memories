import type { HudlMoment } from "../../api/hudl";
import { looksLikePlayer } from "../../lib/hudlPlayer";
import { codeSides } from "../../lib/matchProfile";
import type { AnalyticsType } from "./analyticsTags";
import type { Team } from "./labTypes";

/* Hudl's own tags for the minutes a Video Lab run analysed (owner request, 3 December 2026: a run made
 * from a Hudl match shows Hudl's tags beside the app's pitch analytics). The tags are the club's, read
 * from the helper's cached match detail the page already loads; nothing here talks to Hudl. They are
 * shown as Hudl recorded them and are never edited, approved or mixed into the app's own tags. */

/** Hudl stems (the code after its team prefix) onto the pitch analytics tag they compare with.
 *  scripts/score-analytics-tags.mjs keeps its own, narrower copy: the kinds the pitch reader can give. */
export const HUDL_STEMS: Record<string, AnalyticsType> = {
  "POSSESSION": "possession", "CONTESTED POSSESSION": "contested_possession", "BALL OUT OF PLAY": "ball_out_of_play",
  "THROW": "throw", "THROW IN": "throw", "GOAL KICK": "goal_kick", "CORNER": "corner",
  "FREE KICK": "free_kick", "ATTACKING FREE KICK": "free_kick", "DEFENSIVE FREE KICK": "free_kick",
  "DEFENSIVE THIRD ENTRY": "defensive_third_entry", "MIDFIELD THIRD ENTRY": "midfield_third_entry",
  "ATTACKING THIRD ENTRY": "attacking_third_entry", "PENALTY AREA ENTRY": "penalty_area_entry",
  "GOAL": "goal", "CROSS": "cross", "CHANCE": "chance", "ON TARGET": "on_target", "SHOT ON TARGET": "on_target",
  "PASS": "pass", "PASSES": "pass", "PASSING": "pass", "PASS COMPLETED": "pass", "SUCCESSFUL PASS": "pass",
  "KICK OFF": "kick_off", "FOUL": "foul", "PENALTY": "penalty",
};

/** One Hudl tag inside an analysed window. time_s and end_s are run seconds (0 is the window's start);
 *  source_time_s is the tag's own time in the Hudl video. type is the analytics tag it compares with. */
export type HudlTag = { id: string; code: string; label: string; type: AnalyticsType | null; team: Team | null; time_s: number; end_s: number; source_time_s: number };

/** A Hudl run's tags as the page holds them: null with a note when they could not be read. */
export type HudlRun = { tags: HudlTag[] | null; note: string | null };

/** The match's tags that start inside the window [offset, offset + duration), in run seconds and time
 *  order. Whose a code is comes from the whole match (codeSides), not only the window. Codes that name
 *  a player are left out: they say who was involved, not what happened. */
export function hudlWindowTags(moments: HudlMoment[], club: string | null, offset: number, duration: number): HudlTag[] {
  if (!(duration > 0) || !Number.isFinite(offset)) return [];
  const place = codeSides(moments, club);
  const tags: HudlTag[] = [];
  for (const m of moments) {
    const start = m.time_s - offset;
    if (!Number.isFinite(start) || start < 0 || start >= duration) continue;
    const code = String(m.category).replaceAll("&amp;", "&").trim();
    if (!code || looksLikePlayer(code)) continue;
    const { side, stem } = place(code);
    tags.push({
      id: `hudl-${m.id}`, code, label: stem.toLowerCase(), type: HUDL_STEMS[stem] ?? null,
      team: side === "ours" ? "own" : side === "theirs" ? "opponent" : null,
      time_s: start, end_s: Math.min(duration, start + Math.max(0, m.duration_s ?? 0)), source_time_s: m.time_s,
    });
  }
  return tags.sort((a, b) => a.time_s - b.time_s || a.id.localeCompare(b.id));
}

/** Seconds of the window Hudl gave each team the ball. */
export function hudlPossession(tags: HudlTag[]): Record<Team, number> {
  const held = { own: 0, opponent: 0 };
  for (const t of tags) if (t.type === "possession" && t.team) held[t.team] += Math.max(0, t.end_s - t.time_s);
  return held;
}
