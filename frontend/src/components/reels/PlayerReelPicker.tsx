import { useQuery } from "@tanstack/react-query";
import { Clapperboard } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { trialLink } from "../../api/analysedMatches";
import { api } from "../../api/client";
import { useHudlLibrary } from "../../api/hudl";
import { sameCode } from "../../lib/codes";
import { useGoalEntries } from "../../lib/goals";
import { titleAndDate } from "../../lib/hudlFixture";
import { playerChoices } from "../../lib/hudlPlayer";
import { sameName } from "../../lib/namedPlayer";
import { ALL_TAGGED, GAME_CHOICES, playerReel, type PlayerReel, type PlayerReelMoment, playerReelMoments, playerReelRows } from "../../lib/playerReel";
import { useHomeClub } from "../../lib/useHomeClub";
import { HIGHLIGHTS, veoPlayerReel, veoReelMoments } from "../../lib/veoPlayerReel";
import { Button } from "../ui/Button";
import { useNamedPlayers, useVeoPlayerGames } from "./useVeoPlayerGames";

type Footage = "hudl" | "veo";

/** Spec 1310 (owner request 2026-12-15): pick a player, a kind of moment and a number of
 *  games, then open the Reel Studio with those moments. Spec 1850 (owner request 2026-12-27): from
 *  Veo matches too, by the names given to the numbered players in the matches the app analysed. */
export function PlayerReelPicker() {
  const library = useHudlLibrary();
  const prefs = useQuery({ queryKey: ["preferences"], queryFn: api.preferences });
  const primary = prefs.data?.primary_player_id;
  const profile = useQuery({ queryKey: ["player", primary], enabled: !!primary, queryFn: () => api.player(primary!) });
  const veo = useNamedPlayers();
  const mine = profile.data?.display_name ?? "";
  const names = useMemo(() => playerChoices(library.data, [mine]), [library.data, mine]);
  const tagged = useMemo(() => playerChoices(library.data), [library.data]);
  const [picked, setPicked] = useState<Footage | null>(null);
  const [player, setPlayer] = useState("");
  // Whichever has the player: Hudl when it tags them, otherwise the Veo matches the app analysed.
  const wanted = player || mine, inHudl = wanted ? tagged.some((n) => sameCode(n, wanted)) : tagged.length > 0;
  const footage: Footage = !veo.matches.length ? "hudl" : picked ?? (inHudl || (tagged.length > 0 && !veo.names.length) ? "hudl" : "veo");

  if (library.isLoading || (!tagged.length && veo.loading)) return <section aria-label="Player reel" className="panel p-5 text-sm text-fg-muted">Loading your matches…</section>;
  return (
    <section aria-label="Player reel" className="panel space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Player reel</h2>
          <p className="text-xs text-fg-muted">One player's moments of one kind from their last games, ready for the Reel Studio's cards and transitions.</p>
        </div>
        {veo.matches.length > 0 && tagged.length > 0 && <div role="group" aria-label="Player reel from" className="inline-flex rounded-full border border-white/10 p-1">
          {(["hudl", "veo"] as const).map((f) => <button key={f} type="button" aria-pressed={footage === f} onClick={() => { setPicked(f); setPlayer(""); }}
            className={`rounded-full px-4 py-1 text-sm ${footage === f ? "bg-accent/20 font-semibold text-fg ring-1 ring-accent/50" : "text-fg-muted hover:text-fg"}`}>{f === "hudl" ? "Hudl" : "Veo"}</button>)}
        </div>}
      </div>
      {footage === "veo" ? <VeoReel names={mine && !veo.names.some((n) => sameName(n, mine)) ? [...veo.names, mine] : veo.names} wanted={wanted} onPlayer={setPlayer} example={veo.matches[0].id} />
        : names.length === 0 ? <p className="text-sm text-fg-muted">No player is named in the Hudl library yet: sync Hudl tags first. Veo names nobody itself; a player named in a Veo match the app has analysed appears here.</p>
        : <HudlReel names={names} wanted={wanted} onPlayer={setPlayer} />}
    </section>
  );
}

/** How many of the last games, or one game by its id. */
type Games = number | string;
type Played = { id: string; title: string };
/** Spec 2100: one game picked by name is that game alone. A player who did not play in it has their last games. */
function oneGame<T extends { match: Played }>(all: T[], chosen: Games): { rows: T[]; games: number; one?: string; only?: string } {
  if (typeof chosen === "number") return { rows: all, games: chosen };
  const one = all.find((r) => r.match.id === chosen);
  return one ? { rows: [one], games: 0, one: one.match.id, only: titleAndDate(one.match.title) } : { rows: all, games: 5 };
}

type Choice = { names: string[]; wanted: string; onPlayer: (name: string) => void };

function HudlReel({ names, wanted, onPlayer }: Choice) {
  const library = useHudlLibrary();
  const entries = useGoalEntries();
  const club = useHomeClub();
  const [kindChoice, setKind] = useState("goals");
  const [chosen, setGames] = useState<Games>(5);
  const name = names.find((n) => sameCode(n, wanted)) ?? names[0];
  const every = useMemo(() => playerReelRows(library.data, name, club, entries.data ?? {}), [library.data, name, club, entries.data]);
  const { rows, games, one, only } = oneGame(every, chosen);
  const kinds = playerReelMoments(rows, name, games);
  const kind = kinds.some((k) => k.key === kindChoice) ? kindChoice : kinds[0]?.key ?? kindChoice;
  const reel = playerReel(rows, name, kind, games, only);
  return <Fields names={names} name={name} onPlayer={onPlayer} kinds={kinds} kind={kind} onKind={setKind} games={games} onGames={setGames} played={every.map((r) => r.match)} one={one} only={only} reel={reel}
    label={kind === ALL_TAGGED ? "tagged moments" : kinds.find((k) => k.key === kind)?.label.toLowerCase() ?? "moments"}
    nobody={<>{name} is not tagged in any Hudl match yet.</>} unclipped={(n) => `${n} added by hand ${n === 1 ? "has" : "have"} no clip and ${n === 1 ? "is" : "are"} left out.`} />;
}

