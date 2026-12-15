import { useQuery } from "@tanstack/react-query";
import { Clapperboard } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client";
import { useHudlLibrary } from "../../api/hudl";
import { sameCode } from "../../lib/codes";
import { useGoalEntries } from "../../lib/goals";
import { playerChoices } from "../../lib/hudlPlayer";
import { ALL_TAGGED, GAME_CHOICES, playerReel, playerReelMoments, playerReelRows } from "../../lib/playerReel";
import { useHomeClub } from "../../lib/useHomeClub";
import { Button } from "../ui/Button";

/** Spec 1310 (owner request 2026-12-15): pick a player, a kind of moment and a number of
 *  games, then open the Reel Studio with those moments. */
export function PlayerReelPicker() {
  const navigate = useNavigate();
  const library = useHudlLibrary();
  const entries = useGoalEntries();
  const club = useHomeClub();
  const prefs = useQuery({ queryKey: ["preferences"], queryFn: api.preferences });
  const primary = prefs.data?.primary_player_id;
  const profile = useQuery({ queryKey: ["player", primary], enabled: !!primary, queryFn: () => api.player(primary!) });
  const names = useMemo(() => playerChoices(library.data, [profile.data?.display_name ?? ""]), [library.data, profile.data]);
  const [picked, setPlayer] = useState("");
  const [kindChoice, setKind] = useState("goals");
  const [games, setGames] = useState<number>(5);
  const wanted = picked || profile.data?.display_name || names[0] || "";
  const name = names.find((n) => sameCode(n, wanted)) ?? wanted;
  const rows = useMemo(() => playerReelRows(library.data, name, club, entries.data ?? {}), [library.data, name, club, entries.data]);
  const kinds = playerReelMoments(rows, name, games);
  const kind = kinds.some((k) => k.key === kindChoice) ? kindChoice : kinds[0]?.key ?? kindChoice;
  const reel = playerReel(rows, name, kind, games);
  const label = kind === ALL_TAGGED ? "tagged moments" : kinds.find((k) => k.key === kind)?.label.toLowerCase() ?? "moments";

  if (library.isPending) return <section aria-label="Player reel" className="panel p-5 text-sm text-fg-muted">Loading the Hudl library…</section>;
  return (
    <section aria-label="Player reel" className="panel space-y-4 p-5">
      <div>
        <h2 className="text-lg font-semibold">Player reel</h2>
        <p className="text-xs text-fg-muted">One player's moments of one kind from their last games, ready for the Reel Studio's cards and transitions.</p>
      </div>
      {names.length === 0 ? <p className="text-sm text-fg-muted">No player is named in the Hudl library yet. Veo matches do not name players; sync Hudl tags first.</p> : <>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-xs text-fg-muted">Player
            <select className="field mt-1 w-full" aria-label="Player" value={name} onChange={(e) => setPlayer(e.target.value)}>
              {names.map((n) => <option key={n}>{n}</option>)}
            </select></label>
          <label className="text-xs text-fg-muted">Moment
            <select className="field mt-1 w-full" aria-label="Moment" value={kind} disabled={!kinds.length} onChange={(e) => setKind(e.target.value)}>
              {kinds.length ? kinds.map((k) => <option key={k.key} value={k.key}>{k.label} ({k.count})</option>) : <option value={kind}>No moments in these games</option>}
            </select></label>
          <label className="text-xs text-fg-muted">Games
            <select className="field mt-1 w-full" aria-label="Games" value={games} onChange={(e) => setGames(Number(e.target.value))}>
              {GAME_CHOICES.map((n) => <option key={n} value={n}>{n === 0 ? `Every game (${rows.length})` : n === 1 ? "Last game" : `Last ${n} games`}</option>)}
            </select></label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p role="status" className="text-sm">
            {reel.moments
              ? <>{reel.moments} {reel.moments === 1 ? label.replace(/s$/, "") : label} from {reel.games === 1 ? "the last game" : `${reel.items.length} of the last ${reel.games} games`} {name} played</>
              : rows.length ? <>No {label} for {name} in the last {reel.games === 1 ? "game" : `${reel.games} games`}.</> : <>{name} is not tagged in any Hudl match yet.</>}
            {reel.unclipped > 0 && <span className="block text-xs text-fg-muted">{reel.unclipped} added by hand {reel.unclipped === 1 ? "has" : "have"} no clip and {reel.unclipped === 1 ? "is" : "are"} left out.</span>}
          </p>
          <Button variant="primary" disabled={!reel.moments} onClick={() => navigate("/clips/reel/new", { state: { items: reel.items, name: reel.name } })}>
            <Clapperboard size={15} aria-hidden /> Open in Reel Studio
          </Button>
        </div>
      </>}
    </section>
  );
}
