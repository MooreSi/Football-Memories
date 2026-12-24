import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Play } from "lucide-react";
import { trialLink, useTrialMatches, type TrialMatch } from "../../api/analysedMatches";
import { formatClock } from "../../lib/format";
import { ENOUGH, useMatchPlayers } from "../analysed/matchPlayers";
import { KEEPER } from "../videoLab/squadNumbers";
import { PlayerLabAccess } from "../PlayerLabAccess";
import { CreditsTable } from "./CreditsTable";
import { LAB_CARD } from "./PlayerLabCharts";

const SHIRT_KEY = "fm.playerLab.shirts.v1";

const shirts = (): Record<string, string> => { try { const v: unknown = JSON.parse(localStorage.getItem(SHIRT_KEY) ?? "{}"); return v && typeof v === "object" ? v as Record<string, string> : {}; } catch { return {}; } };
/** Their shirt, and the number they carry on the Video Lab's film; that alone when no shirt was read. */
const calledBy = (tags: Map<string, number>) => (player: string) => player === KEEPER ? "Goalkeeper" : player.startsWith("x") ? `Shirt not read (${tags.get(player) ?? "?"} on the video)` : `Shirt ${player}`;

function Match({ match, name }: { match: TrialMatch; name: string }) {
  const found = useMatchPlayers(match);
  const mineKey = JSON.stringify([match.id, name]), [saved, setSaved] = useState(shirts), mine = saved[mineKey] ?? "";
  const choose = (player: string) => { const next = { ...shirts(), [mineKey]: player }; setSaved(next); try { localStorage.setItem(SHIRT_KEY, JSON.stringify(next)); } catch { /* kept for this page only */ } };
  if (found.isPending) return <p role="status" className="text-sm text-fg-muted">Working out who did what…</p>;
  if (found.isError) return <p role="alert" className="text-sm text-warn">Who did what could not be loaded for this match.</p>;
  if (!found.data) return <p className="text-sm text-fg-muted">This match has no numbered players yet. The app numbers them by itself once every part of the match is analysed and saved, or you can start it in <Link to="/video-lab" className="text-accent underline">Video Lab</Link>.</p>;
  const { credits, share, learns, tags } = found.data, called = calledBy(tags);
  if (share < ENOUGH) return <p className="text-sm text-fg-muted">The app does not know who is who in this match yet (sure of {Math.round(share * 100)}% of our outfield time).{" "}
    {learns ? "It could not tell our players apart well enough to count for them." : <>Build match players for it again in <Link to="/video-lab" className="text-accent underline">Video Lab</Link>: the app now numbers our players by itself.</>}</p>;
  return <div className="space-y-3">
    <label className="block text-xs text-fg-muted">Which one is {name || "your player"}?
      <select className="field mt-1 w-full sm:w-56" value={mine} onChange={e => choose(e.target.value)}><option value="">Not chosen</option>{credits.lines.map(l => <option key={l.player} value={l.player}>{called(l.player)}</option>)}</select></label>
    <CreditsTable credits={credits} called={called} mine={mine} name={name}
      moment={t => <Link key={t.id} to={`${trialLink(match.record.id)}?t=${Math.floor(t.time_s)}`} className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-xs text-accent hover:border-accent"><Play size={12} aria-hidden />{formatClock(t.time_s)}</Link>} />
    <p className="text-xs text-fg-subtle">Counted from the video by the app, unconfirmed. A moment counts for a player only when the app is sure who it was, so these are lower than the true totals, and by a different amount for each player. Times are the match recording's.</p>
  </div>;
}

function Matches({ name }: { name: string }) {
  const trials = useTrialMatches(), [picked, setPicked] = useState("");
  const matches = useMemo(() => (trials.data ?? []).filter(m => m.record.match.provider !== "hudl"), [trials.data]);
  const match = matches.find(m => m.id === picked);
  if (!matches.length) return null;
  return <section aria-label="Who did what" className={`${LAB_CARD} space-y-4`}>
    <div><h2 className="text-lg font-semibold">Who did what <span className="ml-1 rounded bg-ink-700 px-1.5 text-xs font-normal text-fg-muted">Trial</span></h2>
      <p className="mt-1 text-xs text-fg-muted">Our players' passes and balls forward in the Veo matches the app analysed, by shirt number, or by the app's own number where no shirt could be read.</p></div>
    <label className="block text-xs text-fg-muted">Analysed match<select className="field mt-1 w-full" value={picked} onChange={e => setPicked(e.target.value)}><option value="">Choose a match</option>{matches.map(m => <option key={m.id} value={m.id}>{m.title}</option>)}</select></label>
    {match && <Match key={match.id} match={match} name={name} />}
  </section>;
}

/** Spec 1540: per-player numbers from the app's own analysis. Read from the Video Lab's runs, so only for
 *  whoever may open the Video Lab; the people a match is shared with have the library's Player Stats (spec 1620). */
export function WhoDidWhat({ name }: { name: string }) {
  return <PlayerLabAccess quiet feature="video_lab">{() => <Matches name={name} />}</PlayerLabAccess>;
}
