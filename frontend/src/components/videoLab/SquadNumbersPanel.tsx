import { useState } from "react";
import { Button } from "../ui/Button";
import { KEEPER } from "./squadNumbers";
import type { Show, SquadPanel } from "./useSquadNumbers";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const small = "px-2 py-1 text-xs";

/**
 * App spec 1470, revision 2: under the Lab's player, what the app is unsure of about our players' numbers.
 * The tags themselves are on the player (NumberTag); there is no second film.
 */
export function SquadNumbersPanel({ n, playing, followCam, onWholePitch, tagger }: { n: SquadPanel; playing: boolean; followCam: boolean; onWholePitch: () => void;
  /** Spec 1720 (Player Tags): somebody correcting a library match, who cannot rebuild anything; `named` is the name they gave a player. */
  tagger?: { named?: (player: string) => string | undefined } }) {
  const { asking, tags, doc, here, squad, spells } = n;
  const called = (player: string) => { const given = tagger?.named?.(player); return given ? ` ${given}` : ""; };
  // Spec 1850: for a library's user the shirt is who somebody is; the app's own numbers show only when chosen.
  const plain = tagger && n.show !== "tags" && n.shirtsRead;
  const name = (player: string) => plain ? `${player === KEEPER ? "Goalkeeper" : player.startsWith("x") ? `Shirt not read, no. ${tags.get(player) ?? "new"}` : `Shirt ${player}`}${called(player)}` : player === KEEPER ? `1${called(player)} (goalkeeper)` : `${tags.get(player) ?? "new"}${called(player)} (${player.startsWith("x") ? "shirt not read" : `shirt ${player}`})`;
  const start = doc.windows[0].offset_s, end = Math.max(...doc.windows.map(w => w.offset_s + w.duration_s)), span = Math.max(1, end - start);
  const added = `x${1 + Math.max(0, ...n.players.filter(p => p.startsWith("x")).map(p => Number(p.slice(1))))}`;
  const [typed, setTyped] = useState(""), number = /^[1-9][0-9]?$/.test(typed) ? typed : null, teaching = n.mine.filter(q => q.teaches).length;
  const say = (player: string | null) => { setTyped(""); n.say(player); };
  const elsewhere = doc.windows.filter(w => w.job_id !== here.job_id).map(w => ({ w, left: n.asked.filter(q => q.job_id === w.job_id).length, teach: n.asked.some(q => q.job_id === w.job_id && q.teaches) && !n.asked.some(q => !q.teaches) })), left = tagger ? n.asked.length : n.mine.length;

  return <section className="panel space-y-3 p-3" aria-label="Numbered players">
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="font-semibold">Numbered players</h2><span className="rounded bg-ink-700 px-1.5 text-xs text-fg-muted">Trial</span>
      <p className="min-w-0 flex-1 basis-60 text-sm text-fg-muted">Sure of {Math.round(n.share * 100)}% of our outfield time in the match. A dashed ring is a number it is not sure of.</p>
      <div role="group" aria-label="Numbers on the video" className="flex gap-1">
        {([["shirts", "Shirt numbers"], ["tags", "Tags from 1"], ["off", "Off"]] as [Show, string][]).map(([v, label]) => { const none = v === "shirts" && !n.shirtsRead; return <Button key={v} className={small} variant={n.show === v ? "primary" : undefined} aria-pressed={n.show === v} disabled={none} title={none ? "No shirt number of ours could be read in this match" : undefined} onClick={() => n.setShow(v)}>{label}</Button>; })}
      </div>
    </div>
    {n.error && <p role="alert" className="text-sm text-warn">{n.error}</p>}
    {!n.shirtsRead && n.show === "off" && <p role="note" className="text-sm text-fg-muted">No shirt number of ours has been read in this match yet, so no numbers are shown on the video. Click a player to give their shirt number, or choose Tags from 1 to see the app's own numbers.</p>}
    {n.copy && !tagger && <p className="flex flex-wrap items-center gap-2 text-sm text-fg-muted"><span className="min-w-0 flex-1 basis-60">This run is a copy of the match's first part. Numbers are shared with every part, but other labels saved here stay on the copy.</span>
      <Button className={small} onClick={n.openFirst}>Open the first part</Button></p>}
    {plain ? <p className="text-sm text-fg-muted">The number over each of our players is their shirt number. If one is wrong or missing, click the player on the video and say who they are. Nothing has to be answered, and every answer counts for the whole match.</p>
      : n.learns ? <p className="text-sm text-fg-muted">The app tells our outfield players apart by how they look and numbers them from 2, the goalkeeper 1. Where it can read a shirt it shows that number too. Nothing needs answering, and names can wait. If a number is wrong, click the player on the video.</p>
      : !doc.windows.some(w => w.read !== false) && <p className="text-sm text-warn">Shirt numbers could not be read on this match when its match players were built. {tagger ? "The admin can build them again, and the app will then number our players by itself." : "Build match players again and the app will number our players by itself."} You can still say who somebody is by clicking them.</p>}

    {asking && <div role="group" aria-label="Who is this?" className="tile space-y-2 border border-line p-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="min-w-0 flex-1 basis-60 text-sm"><strong>Who is this?</strong> <span className="text-pin">{clock(asking.match_s)}</span>{asking.teaches ? <>. {asking.player ? `Carried as ${name(asking.player)}. ` : ""}Your answer shows the app what they look like and settles about {Math.max(1, Math.round(asking.teaches / 60))} min of our players' time.</> : asking.seconds !== null ? <>. The app has been unsure for {clock(asking.seconds)}{asking.player ? `, carrying ${name(asking.player)}` : ""}.</> : <>. {asking.player ? `Tagged ${name(asking.player)}.` : "No tag here."}</>}</p>
        <Button className={small} disabled={playing} onClick={n.playMoment}>Play the moment</Button>
        {n.answering && <Button className={small} onClick={() => { n.setClose(followCam || !n.close); if (followCam) onWholePitch(); }}>{n.close && !followCam ? "Show whole pitch" : "Close up"}</Button>}
        {n.picked ? <Button className={small} onClick={n.back}>{n.answering ? "Back to the list" : "Close"}</Button> : <Button className={small} onClick={n.skip}>Can't tell</Button>}
      </div>
      <div className="flex flex-wrap gap-2">
        {asking.options.map(p => <Button key={p} variant={p === asking.player ? "primary" : undefined} onClick={() => say(p)}>{name(p)}{p === asking.player ? ", as tagged" : ""}</Button>)}
        <form className="flex gap-1" onSubmit={e => { e.preventDefault(); if (number) say(number); }}>
          <input aria-label="Their shirt number" inputMode="numeric" maxLength={2} placeholder="Shirt no." value={typed} onChange={e => setTyped(e.target.value.trim())} className="w-20 rounded border border-line bg-ink-900 px-2 text-sm" />
          <Button type="submit" disabled={!number}>Set number</Button>
        </form>
        <Button onClick={() => say(added)}>Another player of ours</Button>
        <Button onClick={() => say(KEEPER)}>{plain ? "Our goalkeeper" : "1 (goalkeeper)"}</Button>
        <Button onClick={() => say(null)}>Not one of ours</Button>
      </div>
    </div>}
    <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
      {!n.answering && left > 0 && (n.learns ? <Button className={small} onClick={n.startAnswering}>Check {left} unsure {left === 1 ? "moment" : "moments"}{tagger ? "" : " here"}</Button> : <Button variant="primary" onClick={n.startAnswering}>{`Answer the ${left} unsure${tagger ? "" : " here"}`}</Button>)}
      <span>{tagger ? left ? n.answering ? `${left} unsure in the match. ` : "" : "Nothing left to ask in this match. " : n.answering && left > 0 ? teaching ? `${teaching} to answer in this part, the ones that teach the most first. ` : `${left} unsure in this part, the longest first. ` : left ? "" : "Nothing left to ask in this part. "}{squad.marks.length} answered.</span>
      {n.skipped > 0 && <button type="button" className="underline hover:text-accent" onClick={n.askSkipped}>Ask the {n.skipped} skipped again</button>}
      {squad.marks.length > 0 && <Button className={small} onClick={n.undo}>Undo last answer</Button>}
      {n.answering && <Button className={small} onClick={n.stopAnswering}>Stop answering</Button>}
    </div>
    {!tagger && (!n.learns || n.answering) && elsewhere.some(e => e.left > 0) && <div role="group" aria-label="Other parts of the match" className="flex flex-wrap items-center gap-1 text-xs text-fg-muted"><span className="mr-1">Other parts</span>
      {elsewhere.map(({ w, left: open, teach }) => <Button key={w.job_id} className={small} disabled={!open} title="Opens that part in the player, at its first question" onClick={() => n.open(w, { t: null, play: false, answering: true })}>{clock(w.offset_s)} to {clock(w.offset_s + w.duration_s)}: {open} {teach ? "to answer" : "unsure"}</Button>)}</div>}

    {(n.changes.length > 0 || squad.subs.length > 0) && <div aria-label="Substitutions" role="group" className="space-y-1">
      <h3 className="text-sm font-semibold">Substitutions</h3>
      {squad.subs.map((s, i) => <p key={`s${i}`} className="flex flex-wrap items-center gap-2 text-sm"><span className="text-ok">{clock(s.time_s)}: {name(s.off)} off, {name(s.on)} on</span><Button className={small} onClick={() => n.remove(i)}>Remove</Button></p>)}
      {n.changes.map(s => <p key={`${s.time_s}${s.off}${s.on}`} className="flex flex-wrap items-center gap-2 text-sm"><span>{clock(s.time_s)}: {name(s.off)} off, {name(s.on)} on?</span>
        <Button className={small} onClick={() => n.watchMatch(s.time_s, 5)}>Watch</Button><Button className={small} onClick={() => n.confirm(s)}>Confirm</Button></p>)}
    </div>}

    <details><summary className="cursor-pointer text-sm">When each player was on the pitch</summary>
      <table className="mt-2 w-full text-sm"><thead><tr className="text-left text-xs text-fg-muted"><th className="w-32 font-normal">Player</th><th className="w-16 font-normal">Seen</th><th className="font-normal">On the pitch</th></tr></thead><tbody>
        {[...tags].sort((a, b) => a[1] - b[1]).map(([player]) => <tr key={player} className="border-t border-line">
          <td className="py-1">{name(player)}</td><td>{Math.round((spells.get(player) ?? []).reduce((sum, [a, b]) => sum + b - a, 0) / 60)} min</td>
          <td><div className="relative h-4 rounded bg-ink-900">{(spells.get(player) ?? []).map(([a, b]) => <button key={a} type="button" aria-label={`${name(player)} from ${clock(a)} to ${clock(b)}: watch`} title={`${clock(a)} to ${clock(b)}`} className="absolute top-0 h-4 rounded-sm bg-accent/60 hover:bg-accent" style={{ left: `${(a - start) / span * 100}%`, width: `${Math.max(0.4, (b - a) / span * 100)}%` }} onClick={() => n.watchMatch(a)} />)}</div></td></tr>)}
      </tbody></table>
      <p className="mt-2 text-xs text-fg-muted">A gap can be a substitution or the app losing them. Select a bar to watch from there.</p>
    </details>
    <p className="text-xs text-fg-muted">Click one of ours on the video to say who they are. {tagger ? "The match page and Player Stats count by these numbers, for everybody who can see the match, only where the app is sure." : "Player Lab counts passes by these numbers, only where the app is sure."}</p>
  </section>;
}
