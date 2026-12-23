import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../api/client";
import { Button } from "../ui/Button";
import { BASE, csrfToken, useJobFile } from "./useLabData";
import { isMatchIdentities, matchWindows, playerLabel, type MatchIdentities, type MatchPlayer } from "./matchIdentities";
import type { MeetingCheck, Review } from "./labTypes";
import type { LabSample } from "./useHudlRun";

type Run = { id: string; sample_id?: string; state: string; created_at?: string; artifacts?: string[]; mode?: string; summary?: { source_sha256?: string } };
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/**
 * App spec 1220: who is who across a whole Veo match. On a whole-pitch run it finds the match's other
 * windows and starts a "Match identities" run over them; on that run it shows each player's movement,
 * a strip of where in the match they were followed, and the "same player?" checks the owner answers.
 */
export function MatchIdentitiesPanel({ job, others, onQueued, review, update }: { job: Run; others: Run[]; onQueued: (id: string) => void; review: Review | null; update: (change: (r: Review) => Review) => void }) {
  const has = (name: string) => !!job.artifacts?.includes(name);
  const samples = useQuery({ queryKey: ["video-lab-samples"], retry: false, queryFn: async () => {
    const response = await fetch(BASE + "/samples", { credentials: "same-origin", cache: "no-store" });
    if (!response.ok) throw new Error("samples unavailable");
    return await response.json() as LabSample[];
  } });
  const windows = useMemo(() => matchWindows(job, others, samples.data ?? []), [job, others, samples.data]);
  const doc = useJobFile(job.id, "match_identities.json", has("match_identities.json"), isMatchIdentities);
  if (doc.data) return <Results job={job} doc={doc.data} onOpen={onQueued} review={review} update={update} />;
  if (job.mode === "match-identities" || !windows.length) return null;
  return <Build windows={windows} onQueued={onQueued} />;
}

function Build({ windows, onQueued }: { windows: ReturnType<typeof matchWindows<Run>>; onQueued: (id: string) => void }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const first = windows[0].job, unread = windows.filter(w => !w.numbers).length;
  async function start() {
    setBusy(true); setError("");
    try {
      const response = await fetch(`${BASE}/jobs/${first.id}/match-identities`, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CSRF-Token": await csrfToken() },
        body: JSON.stringify({ source_sha256: first.summary?.source_sha256, window_job_ids: windows.map(w => w.job.id) }) });
      if (!response.ok) throw new Error(response.status === 409 ? "Another analysis is running, or a window is unfinished. Try again when it finishes." : "Match identities could not be started.");
      onQueued((await response.json() as { id: string }).id);
    } catch (e) { setError(e instanceof Error ? e.message : "Match identities could not be started."); }
    finally { setBusy(false); }
  }
  return <section className="panel space-y-2 p-3" aria-label="Whole match players">
    <div className="flex flex-wrap items-center gap-3">
      <p className="min-w-0 flex-1 text-sm text-fg-muted"><strong className="text-fg">Players across the whole match.</strong> Joins the people in {windows.length === 1 ? "this window" : `these ${windows.length} whole-pitch windows`} into players, by where they stand where windows overlap, how they look where team-mates meet, and their shirt numbers. A new run; a full match takes 10 to 20 minutes.</p>
      <Button disabled={busy || !first.summary?.source_sha256} onClick={() => void start()}>{busy ? "Starting…" : "Build match players"}</Button>
    </div>
    <p className="text-xs text-fg-muted">Windows: {windows.map(w => `${clock(w.offset_s)}${w.numbers ? " (numbers read)" : ""}`).join(", ")}.</p>
    {unread > 0 && <p className="text-xs text-warn">{unread} of {windows.length} windows have no shirt numbers read yet. Players are joined across a gap only by a shirt number or your labels, so read numbers on each window first.</p>}
    {error && <p role="alert" className="text-sm text-warn">{error}</p>}
  </section>;
}

