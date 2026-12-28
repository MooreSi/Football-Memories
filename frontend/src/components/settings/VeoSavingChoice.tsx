import { useVeoLibrary, veoExpired } from "../../api/veo";
import { useSaveVeoSaving, useVeoSavingChoice } from "../../lib/viewerState";
import { useVeoSavingTeam } from "../veo/useVeoSaving";

/** Spec 1930: which teams' matches are saved by themselves before Veo deletes them. None until chosen. */
export function VeoSavingChoice() {
  const matches = useVeoLibrary().data, choice = useVeoSavingChoice(), save = useSaveVeoSaving(), teamOf = useVeoSavingTeam();
  const count = new Map<string, number>();
  for (const m of matches ?? []) { const team = veoExpired(m) ? null : teamOf(m); if (team) count.set(team, (count.get(team) ?? 0) + 1); }
  const picked = choice.data?.clubs ?? [], teams = [...new Set([...count.keys(), ...picked])].sort((a, b) => (count.get(b) ?? 0) - (count.get(a) ?? 0) || a.localeCompare(b));
  if (!choice.data || !teams.length) return null;
  const toggle = (team: string) => save.mutate(picked.includes(team) ? picked.filter(t => t !== team) : [...picked, team]);
  return <fieldset className="space-y-3 border-t border-line pt-4">
    <legend className="contents text-sm font-semibold">Save matches before Veo deletes them</legend>
    <p className="text-xs text-fg-subtle">Veo deletes a match&rsquo;s video 12 months after it was played. Choose a team and its matches are downloaded in full when 60 days or less are left: up to three a day, while the app is open. Each one takes several gigabytes of your storage.</p>
    <div className="flex flex-wrap gap-2">{teams.map(team => <label key={team} className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm ${picked.includes(team) ? "border-accent bg-accent/10" : "border-line text-fg-muted hover:text-fg"}`}>
      <input type="checkbox" checked={picked.includes(team)} disabled={save.isPending} onChange={() => toggle(team)} className="size-4 accent-[var(--color-accent)]" />{team}<span className="text-xs text-fg-subtle tabular-nums">{count.get(team) ?? 0}</span>
    </label>)}</div>
    {save.isError && <p role="alert" className="text-sm text-danger">That choice was not saved. Try again.</p>}
  </fieldset>;
}
