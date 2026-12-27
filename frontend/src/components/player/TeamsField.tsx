import { Plus, X } from "lucide-react";
import { useId } from "react";
import { MOST_CLUBS } from "../../lib/playerClubs";

/** Spec 1840: the player's teams, one box each. The first is "Plays for". `choices`: clubs to offer. */
export function TeamsField({ value, onChange, choices = [], placeholder, note }: { value: string[]; onChange: (teams: string[]) => void; choices?: string[]; placeholder: string; note: string }) {
  const listId = useId(), teams = value.length ? value : [""];
  const set = (i: number, name: string) => onChange(teams.map((t, j) => (j === i ? name : t)));
  return (
    <div className="space-y-2 text-sm sm:col-span-3">
      {teams.map((team, i) => {
        const label = i === 0 ? "Plays for" : `Team ${i + 1}`;
        return (
          <div key={i} className="space-y-1">
            <span aria-hidden className="block text-fg-muted">{label}</span>
            <div className="flex items-center gap-2">
              <input className="field min-w-0 flex-1" aria-label={label} maxLength={200} list={choices.length ? listId : undefined} placeholder={placeholder} value={team} onChange={(e) => set(i, e.target.value)} />
              {teams.length > 1 && (
                <button type="button" aria-label={`Remove ${team.trim() || label}`} onClick={() => onChange(teams.filter((_, j) => j !== i))}
                  className="grid size-9 shrink-0 place-items-center rounded-lg border border-white/10 text-fg-muted hover:border-white/30 hover:text-fg"><X size={15} aria-hidden /></button>
              )}
            </div>
          </div>
        );
      })}
      {choices.length > 0 && <datalist id={listId}>{choices.map((c) => <option key={c} value={c} />)}</datalist>}
      {teams.length < MOST_CLUBS && (
        <button type="button" onClick={() => onChange([...teams, ""])} className="inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-accent hover:underline"><Plus size={15} aria-hidden /> Add another team</button>
      )}
      <span className="block text-xs text-fg-subtle">{note}</span>
    </div>
  );
}
