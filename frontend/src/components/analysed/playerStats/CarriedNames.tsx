import { titleAndDate } from "../../../lib/hudlFixture";
import { useSaveMatchNames, type Elsewhere, type MatchNames, type Named } from "../../../lib/matchPlayerNames";
import { Button } from "../../ui/Button";

/* Spec 1780: a name follows the shirt to the team's other matches, and a wrong one is put right from either name panel. */

/** Under a name nobody typed in this match: the match it comes from. */
export function CarriedFrom({ saved, player }: { saved: MatchNames; /** What the name is kept under. */ player: string }) {
  const from = saved.carried[player];
  return from === undefined ? null : <span className="mt-1 block text-[11px] text-warn">Carried over from {from ? titleAndDate(from) : "another match"}{saved.alike.includes(player) && ". Same shirt, and looks the same"}</span>;
}

/** How names carry, for the foot of both panels. */
export const carryNote = (saved: MatchNames) => saved.shared
  ? "A shirt\u2019s name also shows on this team\u2019s other matches of the season until somebody names that shirt there. The app first compares the two players\u2019 hair and overall look, and asks when they differ. It can be wrong, so check a carried name and type over it if it is."
  : "";

/** Spec 1830: a name held back because this player looks different from the one who had it; taken or turned down at a click. */
export function Doubted({ match, saved, player }: { match: Named; saved: MatchNames; player: string }) {
  const save = useSaveMatchNames(match), doubt = saved.doubted[player];
  if (!doubt) return null;
  const answer = (name: string) => save.mutate([{ player, name }]);
  return <div role="group" aria-label={`Is shirt ${player} ${doubt.name}?`} className="rounded-xl border border-warn/40 bg-warn/5 p-3 text-xs">
    <p>Shirt {player} was {doubt.name} in {doubt.from ? titleAndDate(doubt.from) : "another match"}, but this player looks different.</p>
    {save.isError && <p role="alert" className="mt-2 text-danger">{save.error.message}</p>}
    <div className="mt-2 flex flex-wrap gap-2">
      <Button type="button" className="px-2 py-1 text-xs" disabled={save.isPending} onClick={() => answer(doubt.name)}>It is {doubt.name}</Button>
      <Button type="button" variant="ghost" className="px-2 py-1 text-xs" disabled={save.isPending} onClick={() => answer("")}>Somebody else</Button>
    </div>
  </div>;
}

/** After a name was corrected: the matches where the shirt still has the old one, and the same change for them at a click. */
export function OtherMatches({ match, still, onAnswered }: { match: Named; still: Elsewhere; onAnswered: () => void }) {
  const save = useSaveMatchNames(match), { player, was, now, matches } = still;
  return <div role="group" aria-label={`Shirt ${player} in other matches`} className="rounded-xl border border-accent/40 bg-accent/5 p-3 text-sm">
    <p>Shirt {player} is still named {was} in {matches.map(titleAndDate).join("; ")}. {now ? "Change it there too, or was the shirt somebody else\u2019s then?" : "Take it off there too?"}</p>
    {save.isError && <p role="alert" className="mt-2 text-danger">{save.error.message}</p>}
    <div className="mt-2 flex flex-wrap gap-2">
      <Button type="button" variant="primary" disabled={save.isPending} onClick={() => save.mutate([{ player, name: now, was }], { onSuccess: onAnswered })}>
        {save.isPending ? "Changing\u2026" : `${now ? "Change" : "Take"} it ${now ? "" : "off "}there too`}</Button>
      <Button type="button" variant="ghost" disabled={save.isPending} onClick={onAnswered}>Only this match</Button>
    </div>
  </div>;
}
