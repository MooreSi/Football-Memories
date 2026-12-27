import type { TeamNames } from "../../lib/reelTeams";
import { TeamBadge } from "../TeamBadge";

/** Spec 1850 (owner request 27 December 2026): both teams' names as the reel writes them, for a match whose title
 *  shortens them. One match has a home and an away team; several list each team once. */
export function ReelTeamNames({ matches, names, onName, badge }: { matches: { home?: string; away?: string }[]; names: TeamNames; onName: (team: string, name: string) => void; badge: (team: string) => string }) {
  const one = matches.length === 1 ? matches[0] : null;
  const teams: [string | undefined, string][] = one ? [[one.home, "Home team"], [one.away, "Away team"]] : [...new Set(matches.flatMap(m => [m.home, m.away]))].map(t => [t, `Name for ${t}`]);
  const named = teams.flatMap(([team, label]) => team ? [[team, label] as const] : []);
  if (!named.length) return null;
  return (
    <fieldset aria-label="Teams" className="tile space-y-3 p-4">
      <p className="text-sm font-semibold">Teams</p>
      <p className="text-xs text-fg-muted">Read from the match name. Type a fuller name if one is shortened: every card uses it, and its crest.</p>
      <div className={one ? "space-y-3" : "max-h-72 space-y-3 overflow-y-auto"}>
        {named.map(([team, label]) => <label key={label} className="flex items-center gap-3 text-xs text-fg-muted">
          <TeamBadge name={badge(team)} size="sm" />
          <span className="min-w-0 flex-1">{label}
            <input className="field mt-1 w-full" aria-label={label} value={names[team] ?? team} maxLength={60} onChange={e => onName(team, e.target.value)}
              onBlur={e => { if (!e.target.value.trim()) onName(team, team); }} /></span>
        </label>)}
      </div>
    </fieldset>
  );
}
