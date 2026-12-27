import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Star, UserRound } from "lucide-react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { AddPlayerForm } from "../components/player/AddPlayerForm";
import { PlayerAvatar } from "../components/player/PlayerAvatar";
import { api } from "../api/client";
import { EmptyState } from "../components/ui/EmptyState";
import { PageHeader } from "../components/ui/PageHeader";
import { Spinner } from "../components/ui/Spinner";

import { TaggedPlayerPicker } from "../components/player/TaggedPlayerPicker";
import { useVeoOnly } from "../lib/useVeoOnly";
import { storageGet, storageRemove } from "../lib/safeStorage";

/** /player: opens the primary player's hub, or lets the owner choose one. */
export function PlayerPage({ choose = false }: { choose?: boolean }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const prefs = useQuery({ queryKey: ["preferences"], queryFn: api.preferences });
  const players = useQuery({ queryKey: ["players"], queryFn: api.players });
  const pick = useMutation({
    mutationFn: (id: number) => { storageRemove("fm.hudl.player"); return api.setPrimaryPlayer(id); },
    onSuccess: (r) => {
      void qc.invalidateQueries();
      navigate(`/player/${r.primary_player_id}`);
    },
  });

  const rule = useVeoOnly();

  if (prefs.isPending || players.isPending || rule.pending) return <Spinner />;
  const primary = prefs.data?.primary_player_id;
  const remotePlayer = storageGet("fm.hudl.player");
  if (remotePlayer && !choose) return <Navigate to={`/player/hudl/${encodeURIComponent(remotePlayer)}`} replace />;
  if (primary && !choose) return <Navigate to={`/player/${primary}`} replace />;
  // Spec 1670: with no Hudl in the library no tag names a player, so the details are typed in. Spec 1730: that
  // includes a library where Hudl is shown but nobody signed in to it and Veo is signed in.
  const byHand = rule.noHudl;
  const none = !players.data || players.data.length === 0;

  return (
    <>
      <PageHeader eyebrow="My player" title={byHand && none ? "Add your player" : "Choose your player"} />
      <p className="mb-6 max-w-2xl text-sm text-fg-muted">
        {byHand
          ? none ? "Add the player whose football journey you want to follow. The app remembers them and builds their player card and hub. You can change it at any time."
            : "Pick the player whose football journey you want to follow, or add another below. You can change it at any time."
          : "Pick the player whose football journey you want to follow. The app remembers your choice, shows their moments first and builds their memories timeline. You can change it at any time."}
      </p>
      {!byHand && <TaggedPlayerPicker />}
      {none ? byHand ? null : (
        <EmptyState icon={UserRound} title="No players yet">
          Players appear when you import a match with a tags file that names them.{" "}
          <Link to="/import" className="text-accent hover:underline">Import a match</Link>
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {players.data.map((p) => (
            <li key={p.id} className="tile flex items-center gap-4 p-4">
              <PlayerAvatar name={p.display_name} photoUrl={p.photo_url} />
              <div className="min-w-0 flex-1">
                <Link to={`/player/${p.id}`} className="block truncate font-semibold hover:text-accent">{p.display_name}</Link>
                <p className="text-xs text-fg-muted">{p.moments} moments · {p.matches} matches</p>
              </div>
              {primary === p.id ? (
                <span className="inline-flex items-center gap-1 text-xs text-pin"><Star size={14} className="fill-pin" aria-hidden /> Yours</span>
              ) : (
                <button type="button" onClick={() => pick.mutate(p.id)} disabled={pick.isPending}
                  className="rounded-full border border-accent/50 px-3 py-1.5 text-xs text-accent hover:bg-accent/10">
                  Choose
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {byHand && <AddPlayerForm another={!none} />}
    </>
  );
}