function Results({ job, doc, onOpen, review, update }: { job: Run; doc: MatchIdentities; onOpen: (id: string) => void; review: Review | null; update: (change: (r: Review) => Review) => void }) {
  const squad = useQuery({ queryKey: ["players"], queryFn: api.players, retry: false });
  const names = review?.match_names ?? [];
  const label = (p: MatchPlayer) => playerLabel(p, squad.data ?? [], names);
  const [chosen, setChosen] = useState<number | null>(null);
  const start = Math.min(...doc.windows.map(w => w.offset_s + w.own_from_s)), end = Math.max(...doc.windows.map(w => w.offset_s + w.own_to_s));
  const span = Math.max(1, end - start);
  const players = doc.players;
  const selected = chosen !== null ? players[chosen] : null;
  const stretches = selected ? doc.people.filter(p => selected.people.includes(p.id)).flatMap(p => p.stretches) : [];
  const ownNumbers = [...new Set(players.filter(p => p.team === "own" && p.number !== null).map(p => p.number!))].sort((a, b) => a - b);
  const setName = (number: number, playerId: number | null) => update(r => ({ ...r, match_names: [...(r.match_names ?? []).filter(n => n.number !== number), ...(playerId ? [{ number, player_id: playerId }] : [])] }));
  const answers = review?.meeting_checks ?? [];
  const answerOf = (c: { job_id: string; a: number; b: number; start_s: number }) => answers.find(a => a.job_id === c.job_id && a.a === c.a && a.b === c.b && Math.abs(a.start_s - c.start_s) < 0.01)?.answer;
  const answer = (c: { job_id: string; a: number; b: number; start_s: number }, value: MeetingCheck["answer"]) => update(r => ({ ...r, meeting_checks: [...(r.meeting_checks ?? []).filter(a => !(a.job_id === c.job_id && a.a === c.a && a.b === c.b && Math.abs(a.start_s - c.start_s) < 0.01)), { job_id: c.job_id, a: c.a, b: c.b, start_s: c.start_s, answer: value }] }));
  const judged = doc.checks.filter(c => c.verdict !== "unknown" && answerOf(c) && answerOf(c) !== "unsure");
  const agreed = judged.filter(c => (c.verdict === "kept") === (answerOf(c) === "same")).length;
  const windowAt = (jobId: string) => doc.windows.find(w => w.job_id === jobId);
  return <section className="panel space-y-3 p-3" aria-label="Whole match players">
    <h2 className="font-semibold">Players across the match</h2>
    {!job.artifacts?.includes("squad_tracks.json") && !doc.kits.some(k => k.team === "own") && <p className="text-sm text-warn">Our players cannot be numbered here: the app does not know which kit is ours. Open the match's first part, click two or three of ours on the video and choose Our player, do the same for the opponents, then Build match players again.</p>}
    <p className="text-sm text-fg-muted">{doc.windows.length} {doc.windows.length === 1 ? "window" : "windows"}, {Math.round(doc.analysed_s / 60)} min analysed. {doc.players.length} players joined by shirt number or your labels; {doc.people.length - doc.players.reduce((n, p) => n + p.people.length, 0)} stretches of people stay unassigned and count for nobody. Where team-mates met: {Object.entries(doc.meetings).map(([k, v]) => `${v} ${k === "kept" ? "kept their tracks" : k === "swapped" ? "swapped tracks" : "unclear (cut)"}`).join(", ") || "none"}.</p>
    {players.length > 0 ? <table className="w-full text-sm"><thead><tr className="text-left text-xs text-fg-muted"><th>Player</th><th>Followed</th><th>Distance</th><th>Top speed</th><th>Sprints</th></tr></thead><tbody>
      {players.map((p, i) => <tr key={i} className={`cursor-pointer border-t border-line ${chosen === i ? "bg-ink-800" : ""}`} onClick={() => setChosen(chosen === i ? null : i)}>
        <td className="py-1"><button type="button" className="text-left hover:text-accent">{label(p)}</button></td>
        <td title="Share of the analysed match this player was followed; stats cover only that time.">{Math.round(p.seconds / 60)} min · {Math.round(p.coverage * 100)}%</td>
        <td>{(p.distance_m / 1000).toFixed(2)} km</td><td>{(p.top_speed_ms * 3.6).toFixed(1)} km/h</td><td>{p.sprints}</td></tr>)}
    </tbody></table> : <p className="text-sm text-warn">No players yet: nobody could be joined by a shirt number or your labels. Read shirt numbers on each window, or label players, then build again.</p>}
    {selected && <div className="space-y-1" aria-label="Where in the match">
      <p className="text-xs text-fg-muted">{label(selected)}: followed in {stretches.length} stretches. Based on {Math.round(selected.coverage * 100)}% of {Math.round(doc.analysed_s / 60)} analysed minutes. Click a stretch to open its window.</p>
      <div className="relative h-5 rounded bg-ink-900">{stretches.map((s, i) => <button type="button" key={i} title={`${clock(s.match_from_s)}–${clock(s.match_to_s)}: opens that window at ${clock(s.from_s)}`} aria-label={`Stretch ${clock(s.match_from_s)} to ${clock(s.match_to_s)}`}
        className="absolute top-0 h-5 rounded-sm bg-accent hover:bg-accent/70" style={{ left: `${((s.match_from_s - start) / span) * 100}%`, width: `${Math.max(0.3, ((s.match_to_s - s.match_from_s) / span) * 100)}%` }} onClick={() => s.job_id !== job.id && onOpen(s.job_id)} />)}</div>
      <div className="flex justify-between text-xs text-fg-muted"><span>{clock(start)}</span><span>{clock(end)}</span></div>
    </div>}
    {ownNumbers.length > 0 && (squad.data?.length ?? 0) > 0 && <details><summary className="cursor-pointer text-sm">Who wore which number in this match</summary>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">{ownNumbers.map(n => <label key={n} className="text-sm">Our {n}<select className="mt-1 block w-full rounded-lg border border-line bg-ink-900 p-1" value={names.find(x => x.number === n)?.player_id ?? ""} onChange={e => setName(n, e.target.value ? Number(e.target.value) : null)}>
        <option value="">{squad.data?.filter(s => s.shirt_number?.trim() === String(n)).length === 1 ? "Squad number" : "Not named"}</option>{squad.data?.map(s => <option key={s.id} value={s.id}>{s.display_name}{s.shirt_number ? ` (${s.shirt_number})` : ""}</option>)}</select></label>)}</div>
      <p className="mt-1 text-xs text-fg-muted">Only our players are named. Opponents are shown by number.</p></details>}
    {doc.checks.length > 0 && <details><summary className="cursor-pointer text-sm">Same player? {answers.length} of {doc.checks.length} checked{judged.length ? `; the app agreed with you on ${agreed} of ${judged.length}` : ""}</summary>
      <p className="mt-1 text-xs text-fg-muted">Two team-mates came within 1.5 m. Open the window, watch from a few seconds before to after, and say whether each kept to their own track. Your answers measure how far the joins can be trusted.</p>
      <ul className="mt-2 space-y-1">{doc.checks.map(c => { const w = windowAt(c.job_id), got = answerOf(c); return <li key={`${c.job_id}-${c.a}-${c.b}-${c.start_s}`} className="flex flex-wrap items-center gap-2 text-sm">
        <button type="button" className="underline hover:text-accent" onClick={() => c.job_id !== job.id && onOpen(c.job_id)}>{clock((w?.offset_s ?? 0) + c.start_s)} in the match (window at {clock(Math.max(0, c.start_s - 3))}), tracks {c.a} and {c.b}</button>
        <span className="text-xs text-fg-muted">app: {c.verdict === "kept" ? "kept" : c.verdict === "swapped" ? "swapped" : "unclear"}</span>
        {(["same", "swapped", "unsure"] as const).map(v => <Button key={v} className="px-2 py-1 text-xs" variant={got === v ? "primary" : undefined} aria-pressed={got === v} onClick={() => answer(c, v)}>{v === "same" ? "Each kept their track" : v === "swapped" ? "They swapped" : "Can't tell"}</Button>)}</li>; })}</ul></details>}
    <details><summary className="cursor-pointer text-xs text-fg-muted">What this can and cannot say</summary><ul className="mt-1 list-disc pl-5 text-xs text-fg-muted">{doc.limitations.map(l => <li key={l}>{l}</li>)}</ul></details>
  </section>;
}
