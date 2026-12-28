import { Clapperboard, Film, Handshake, Play } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { formatClock, formatDate } from "../../lib/format";
import { bestBits, momentLabel, momentLink, ownMilestones, type OwnMatchMoments, passedTo, topMoments } from "../../lib/ownMoments";
import { FILL_CLASS } from "../match/statsUi";
import { useVeoFootage } from "../reels/useVeoPlayerGames";
import { TeamBadge } from "../TeamBadge";
import { Button } from "../ui/Button";
import { ownMatchesOf } from "./ownMatches";
import { OwnSeasonPanel } from "./OwnSeasonPanel";
import { SavesToCheck, useCheckedSaves } from "./SavesToCheck";
import { useNamedNumbers } from "./useNamedNumbers";

const TOP = 5, BITS = 6;
type Panel = { matches: OwnMatchMoments[]; first: string };

/** Spec 1920: what a player tagged in Hudl gets from the tags, for a player filmed on Veo: from the moments the app credits
 *  to the number that carries their name. A panel with nothing in it is not drawn. */
export function OwnPanels({ playerId, name, clubs }: { playerId: number; name: string; clubs: string[] }) {
  const { rows } = useNamedNumbers(name), matches = ownMatchesOf(rows, clubs), first = name.trim().split(/\s+/)[0] || name;
  const cut = new Set(useVeoFootage().matches.map(m => m.id)), saves = useCheckedSaves(playerId);
  if (!matches.length) return null;
  const agreed = (m: OwnMatchMoments) => new Set(m.moments.flatMap(x => x.id && saves.answers[`${m.id}/${x.id}`] ? [x.id] : []));
  return <>
    <BestBits first={first} matches={matches.filter(m => cut.has(m.id))} bits={m => bestBits(m, agreed(m))} />
    <OwnTopMoments matches={matches} first={first} />
    <OwnSeasonPanel matches={matches} first={first} />
    <div className="grid min-w-0 gap-6 lg:grid-cols-2"><OwnMilestones matches={matches} first={first} /><PassesTo matches={matches} first={first} /></div>
    <SavesToCheck matches={matches} first={first} saves={saves} cut={cut} />
  </>;
}

function BestBits({ matches, first, bits }: Panel & { bits: (m: OwnMatchMoments) => string[] }) {
  const navigate = useNavigate(), ready = matches.map(match => ({ match, ids: bits(match) })).filter(m => m.ids.length > 0).slice(0, BITS);
  if (!ready.length) return null;
  const make = ({ match, ids }: typeof ready[number]) => navigate("/clips/reel/new", { state: { source: "veo", name: `${first}'s best bits vs ${match.opponent}`, items: [{ match_id: match.id, moment_ids: ids }] } });
  return <section aria-label="Best bits" className="panel min-w-0 space-y-4 p-5">
    <div><h2 className="text-lg font-semibold">Best bits</h2>
      <p className="text-xs text-fg-subtle">{first}&rsquo;s goals, assists, shots and chances from one match, opened in Reel Studio ready to make.</p></div>
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{ready.map((m, i) => <li key={m.match.id} className="tile flex min-w-0 items-center gap-3 p-3">
      <TeamBadge name={m.match.opponent} size="sm" tone="away" />
      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">vs {m.match.opponent}</span>
        <span className="block truncate text-xs text-fg-muted">{m.match.date && `${formatDate(m.match.date)} · `}{m.ids.length} {m.ids.length === 1 ? "clip" : "clips"}</span></span>
      <Button variant={i === 0 ? "primary" : "subtle"} aria-label={`Make best bits vs ${m.match.opponent}`} onClick={() => make(m)}><Clapperboard size={14} aria-hidden /> Make</Button>
    </li>)}</ul>
  </section>;
}

