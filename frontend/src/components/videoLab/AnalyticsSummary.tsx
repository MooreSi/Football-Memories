import type { AnalyticsTag, AnalyticsType } from "./analyticsTags";
import { TEAM_COLOUR } from "./LabVideo";
import { hudlPossession, type HudlRun } from "./hudlTags";
import { possessionShare } from "./possession";

/* Per-team counts of the pitch analytics tags, under the 2D pitch: Hudl's team-stat rows (possession,
 * entries, restarts, chances) plus passing. Rows with nothing for either team are left out. */
const ROWS: [AnalyticsType, string][] = [
  ["pass", "Passes"], ["cross", "Crosses"], ["ball_won", "Balls won"], ["defensive_third_entry", "Defensive third entries"], ["midfield_third_entry", "Midfield third entries"],
  ["attacking_third_entry", "Attacking third entries"], ["penalty_area_entry", "Penalty area entries"], ["chance", "Chances"], ["on_target", "On target"],
  ["goal", "Goals"], ["throw", "Throw-ins"], ["corner", "Corners"], ["goal_kick", "Goal kicks"], ["free_kick", "Free kicks"],
  // App spec 900: kinds only the match moments model gives.
  ["shot", "Shots"], ["kick_off", "Kick-offs"], ["foul", "Fouls"], ["penalty", "Penalties"],
];

/** Spec 1270: how the app's possession % is counted (the tracking providers' method). */
const POSSESSION_NOTE = "App possession % is the share of the time either team had the ball: it stays with a team until the other team takes control, and while it is out of play nobody has it.";
const share = (held: { own: number; opponent: number }) => { const total = held.own + held.opponent; return total > 0 ? [Math.round((100 * held.own) / total), Math.round((100 * held.opponent) / total)] : null; };

/** hudl: set for a run made from a Hudl match (owner request, 3 December 2026). Hudl's own counts for the
 *  analysed minutes then sit beside the app's for each team, so the two can be compared row by row. */
