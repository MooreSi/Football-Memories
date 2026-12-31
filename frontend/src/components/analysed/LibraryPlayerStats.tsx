import { Pencil, Play, Tags, Users } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { formatClock } from "../../lib/format";
import { nameKey, NO_NAMES, useMatchNames, type Named } from "../../lib/matchPlayerNames";
import { CREDIT_KEYS, type CreditKey } from "../../lib/playerCredits";
import { Card, Figure, Standouts, StatsHeader } from "../match/statsUi";
import { CreditsTable } from "../player/CreditsTable";
import { Button } from "../ui/Button";
import { MatchRatingsCard } from "../playerTags/MatchRatingsCard";
import type { AppTag } from "../../lib/appMatch";
import { useLabIdentity } from "../PlayerLabAccess";
import { ENOUGH, numberAndShirt, type MatchPlayers } from "./matchPlayers";
import { Leaders } from "./playerStats/Leaders";
import { NamePlayers } from "./playerStats/NamePlayers";
import { PassNetwork } from "./playerStats/PassNetwork";
import { ShotMap } from "./playerStats/ShotMap";
import { Spotlight } from "./playerStats/Spotlight";
import { leaders, playersOf, statsOf } from "./playerStats/stats";

const COLUMNS: CreditKey[] = ["goals", "shots", "onTarget", "assists", "chances", ...CREDIT_KEYS, "won", "saves"];
const MOSTLY = 2 / 3;
const HEADLINES: [CreditKey, string][] = [["goals", "Goals"], ["shots", "Shots"], ["onTarget", "On target (estimate)"], ["passes", "Passes"]];

/** Specs 1600 and 1630: a library match's Player Stats from the app's own analysis, by number, with the names
 *  you gave them (references 04 to 07). Counts, not ratings. */
