import { gameState, seasonGameLines } from "./gameState";
import type { HudlMatch } from "../api/hudl";
import { isTrialId } from "../api/analysedMatches";
import { opponentRecords } from "./headToHead";
import { fixtureDate, fixtureParts, latestFirst, ukDate } from "./hudlFixture";
import { possession, possessionTotals, withPossessionTime } from "./insights";
import { type Corrections, matchScore } from "./matchScore";
import { type Axis, teamProfile } from "./matchProfile";
import { hudlTeamStats } from "./hudlTeamStats";
import { type Territory, territory } from "./territory";
import { hudlRadar, veoRadar } from "./radarAxes";
import { playerPerformance } from "./playerPerformance";
import { type MatchGoals, matchGoalLines, topScorers } from "./goals";
import { bothKnown, keepingOf, seasonKeeping, type TeamKeeping } from "./keeping";

/** Spec 230: the numbers on a shareable report, kept apart from drawing them. */
export type ReportLine = { label: string; value: string };
/** One both-sides number on the match report's key stats (owner request 2026-12-08). */
export type ReportStat = { label: string; ours: number; theirs: number; unit?: "%" };
export type Report = { kind: "match" | "season" | "tournament"; eyebrow: string; title: string; subtitle: string; headline: string | null; possession: { ours: number; theirs: number } | null;
  ours: string; theirs: string; lines: ReportLine[]; player: { name: string; lines: ReportLine[]; note?: string } | null;
  /** Season/tournament: games played, won, drawn, lost; `unscored` have no result. */
  record?: { played: number; won: number; drawn: number; lost: number; unscored: number } | null;
  /** Season only (owner request 2026-11-15): each game won, drawn and lost, newest first. */
  results?: { won: string[]; drawn: string[]; lost: string[] } | null;
  /** Season only (spec 270; likely scorers counted from 2026-11-17): the top three scorers,
   *  and a note of how many are only likely and how many goals have no scorer. */
  scorers?: { lines: ReportLine[]; note: string | null } | null;
  /** Match only (owner request 2026-12-08): key match stats drawn as bars, the Match Profile
   *  radar, and goalkeeping for the team whoever was in goal. */
  stats?: ReportStat[] | null;
  radar?: Axis[] | null;
  /** Match only (owner request 2026-12-08): where the game was played, from Hudl's third entries. */
  territory?: Territory | null;
  keeping?: { lines: ReportLine[]; note: string } | null;
  /** Spec 1450: the other team's goalkeeping, the same four numbers, where its saves are known. */
  theirKeeping?: ReportLine[] | null };

/** The same named player/position/corrections as My Player; report values retain source notes. */
function playerSection(matches: HudlMatch[], club: string | null, name: string | null, position: string | null, goals: Record<string, MatchGoals> | undefined, corrections: Corrections | undefined): Report["player"] {
  if (!name) return null;
  const result = playerPerformance({ matches, name, position, club, goals, corrections });
  if (!result.cards.find(c => c.label === "Games played")?.value) return null;
  const required = result.keeper ? [] : ["Games played", "Goals scored", "Shots on target", "Passes", "Chances", "Crosses", "Regains", "Fouls", "Defensive 1v1s", "Attacking 1v1s", "Penalties scored"];
  const shown = result.cards.filter(c => result.keeper || c.value !== null || required.includes(c.label));
  return { name, lines: shown.map(c => ({ label: c.label === "Goals saved" ? "Shots saved" : c.label,
    value: c.value === null ? "—" : `${c.value.toLocaleString("en-GB")}${c.percent ? "%" : ""}` })),
    note: `${result.keeper ? "Goalkeeper" : "Outfield"}. Sources: ${shown.filter(c => c.value !== null).map(c => `${c.label}: ${c.note}`).join("; ")}. — means not recorded.` };
}

type Row = { label: string; own: number; opponent: number };
// Owner request 2026-11-15: Veo's attempts are its "shots on goal".
const veoLabel = (label: string) => (label === "Attempts" ? "Shots on goal" : label);

/** Key match stats, as on the match page. Veo's penalties always shown, 0 - 0 when Veo saw none. */
function keyStats(rows: Row[], veo: boolean): ReportStat[] {
  const stats = rows.map((r): ReportStat => (r.label === "Possession %"
    ? { label: "Possession", ours: r.own, theirs: r.opponent, unit: "%" }
    : { label: veo ? veoLabel(r.label) : r.label, ours: r.own, theirs: r.opponent }));
  return !veo || stats.some((x) => x.label === "Penalties") ? stats : [...stats, { label: "Penalties", ours: 0, theirs: 0 }];
}

/** Owner request 2026-12-08: the team's goalkeeping, every keeper in the match added
 *  together. Shots faced are saves plus goals conceded, as on My Player. */
function teamKeeping(goals: MatchGoals | undefined): Report["keeping"] {
  if (!goals) return null;
  const { ours, estimated, film } = keepingOf(goals);
  const how = ours.saves === null ? "saves not recorded" : estimated && goals.keepers.some((k) => k.estimated || k.saves === null) ? (film ? "saves read on the film by the app" : "saves estimated from what followed each shot")
    : goals.keepers.some((k) => !k.confirmed) ? "includes estimates" : "saved keepers";
  return { lines: keepingLines(ours), note: `All keepers in this match together · ${how}` };
}

function keepingLines(k: TeamKeeping): ReportLine[] {
  const shown = (n: number | null, unit = "") => (n === null ? "—" : `${n}${unit}`);
  return [
    { label: "Shots saved", value: shown(k.saves) }, { label: "Goals conceded", value: String(k.conceded) },
    { label: "Shots faced", value: shown(k.faced) }, { label: "Save %", value: shown(k.pct, "%") },
  ];
}