export function AnalyticsSummary({ tags, hudl, wholeMatch = false }: { tags: AnalyticsTag[]; hudl?: HudlRun;
  /** Spec 1850 (Player Tags): the tags are the whole match's, and no list of them is on the page. */ wholeMatch?: boolean }) {
  // Spec 1270: the share of the time either team held the ball (the tracking providers' method).
  const shared = possessionShare(tags), app = shared ? [shared.own, shared.opponent] : null;
  const count = (type: AnalyticsType, team: "own" | "opponent") => tags.filter(t => t.type === type && t.team === team).length;
  const stoppages = tags.filter(t => t.type === "ball_out_of_play").length;
  // App spec 900: a whole-pitch run's tags come from the match moments model (matchMoments.ts).
  const model = tags.some(t => t.id.startsWith("moment-"));
  const theirs = hudl?.tags;
  if (theirs) {
    const hudlCount = (type: AnalyticsType, team: "own" | "opponent") => theirs.filter(t => t.type === type && t.team === team).length;
    const club = share(hudlPossession(theirs));
    const cell = (n: number | undefined) => n ?? "-";
    // Each row: Hudl then the app for our team, Hudl then the app for the opponent.
    const rows: [string, (number | string)[]][] = [
      ...(club || app ? [["Possession %", [cell(club?.[0]), cell(app?.[0]), cell(club?.[1]), cell(app?.[1])]] as [string, (number | string)[]]] : []),
      ...ROWS.map(([type, label]) => [label, [hudlCount(type, "own"), count(type, "own"), hudlCount(type, "opponent"), count(type, "opponent")]] as [string, number[]]).filter(([, cells]) => cells.some(n => n > 0)),
    ];
    const hudlStoppages = theirs.filter(t => t.type === "ball_out_of_play").length;
    // Codes the club tags that the pitch reader has no tag for (pressing, regrouping and the like).
    const other = new Map<string, number>();
    for (const t of theirs) if (!t.type) other.set(t.label, (other.get(t.label) ?? 0) + 1);
    return <section className="space-y-2" aria-label="Pitch analytics">
      <h3 className="text-sm font-semibold">Hudl tags and pitch analytics</h3>
      {!rows.length ? <p className="text-xs text-fg-muted">Neither Hudl nor the pitch gives a comparable tag in these minutes.</p>
        : <table className="w-full text-sm" aria-label="Hudl tags and pitch analytics by team">
          <thead className="text-left text-xs text-fg-muted">
            <tr><th rowSpan={2} className="py-1 align-bottom font-normal">Tag</th><th colSpan={2} className="font-normal" style={{ color: TEAM_COLOUR.own }}>Our team</th><th colSpan={2} className="font-normal" style={{ color: TEAM_COLOUR.opponent }}>Opponent</th></tr>
            <tr>{["own-hudl", "own-app", "opponent-hudl", "opponent-app"].map(key => <th key={key} className="pb-1 font-normal">{key.endsWith("hudl") ? "Hudl" : "App"}</th>)}</tr>
          </thead>
          <tbody>{rows.map(([label, cells]) => <tr key={label} className="border-t border-line"><th scope="row" className="py-1 text-left font-normal">{label}</th>
            {cells.map((n, i) => <td key={i} className={`tabular-nums ${i % 2 ? "" : "text-fg-muted"}`}>{n}</td>)}</tr>)}</tbody>
        </table>}
      <p className="text-xs text-fg-muted">{hudlStoppages || stoppages ? `Ball out of play: Hudl ${hudlStoppages}, app ${stoppages}. ` : ""}Hudl's columns are the club's own tags for these minutes, as Hudl recorded them. The App columns are {model ? "the match moments model's unconfirmed suggestions" : "estimated from tracked positions on this pitch"}, so they follow the pitch outline, the ball and the team labels: correct those and the App columns move. Both are listed in the moments.</p>
      {app && <p className="text-xs text-fg-muted">{POSSESSION_NOTE}</p>}
      {other.size > 0 && <p className="text-xs text-fg-muted">Hudl also tagged, with nothing to compare in the app: {[...other].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([label, n]) => `${label} ${n}`).join(", ")}.</p>}
    </section>;
  }
  const rows: [string, number, number][] = [
    ...(app ? [["Possession %", app[0], app[1]] as [string, number, number]] : []),
    ...ROWS.map(([type, label]) => [label, count(type, "own"), count(type, "opponent")] as [string, number, number]).filter(([, a, b]) => a + b > 0),
  ];
  return <section className="space-y-2" aria-label="Pitch analytics">
    <h3 className="text-sm font-semibold">Pitch analytics</h3>
    {!rows.length ? <p className="text-xs text-fg-muted">No pitch analytics tags yet: they need the ball and players placed on the pitch.</p> : <>
      <table className="w-full text-sm" aria-label="Pitch analytics by team">
        <thead className="text-left text-xs text-fg-muted"><tr><th className="py-1 font-normal">Tag</th>
          <th className="font-normal" style={{ color: TEAM_COLOUR.own }}>Our team</th><th className="font-normal" style={{ color: TEAM_COLOUR.opponent }}>Opponent</th></tr></thead>
        <tbody>{rows.map(([label, own, opp]) => <tr key={label} className="border-t border-line"><th scope="row" className="py-1 text-left font-normal">{label}</th><td className="tabular-nums">{own}</td><td className="tabular-nums">{opp}</td></tr>)}</tbody>
      </table>
      <p className="text-xs text-fg-muted">{stoppages ? `Ball out of play ${stoppages} times. ` : ""}{wholeMatch
        ? "Counted by the app over the whole match, the same as the match page. These are not Hudl or Veo tags." : model
        ? "From the match moments model, trained on Veo's own match events: unconfirmed suggestions beside Veo's tags, not Veo's tags. They are listed under Pitch analytics in the moments."
        : "Estimated from tracked positions on this pitch, in addition to the match's tags: these are not Hudl or Veo tags. They are listed under Pitch analytics in the moments."}</p>
      {app && <p className="text-xs text-fg-muted">{POSSESSION_NOTE}</p>}
    </>}
    {hudl?.note && <p className="text-xs text-fg-muted">{hudl.note}</p>}
  </section>;
}
