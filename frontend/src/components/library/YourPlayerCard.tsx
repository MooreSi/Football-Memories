import { useQuery } from "@tanstack/react-query";
import { Star } from "lucide-react";
import { Link } from "react-router-dom";
import { PlayerAvatar } from "../player/PlayerAvatar";
import { useNewMoments } from "../player/analysedSeen";
import { useNamedNumbers } from "../player/useNamedNumbers";
import { momentsIn } from "../../lib/namedPlayer";
import { api } from "../../api/client";
import { useHudlLibrary } from "../../api/hudl";
import { hudlPlayerMatches } from "../../lib/hudlPlayer";
import { watchedHudlMoments } from "../../lib/hudlWatched";

/** Reference 01's "MVP of the day" slot, holding the owner's primary player (brief section 20). Spec 1910: it counts the
 *  matches the app analysed too, and follows them while the page is open. */
export function YourPlayerCard() {
  const prefs = useQuery({ queryKey: ["preferences"], queryFn: api.preferences });
  const id = prefs.data?.primary_player_id ?? null;
  const player = useQuery({ queryKey: ["player", id], queryFn: () => api.player(id!), enabled: id != null });
  const remote = useHudlLibrary();
  const own = useNamedNumbers(player.data?.display_name ?? "", true);
  const added = useNewMoments(player.data?.id, own.rows);

  if (prefs.isPending) return null;
  if (id == null) {
    return (
      <Link to="/player/choose" className="tile flex items-center gap-3 p-4 hover:ring-1 hover:ring-accent/40">
        <span className="grid size-12 place-items-center rounded-full border border-dashed border-accent/50 text-accent"><Star size={18} /></span>
        <span>
          <span className="block text-sm font-semibold">Choose your player</span>
          <span className="block text-xs text-fg-muted">Follow one player's moments across every match</span>
        </span>
      </Link>
    );
  }
  const p = player.data;
  if (!p) return null;
  const hudl = hudlPlayerMatches(remote.data, p.display_name, p.club_name);
  const hudlMoments = hudl.reduce((n, m) => n + m.moments.length, 0);
  const watched = watchedHudlMoments();
  const analysed = own.rows.reduce((n, r) => n + momentsIn(r.line), 0);
  const moments = p.totals.moments + hudlMoments + analysed, matches = p.totals.matches + hudl.length + own.rows.length;
  // Nothing yet, and more to come: a zero here would be wrong.
  const counting = moments === 0 && (own.asking || own.working > 0);
  const unwatched = p.totals.unwatched + hudl.reduce((n, m) => n + m.moments.filter((x) => !watched.has(x.id)).length, 0) + (added ?? 0);
  return (
    <Link
      to={`/player/${p.id}`}
      aria-label={`Your player ${p.display_name}`}
      className="relative block overflow-hidden rounded-[1.25rem] border border-white/10 bg-gradient-to-br from-[#1e3a8a]/60 via-ink-800 to-violet/30 p-4 hover:ring-1 hover:ring-accent/40"
    >
      {/* The new-moments count sits on the label row, so the name has the full width beside
          the photo and wraps between words instead of being cut off (owner request 2026-11-11). */}
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-fg-muted">Your player</p>
        {!counting && added !== undefined && <p className="rounded-full bg-ink-950/60 px-2.5 py-0.5 text-xs text-fg-muted"><span className="font-semibold text-accent tabular-nums">{unwatched}</span> new</p>}
      </div>
      <div className="mt-2 flex items-center gap-3">
        <PlayerAvatar name={p.display_name} photoUrl={p.photo_url} />
        <div className="min-w-0 flex-1">
          <p className="text-base leading-tight font-semibold break-words">{p.display_name}</p>
          <p className="mt-0.5 text-xs text-fg-muted">{[p.position, p.teams[0]?.team_name].filter(Boolean).join(" · ") || "Player hub"}</p>
        </div>
        {/* Owner request 2026-11-14: the club crest to the right of the name. */}
        {p.club_name && <img src={`/api/team-logo?name=${encodeURIComponent(p.club_name)}`} alt={`${p.club_name} crest`}
          className="size-11 shrink-0 object-contain drop-shadow-[0_3px_6px_#0008]" onError={(e) => { e.currentTarget.style.display = "none"; }} />}
      </div>
      <p className="mt-3 text-xs text-fg-subtle">{counting ? "Counting moments…" : `${moments} ${moments === 1 ? "moment" : "moments"} in ${matches} ${matches === 1 ? "match" : "matches"}`}</p>
    </Link>
  );
}