export function LibraryPlayerStats({ match, found, onSeek }: { match: Named & { analytics?: AppTag[] }; found: MatchPlayers; onSeek: (t: number) => void }) {
  const { credits, share, seconds } = found, saved = useMatchNames(match).data ?? NO_NAMES;
  const [naming, setNaming] = useState(false), [picked, setPicked] = useState<string | null>(null);
  // Spec 1720: an account with the Player Tags switch puts a wrong number right there.
  const tagger = !!useLabIdentity("player_tags").data;
  const players = playersOf(found), stats = statsOf(found), known = share >= ENOUGH && credits.lines.length > 0;
  const called = (p: string) => numberAndShirt(found, p, saved.names), nameOf = (p: string) => saved.names[nameKey(p, found.run)];
  const busiest = [...credits.lines].sort((a, b) => b.goals.length - a.goals.length || b.shots.length - a.shots.length || b.passes.length - a.passes.length)[0]?.player;
  const chosen = picked && players.includes(picked) ? picked : busiest ?? players[0];
  // "Top scorer" is a claim about the match, so it needs most of the goals to have a scorer; chances rest on the shots.
  const knownFor = (key: string) => { const c = key === "pace" ? null : credits[key === "chances" ? "shots" : key as CreditKey]; return c ? c.credited / Math.max(1, c.all) : 1; };
  const notes = [["goals", "Top scorer"], ["shots", "Most shots"], ["chances", "Made most chances"], ["passes", "Most passes"], ["won", "Won it back most"], ["pace", "Covered most ground"]].flatMap(([key, lead]) => {
    const stat = stats.find(s => s.key === key)!, top = leaders(stat, players);
    return top.length && knownFor(key) >= MOSTLY ? [{ lead, parts: ["", top.map(called).join(" and "), `, ${stat.say(stat.of(top[0]))}${key === "pace" ? " metres a minute" : top.length > 1 ? " each" : ""}.`] }] : []; });
  return <section aria-label="Player Stats" className="panel min-w-0 space-y-6 p-4 sm:p-5">
    <StatsHeader icon={<Users size={18} className="text-accent" aria-hidden />} title="Player Stats" sub="Our players, by their number on the video">
      <span className="text-sm text-fg-muted">Sure who is who {Math.round(share * 100)}% of the time</span>
      {tagger && <Link to={`/player-tags?match=${match.record.id}`} title="Open this match in Player Tags to put a wrong number right" className="inline-flex items-center gap-2 rounded-lg border border-line bg-ink-700/70 px-3.5 py-2 text-sm text-fg hover:bg-ink-700"><Tags size={15} aria-hidden /> Correct the numbers</Link>}
      {known && <Button aria-expanded={naming} onClick={() => setNaming(v => !v)}><Pencil size={15} aria-hidden /> Name players</Button>}</StatsHeader>
    {!known ? <p className="rounded-xl border border-line p-4 text-sm text-fg-muted">The app could not tell our players apart well enough in this match to count for them.</p> : <>
      {naming && <NamePlayers match={match} found={found} players={players} saved={saved} onDone={() => setNaming(false)} />}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{HEADLINES.map(([key, name]) => <Figure key={key} name={name} value={credits[key].all} note={`Player known: ${credits[key].credited}`} />)}</div>
      <div role="group" aria-label="Choose a player" className="flex flex-wrap gap-2">{players.map(p => <button key={p} type="button" aria-pressed={p === chosen} onClick={() => setPicked(p)}
        className={`flex min-h-11 max-w-full items-center gap-2 rounded-xl border px-3 text-sm ${p === chosen ? "border-transparent bg-gradient-to-r from-[#2563eb] to-[#3b82f6] text-white" : "border-line text-fg-muted hover:text-fg"}`}><span className="truncate">{called(p)}</span></button>)}</div>
      <Spotlight found={found} stats={stats} players={players} player={chosen} name={nameOf(chosen)} called={called(chosen)} />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <div className="min-w-0 space-y-6"><Leaders stats={stats} players={players} chosen={chosen} called={called} onChoose={setPicked} />
          <PassNetwork found={found} chosen={chosen} called={called} onChoose={setPicked} /></div>
        <div className="min-w-0 space-y-6">{notes.length > 0 && <Standouts notes={notes} footnote="From the moments whose player the app knows, so somebody it follows less well can be missing here." />}
          {found.spots.length > 0 && <ShotMap found={found} chosen={chosen} called={called} onSeek={onSeek} />}</div>
      </div>
      {tagger && match.analytics && <MatchRatingsCard match={{ record: match.record, analytics: match.analytics }} found={found} called={called} />}
      <Card title="Every count" sub="Choose a number to see its moments"><div className="space-y-4">
        <CreditsTable credits={credits} minutes={seconds} columns={COLUMNS} called={called} moment={t => <button key={t.id} type="button" aria-label={`Play ${formatClock(t.time_s)}`} onClick={() => onSeek(Math.max(0, t.time_s - 3))}
          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-line px-2 py-1 text-xs text-accent hover:border-accent"><Play size={12} aria-hidden />{formatClock(t.time_s)}</button>} />
        <p className="text-xs text-fg-subtle">Counted from the video by the app, unconfirmed. A moment counts only when the app is sure who it was, so these are lower than the true totals, by a different amount for each player. A shot goes to the last of ours on the ball before it, which was right for 30 of 37 checked by eye. The first number is the app&rsquo;s own for this match; the same number in another match may be somebody else.</p>
      </div></Card></>}
  </section>;
}
/** The same tab while the players are being worked out, which takes a few seconds. */
export const PlayerStatsLoading = () => <section aria-label="Player Stats" aria-busy className="panel min-w-0 space-y-6 p-4 sm:p-5">
  <StatsHeader icon={<Users size={18} className="text-accent" aria-hidden />} title="Player Stats" sub="Our players, by their number on the video" />
  <p role="status" className="rounded-xl border border-line p-4 text-sm text-fg-muted">Working out who did what…</p></section>;