function VeoReel({ names, wanted, onPlayer, example }: Choice & { example: string }) {
  const [kindChoice, setKind] = useState("goals");
  const [chosen, setGames] = useState<Games>(5);
  const name = names.find((n) => sameName(n, wanted)) ?? names[0] ?? "";
  const found = useVeoPlayerGames(name);
  const { rows, games, one, only } = oneGame(found.games, chosen);
  const kinds = veoReelMoments(rows, games);
  const kind = kinds.some((k) => k.key === kindChoice) ? kindChoice : kinds[0]?.key ?? kindChoice;
  const reel = veoPlayerReel(rows, name, kind, games, only);
  const how = <>Give a player their name in a match's <Link to={trialLink(example)} className="text-accent underline">Player Stats</Link>, and what the app saw them do can be made into a reel.</>;
  if (!name) return <p className="text-sm text-fg-muted">Nobody is named in your Veo matches yet. {how}</p>;
  return <Fields names={names} name={name} onPlayer={onPlayer} kinds={kinds} kind={kind} onKind={setKind} games={games} onGames={setGames} played={found.games.map((g) => g.match)} one={one} only={only} reel={reel} source="veo"
    label={kind === HIGHLIGHTS ? "highlights" : kinds.find((k) => k.key === kind)?.label.toLowerCase() ?? "moments"} working={found.working}
    nobody={found.failed ? <>{name}'s matches could not be read. Reload the page to try again.</> : <>{name} is not named in a Veo match the app has analysed yet. {how}</>}
    unclipped={(n) => `${n} more than a reel takes from one match ${n === 1 ? "is" : "are"} left out.`} />;
}

function Fields({ names, name, onPlayer, kinds, kind, onKind, games, onGames, played, one, only, reel, label, nobody, unclipped, source, working = 0 }: {
  names: string[]; name: string; onPlayer: (n: string) => void; kinds: PlayerReelMoment[]; kind: string; onKind: (k: string) => void; games: number; onGames: (n: Games) => void;
  played: Played[]; /** The one game picked by name: its id, and what it is called. */ one?: string; only?: string; reel: PlayerReel; label: string; nobody: ReactNode; unclipped: (n: number) => string; source?: "veo"; working?: number }) {
  const navigate = useNavigate();
  return <>
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="text-xs text-fg-muted">Player
        <select className="field mt-1 w-full" aria-label="Player" value={name} onChange={(e) => onPlayer(e.target.value)}>
          {names.map((n) => <option key={n}>{n}</option>)}
        </select></label>
      <label className="text-xs text-fg-muted">Moment
        <select className="field mt-1 w-full" aria-label="Moment" value={kind} disabled={!kinds.length} onChange={(e) => onKind(e.target.value)}>
          {kinds.length ? kinds.map((k) => <option key={k.key} value={k.key}>{k.label} ({k.count})</option>) : <option value={kind}>{working ? "Working them out…" : "No moments in these games"}</option>}
        </select></label>
      <label className="text-xs text-fg-muted">Games
        <select className="field mt-1 w-full" aria-label="Games" value={one ?? games}
          onChange={(e) => onGames(played.some((m) => m.id === e.target.value) ? e.target.value : Number(e.target.value))}>
          {GAME_CHOICES.map((n) => <option key={n} value={n}>{n === 0 ? `Every game (${played.length})` : n === 1 ? "Last game" : `Last ${n} games`}</option>)}
          {played.length > 0 && <optgroup label="One game">{played.map((m) => <option key={m.id} value={m.id}>{titleAndDate(m.title)}</option>)}</optgroup>}
        </select></label>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p role="status" className="min-w-0 flex-1 basis-60 text-sm">
        {working > 0 ? <>Working out what {name} did: {working} {working === 1 ? "match" : "matches"} to go…</>
          : reel.moments
          ? <>{reel.moments} {reel.moments === 1 ? label.replace(/s$/, "") : label} from {only ?? (reel.games === 1 ? "the last game" : `${reel.items.length} of the last ${reel.games} games`)}{only ? "" : ` ${name} played`}</>
          : played.length ? <>No {label} for {name} in {only ?? (reel.games === 1 ? "the last game" : `the last ${reel.games} games`)}.</> : nobody}
        {!working && reel.unclipped > 0 && <span className="block text-xs text-fg-muted">{unclipped(reel.unclipped)}</span>}
        {source && !working && reel.moments > 0 && <span className="block text-xs text-fg-muted">From the app's own analytics, counted only where it is sure who it was.</span>}
      </p>
      <Button variant="primary" disabled={!reel.moments || working > 0} onClick={() => navigate("/clips/reel/new", { state: { items: reel.items, name: reel.name, ...(source ? { source } : {}) } })}>
        <Clapperboard size={15} aria-hidden /> Open in Reel Studio
      </Button>
    </div>
  </>;
}