function OwnTopMoments({ matches, first }: Panel) {
  const top = topMoments(matches, TOP);
  if (!top.length) return null;
  return <section aria-label={`${first}'s top moments`} className="panel min-w-0 space-y-4 p-5">
    <div><h2 className="text-lg font-semibold">Top moments</h2><p className="text-xs text-fg-subtle">Goals first, then assists, shots and chances, one match at a time. Counted by the app, unconfirmed.</p></div>
    <ol aria-label="Top moments" className="flex gap-3 overflow-x-auto pb-1 [scrollbar-width:thin]">{top.map((m, i) => <li key={`${m.match.id}-${m.k}-${m.t}`} className="tile w-56 shrink-0 overflow-hidden">
      <div className="relative aspect-video bg-ink-800">
        {m.match.poster ? <img src={m.match.poster} alt="" loading="lazy" className="size-full object-cover" /> : <Film className="m-auto mt-8 text-fg-subtle" aria-hidden />}
        <span className="absolute top-2 left-2 grid size-7 place-items-center rounded-full bg-linear-to-br from-[#2563eb] to-[#38bdf8] text-xs font-bold text-white">{i + 1}</span>
        <span className="absolute right-2 bottom-2 rounded-md bg-ink-950/85 px-1.5 py-0.5 font-mono text-[11px] text-pin">{formatClock(m.t)}</span>
      </div>
      <div className="space-y-1 p-3">
        <p className="text-xs font-semibold text-accent">{momentLabel(m)}</p>
        <p className="truncate text-sm font-semibold">vs {m.match.opponent}</p>
        <div className="flex items-center justify-between gap-2 text-xs text-fg-muted"><span>{m.match.date && formatDate(m.match.date)}</span>
          <Link to={momentLink(m)} aria-label={`Play ${momentLabel(m).toLowerCase()} vs ${m.match.opponent}`} className="inline-flex min-h-6 items-center gap-1 font-semibold text-accent hover:underline"><Play size={12} aria-hidden />Play</Link></div>
      </div>
    </li>)}</ol>
  </section>;
}

function OwnMilestones({ matches, first }: Panel) {
  return <section aria-label="Milestones" className="panel min-w-0 space-y-4 p-5">
    <div><h2 className="text-lg font-semibold">Milestones</h2><p className="mt-1 text-xs text-fg-muted">{first}&rsquo;s totals from matches the app analysed, and the next target</p></div>
    <div className="grid gap-3 sm:grid-cols-2">{ownMilestones(matches).map(m => <div key={m.label} role="group" aria-label={`${m.label} milestone`} className="tile min-w-0 space-y-2 p-4">
      <h3 className="text-sm text-fg-muted">{m.label}</h3><p className="text-3xl font-bold text-accent tabular-nums">{m.value.toLocaleString("en-GB")}</p>
      <p className="text-xs text-fg-muted">Next: {m.next.toLocaleString("en-GB")} · {(m.next - m.value).toLocaleString("en-GB")} to go</p>
      <div role="progressbar" aria-label={`${m.label} next milestone`} aria-valuemin={0} aria-valuemax={m.next} aria-valuenow={m.value} className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className={`h-full ${FILL_CLASS}`} style={{ width: `${m.fraction * 100}%` }} /></div>
    </div>)}</div>
  </section>;
}

function PassesTo({ matches, first }: Panel) {
  const list = passedTo(matches), most = Math.max(1, ...list.map(p => p.passes));
  if (!list.length) return null;
  return <section aria-label="Passes to most" className="panel min-w-0 space-y-4 p-5">
    <div><h2 className="flex items-center gap-2 text-lg font-semibold"><Handshake size={16} className="text-accent" aria-hidden /> Passes to most</h2>
      <p className="mt-1 text-xs text-fg-muted">Where {first}&rsquo;s passes went, when the app is sure of both players</p></div>
    <ol className="space-y-3">{list.map(p => <li key={p.who} className="space-y-1 text-sm">
      <span className="flex items-baseline justify-between gap-3"><span className="truncate font-medium">{p.who}</span>
        <span className="shrink-0 text-xs text-fg-muted tabular-nums">{p.passes} {p.passes === 1 ? "pass" : "passes"} · {p.matches} {p.matches === 1 ? "match" : "matches"}</span></span>
      <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-white/[0.06]"><span className={`block h-full rounded-full ${FILL_CLASS}`} style={{ width: `${(p.passes / most) * 100}%` }} /></span>
    </li>)}</ol>
  </section>;
}