export function matchReport(match: HudlMatch, club: string | null, corrections: Corrections | undefined,
  veoRows?: Row[], goals?: MatchGoals): Report {
  const moments = match.moments ?? [];
  const opponent = fixtureParts(match.title, club)?.opponent ?? "Opposition";
  const date = fixtureDate(match.title);
  const score = matchScore(match, club, corrections);
  const poss = possession(moments, club);
  // A match the app analysed reads its analytics as Hudl metrics, as its Match Profile does (owner,
  // 14 Dec 2026: the report and the profile differed), whatever Veo-style rows it carries.
  const veo = Boolean(veoRows?.length) && !isTrialId(match.id);
  const radar = veo ? veoRadar(veoRows!).map((x) => ({ ...x, name: veoLabel(x.name) }))
    : hudlRadar(withPossessionTime(teamProfile(moments, club), poss).axes, territory(moments, club));
  return {
    record: null, results: null,
    kind: "match", eyebrow: `MATCH REPORT · ${match.age_group}`, title: `${club || "Us"} v ${opponent}`, subtitle: date ? ukDate(date) : match.title,
    headline: score ? `${score.ours} - ${score.theirs}` : null, possession: poss && { ours: poss.oursPct, theirs: poss.theirsPct },
    ours: club || "Us", theirs: opponent,
    stats: keyStats(veo ? veoRows! : hudlTeamStats(moments, club), veo), radar: radar.length >= 3 ? radar : null,
    lines: goals ? matchGoalLines(goals).filter((l) => l.label === "Scorers") : [],
    keeping: teamKeeping(goals), theirKeeping: goals && bothKnown(keepingOf(goals)) ? keepingLines(keepingOf(goals).theirs) : null,
    territory: veo ? null : territory(moments, club),
    // Owner request 2026-12-08: no selected player on a match report.
    player: null,
  };
}

function scorerSection(matches: HudlMatch[], goals: Record<string, MatchGoals> | undefined): Report["scorers"] {
  if (!goals) return null;
  const { top, likely, unnamed } = topScorers(matches.flatMap((m) => (goals[m.id] ? [goals[m.id]] : [])));
  if (!top.length && !unnamed) return null;
  const plural = (n: number) => `${n} goal${n === 1 ? "" : "s"}`;
  const note = [likely ? `${plural(likely)} by a likely scorer, not yet confirmed` : "", unnamed ? `${plural(unnamed)} with no scorer` : ""]
    .filter(Boolean).join(" · ");
  return { lines: top.map((s, i) => ({ label: `${i + 1}. ${s.name}`, value: plural(s.goals) })), note: note || null };
}

/** Spec 290: scored first, came from behind, clean sheets, from fully timed matches only. */
function gameLines(matches: HudlMatch[], club: string | null, corrections: Corrections | undefined, goals: Record<string, MatchGoals>) {
  const scores = matches.map((m) => matchScore(m, club, corrections));
  return seasonGameLines(matches.map((m, i) => (goals[m.id] ? gameState(goals[m.id].goals, scores[i]) : { complete: false as const, reason: "" })), scores);
}

export function seasonReport(matches: HudlMatch[], scope: string, club: string | null, corrections: Corrections | undefined, player: string | null,
  goals?: Record<string, MatchGoals>, position: string | null = null): Report {
  const records = opponentRecords(matches, club, corrections);
  const sum = (k: "won" | "drawn" | "lost" | "goalsFor" | "goalsAgainst" | "scored") => records.reduce((n, r) => n + r[k], 0);
  const poss = possessionTotals(matches.map((m) => m.moments ?? []), club);
  const scored = sum("scored");
  const results = { won: [] as string[], drawn: [] as string[], lost: [] as string[] };
  for (const m of latestFirst(matches)) {
    const score = matchScore(m, club, corrections);
    if (!score) continue;
    const line = `${fixtureParts(m.title, club)?.opponent ?? m.title} ${score.ours}-${score.theirs}`;
    results[score.ours > score.theirs ? "won" : score.ours < score.theirs ? "lost" : "drawn"].push(line);
  }
  const season = goals ? seasonKeeping(matches.flatMap((m) => (goals[m.id] ? [goals[m.id]] : []))) : null;
  return {
    results, scorers: scorerSection(matches, goals),
    keeping: season && { lines: keepingLines(season.ours), note: `From ${season.matches} of ${season.of} matches${season.estimated ? " · includes estimates from what followed each shot" : ""}` },
    theirKeeping: season && keepingLines(season.theirs),
    record: { played: matches.length, won: sum("won"), drawn: sum("drawn"), lost: sum("lost"),
      unscored: matches.length - sum("won") - sum("drawn") - sum("lost") },
    kind: "season", eyebrow: "SEASON REPORT", title: `${club || "Our team"}`, subtitle: scope,
    headline: scored ? `W${sum("won")} D${sum("drawn")} L${sum("lost")}` : null,
    possession: poss && { ours: poss.oursPct, theirs: poss.theirsPct }, ours: club || "Us", theirs: "Opponents",
    lines: [
      { label: "Matches", value: String(matches.length) },
      ...(scored ? [{ label: "Goals", value: `${sum("goalsFor")} - ${sum("goalsAgainst")}` }] : []),
      { label: "Opponents", value: String(records.length) },
      ...(records[0] ? [{ label: "Most played", value: `${records[0].opponent} (${records[0].played})` }] : []),
      ...(goals ? gameLines(matches, club, corrections, goals) : []),
    ],
    player: playerSection(matches, club, player, position, goals, corrections),
  };
}
