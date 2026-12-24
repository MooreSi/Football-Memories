import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Play } from "lucide-react";
import { trialLink, useTrialMatches, type TrialMatch } from "../../api/analysedMatches";
import { VIDEO_LAB_BASE } from "../../api/videoLabEndpoint";
import { formatClock } from "../../lib/format";
import { creditPlayers, CREDIT_KEYS, type CreditKey, type Credits } from "../../lib/playerCredits";
import { carry, isSquadTracks, KEEPER, NO_SQUAD, squadTags, sureShare, tagIndex, type SquadReview, type SquadTracks } from "../videoLab/squadNumbers";
import { numberPlayers } from "../videoLab/squadAuto";
import { canTeach } from "../videoLab/squadTeach";
import { isPitchTracks, linkedNow, pitchPeople, type PitchPerson } from "../videoLab/veoPitch";
import { PlayerLabAccess } from "../PlayerLabAccess";
import { LAB_CARD } from "./PlayerLabCharts";

type Run = { id: string; state: string; created_at?: string; artifacts?: string[] };
const LABEL: Record<CreditKey, string> = { passes: "Passes", received: "Received", crosses: "Crosses", finalThird: "Into final third" };
const SHIRT_KEY = "fm.playerLab.shirts.v1";
/** Too little of the match is known by player to count anything for them. */
const ENOUGH = 0.2;

async function lab(path: string): Promise<unknown> {
  const response = await fetch(`${VIDEO_LAB_BASE}${path}`, { credentials: "same-origin", cache: "no-store" });
  if (!response.ok) throw new Error(`${response.status}`);
  return response.json();
}

type Found = { credits: Credits; share: number; learns: boolean; tags: Map<string, number> };
/** The newest match players run made from this match's parts, and who did what by it; null when there is none. */
async function whoDidWhat(match: TrialMatch): Promise<Found | null> {
  const parts = match.record.windows.map(w => w.job_id);
  const runs = (await lab("/jobs") as Run[]).filter(r => r.state === "complete" && r.artifacts?.includes("squad_tracks.json")).sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
  let doc: SquadTracks | null = null, run = "";
  for (const r of runs) {
    const got = await lab(`/jobs/${r.id}/files/squad_tracks.json`).catch(() => null);
    if (isSquadTracks(got) && got.windows.some(w => parts.includes(w.job_id))) { doc = got; run = r.id; break; }
  }
  if (!doc) return null;
  const squad = (await lab(`/jobs/${run}/review`) as { squad?: SquadReview }).squad ?? NO_SQUAD;
  const carried = carry(numberPlayers(doc, squad.marks), squad), tags = squadTags(carried, squad), tagAt = tagIndex(carried, tags), share = sureShare(carried);
  const people = new Map<string, PitchPerson[]>();
  if (share >= ENOUGH) await Promise.all(parts.map(async id => {
    const tracks = await lab(`/jobs/${id}/files/pitch_tracks.json`);
    if (!isPitchTracks(tracks)) throw new Error("pitch tracks unreadable");
    people.set(id, pitchPeople(tracks));
  }));
  const credits = creditPlayers(match.analytics, (job, follow, t) => { const track = linkedNow(people.get(job) ?? [], t).get(follow); return track === undefined ? null : tagAt(job, track, t); });
  return { credits, share, learns: canTeach(doc), tags };
}

const shirts = (): Record<string, string> => { try { const v: unknown = JSON.parse(localStorage.getItem(SHIRT_KEY) ?? "{}"); return v && typeof v === "object" ? v as Record<string, string> : {}; } catch { return {}; } };
/** Their shirt, and the number they carry on the Video Lab's film; that alone when no shirt was read. */
const calledBy = (tags: Map<string, number>) => (player: string) => player === KEEPER ? "Goalkeeper" : player.startsWith("x") ? `Shirt not read (${tags.get(player) ?? "?"} on the video)` : `Shirt ${player}`;

