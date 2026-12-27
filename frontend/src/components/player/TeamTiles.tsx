import { Goal, ListOrdered, type LucideIcon, Shield, Trophy } from "lucide-react";
import type { VeoTeam } from "../../lib/veoPlayer";
import { StatTile } from "../library/StatTile";
import { TeamBadge } from "../TeamBadge";

type Box = { label: string; icon: LucideIcon; unit: string; value: (t: VeoTeam) => string; hint?: (t: VeoTeam) => string | undefined };
const BOXES: Box[] = [
  { label: "Team matches", icon: Trophy, unit: "on Veo", value: (t) => String(t.played) },
  { label: "Record", icon: ListOrdered, unit: "won, drawn, lost", value: (t) => `${t.won}-${t.drawn}-${t.lost}`, hint: (t) => (t.scored < t.played ? `${t.scored} of ${t.played} have a score` : undefined) },
  { label: "Goals for", icon: Goal, unit: "team goals", value: (t) => String(t.goalsFor) },
  { label: "Goals against", icon: Shield, unit: "conceded", value: (t) => String(t.goalsAgainst) },
];

/** The four team boxes of a Veo hub. Spec 1840: with more than one team each box is divided between them,
 *  and the boxes keep the size they have for one. */
export function TeamTiles({ teams }: { teams: VeoTeam[] }) {
  return (
    <div className="profile-stats" aria-label="Team totals from Veo">
      {BOXES.map((b) => (teams.length === 1
        ? <StatTile key={b.label} compact label={b.label} icon={b.icon} value={b.value(teams[0])} unit={b.unit} hint={b.hint?.(teams[0])} />
        : <SplitTile key={b.label} box={b} teams={teams} />))}
    </div>
  );
}

function SplitTile({ box, teams }: { box: Box; teams: VeoTeam[] }) {
  const Icon = box.icon, many = teams.length > 2;
  return (
    <div role="group" aria-label={box.label} className="@container tile flex min-h-0 min-w-0 flex-col overflow-hidden px-3 py-3">
      <div className="flex items-start justify-between gap-2 px-1">
        <span className="truncate text-sm text-fg-muted">{box.label}</span>
        <Icon size={17} className="shrink-0 text-fg-subtle @max-[7.5rem]:hidden" aria-hidden />
      </div>
      <div className="grid min-w-0 grid-cols-2 items-center gap-y-3 pt-2">
        {teams.map((t, i) => (
          <div key={t.club} role="group" aria-label={t.club ?? "Team"} title={`${t.club}: ${b(box, t)}`} className={`flex min-w-0 flex-col items-center gap-1.5 px-1 ${i % 2 ? "border-l border-line" : ""}`}>
            <TeamBadge name={t.club ?? "Team"} size="sm" />
            <p data-team-value className={`whitespace-nowrap font-semibold tracking-tight tabular-nums ${many ? "text-[clamp(15px,8cqi,26px)]" : "text-[clamp(16px,12cqi,52px)]"} leading-none`}>{box.value(t)}</p>
            {!many && <p className="hidden max-w-full truncate text-xs text-fg-muted @min-[15rem]:block">{box.unit}</p>}
            {!many && box.hint?.(t) && <p className="hidden max-w-full truncate text-[11px] text-fg-subtle @min-[17rem]:block">{box.hint(t)}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
const b = (box: Box, t: VeoTeam) => `${box.value(t)} ${box.unit}${box.hint?.(t) ? `, ${box.hint(t)}` : ""}`;