function Match({ match, name }: { match: TrialMatch; name: string }) {
  const found = useQuery({ queryKey: ["who-did-what", match.id], queryFn: () => whoDidWhat(match), retry: false, staleTime: 60_000 });
  const mineKey = JSON.stringify([match.id, name]), [saved, setSaved] = useState(shirts), mine = saved[mineKey] ?? "";
  const [open, setOpen] = useState<{ player: string; key: CreditKey } | null>(null);
  const choose = (player: string) => { const next = { ...shirts(), [mineKey]: player }; setSaved(next); try { localStorage.setItem(SHIRT_KEY, JSON.stringify(next)); } catch { /* kept for this page only */ } };
  if (found.isPending) return <p role="status" className="text-sm text-fg-muted">Working out who did what…</p>;
  if (found.isError) return <p role="alert" className="text-sm text-warn">Who did what could not be loaded for this match.</p>;
  if (!found.data) return <p className="text-sm text-fg-muted">This match has no numbered players yet. The app numbers them by itself once every part of the match is analysed and saved, or you can start it in <Link to="/video-lab" className="text-accent underline">Video Lab</Link>.</p>;
  const { credits, share, learns, tags } = found.data, called = calledBy(tags);
  if (share < ENOUGH) return <p className="text-sm text-fg-muted">The app does not know who is who in this match yet (sure of {Math.round(share * 100)}% of our outfield time).{" "}
    {learns ? "It could not tell our players apart well enough to count for them." : <>Build match players for it again in <Link to="/video-lab" className="text-accent underline">Video Lab</Link>: the app now numbers our players by itself.</>}</p>;
  const shown = open ? credits.lines.find(l => l.player === open.player)?.[open.key] ?? [] : [];
  return <div className="space-y-3">
    <label className="block text-xs text-fg-muted">Which one is {name || "your player"}?
      <select className="field mt-1 w-full sm:w-56" value={mine} onChange={e => choose(e.target.value)}><option value="">Not chosen</option>{credits.lines.map(l => <option key={l.player} value={l.player}>{called(l.player)}</option>)}</select></label>
    <div className="overflow-x-auto"><table className="w-full text-sm tabular-nums">
      <thead><tr className="text-left text-xs text-fg-muted"><th scope="col" className="py-1 font-normal">Player</th>{CREDIT_KEYS.map(k => <th key={k} scope="col" className="px-2 text-right font-normal">{LABEL[k]}</th>)}</tr></thead>
      <tbody>{credits.lines.map(l => <tr key={l.player} className={`border-t border-line ${l.player === mine ? "bg-accent/10" : ""}`}>
        <th scope="row" className="py-1.5 text-left font-semibold">{called(l.player)}{l.player === mine && <span className="ml-2 text-xs font-normal text-accent">{name}</span>}</th>
        {CREDIT_KEYS.map(k => { const on = open?.player === l.player && open.key === k;
          return <td key={k} className="px-2 text-right">{l[k].length ? <button type="button" aria-expanded={on} aria-label={`${called(l.player)}, ${LABEL[k].toLowerCase()}: ${l[k].length}, show the moments`}
            onClick={() => setOpen(on ? null : { player: l.player, key: k })} className={`rounded-lg px-2 py-0.5 hover:text-accent ${on ? "bg-accent/20 text-accent" : ""}`}>{l[k].length}</button> : <span className="px-2 text-fg-subtle">0</span>}</td>; })}
      </tr>)}</tbody>
      <tfoot><tr className="border-t border-line text-xs text-fg-muted"><th scope="row" className="py-1.5 text-left font-normal">Player known</th>{CREDIT_KEYS.map(k => <td key={k} className="px-2 text-right">{credits[k].credited} of {credits[k].all}</td>)}</tr></tfoot>
    </table></div>
    {open && shown.length > 0 && <div role="group" aria-label={`${called(open.player)}, ${LABEL[open.key].toLowerCase()}`} className="flex flex-wrap gap-2">
      {shown.map(t => <Link key={t.id} to={`${trialLink(match.record.id)}?t=${Math.floor(t.time_s)}`} className="inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-xs text-accent hover:border-accent"><Play size={12} aria-hidden />{formatClock(t.time_s)}</Link>)}
    </div>}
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
 *  whoever may open the Video Lab; the matches it is shared with see nothing new. */
export function WhoDidWhat({ name }: { name: string }) {
  return <PlayerLabAccess quiet feature="video_lab">{() => <Matches name={name} />}</PlayerLabAccess>;
}
