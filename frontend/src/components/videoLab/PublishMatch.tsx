import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, Check, CircleAlert, CircleX, Loader2 } from "lucide-react";
import { trialFrom, usePublishedRecords } from "../../api/analysedMatches";
import { checkMatch, publishMatch, useIsAdmin, type PublishAsk } from "../../api/publishMatch";
import { useVeoLibrary, type VeoMatch } from "../../api/veo";
import type { LibraryVersion, SaveState } from "../analysed/libraryVersion";
import { staleParts } from "../analysed/matchSides";
import { PartsRefresh, type PartPublished } from "../analysed/PartsRefresh";
import { Button } from "../ui/Button";
import { wholeMatchPlan, type PlanWindow } from "./matchIdentities";
import { isMatchMoments, type MatchMoments } from "./matchMoments";
import { NO_AGE, publishChecks, type Check as Checked } from "./publishChecks";
import { BASE } from "./useLabData";

type Run = { id: string; sample_id?: string; state: string; artifacts?: string[]; mode?: string };
type Clip = { id: string; veo_match_id?: string; source_offset_s?: number; duration_s?: number };
type RenderPart = (jobId: string, published: PartPublished, onState: (state: SaveState) => void) => ReactNode;
const NEEDS = ["match_moments.json", "pitch_tracks.json", "veo_geometry.json"], APART_S = 3; // as the gateway has them
const ICON = { ok: <Check size={15} aria-label="Right" className="text-accent" />, look: <CircleAlert size={15} aria-label="Look at this" className="text-warn" />,
  stop: <CircleX size={15} aria-label="Stops it" className="text-danger" />, wait: <Loader2 size={15} aria-label="Working" className="animate-spin text-fg-subtle motion-reduce:animate-none" /> };

/** Veo matches whose every part is analysed and which are not in the library. */
export function readyMatches(library: VeoMatch[], published: Set<string>, jobs: Run[], samples: Clip[]): { match: VeoMatch; plan: PlanWindow[] }[] {
  const clips = new Map(samples.map(s => [s.id, s]));
  const done = jobs.filter(j => j.state === "complete" && j.mode !== "match-identities" && NEEDS.every(n => j.artifacts?.includes(n))).flatMap(j => clips.get(j.sample_id ?? "") ?? []);
  return library.filter(m => !published.has(m.id)).flatMap(match => {
    const plan = wholeMatchPlan(match.duration_s, match.halves), clip = done.filter(c => c.veo_match_id === match.id);
    return plan.length && plan.every(w => clip.some(c => Math.abs((c.source_offset_s ?? -99) - w.start_s) <= APART_S && Math.abs((c.duration_s ?? -99) - w.duration_s) <= APART_S)) ? [{ match, plan }] : [];
  });
}

/** Spec 2000: a whole match analysed here goes in the library from here, once it has been checked. */
export function PublishMatch({ jobs, samples, renderPart }: { jobs: Run[]; samples: Clip[]; renderPart: RenderPart }) {
  const admin = useIsAdmin(), library = useVeoLibrary().data, records = usePublishedRecords();
  const [open, setOpen] = useState<string | null>(null), [done, setDone] = useState<string | null>(null);
  const ready = useMemo(() => library && records.data ? readyMatches(library, new Set(records.data.map(r => r.veo_match_id)), jobs, samples) : [], [library, records.data, jobs, samples]);
  if (!admin || (!ready.length && !done)) return null;
  return <section aria-label="Ready for the library" className="panel space-y-3 p-4">
    <h2 className="font-semibold">Ready for the library</h2>
    {done && <p role="status" className="text-sm">{done} is in the library. Its video and player numbers follow by themselves.</p>}
    <ul className="divide-y divide-line">{ready.map(({ match, plan }) => <li key={match.id} className="space-y-3 py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-3"><p className="mr-auto min-w-0 flex-1 basis-60 truncate text-sm font-medium">{match.title}</p>
        {open !== match.id && <Button onClick={() => { setDone(null); setOpen(match.id); }}>Check it</Button>}</div>
      {open === match.id && <Checking match={match} plan={plan} jobs={jobs} renderPart={renderPart} onDone={() => { setDone(match.title); setOpen(null); }} />}
    </li>)}</ul>
    <p className="text-xs text-fg-subtle">Veo matches only. A Hudl match cannot go in from here yet: on Hudl film the app too often gives a moment to the wrong team.</p>
  </section>;
}

function Checking({ match, plan, jobs, renderPart, onDone }: { match: VeoMatch; plan: PlanWindow[]; jobs: Run[]; renderPart: RenderPart; onDone: () => void }) {
  const client = useQueryClient();
  const [swap, setSwap] = useState(false), [said, setSaid] = useState<{ team?: string; age_group?: string }>({});
  const ask: PublishAsk = { match_id: match.id, windows: plan, swap, ...said };
  const found = useQuery({ queryKey: ["publish-check", ask], queryFn: () => checkMatch(ask), retry: false, staleTime: Infinity, gcTime: 0 });
  const record = found.data?.record, ids = record?.windows.map(w => w.job_id) ?? [];
  const files = useQuery({ queryKey: ["publish-moments", ...ids], enabled: !!record, retry: false, staleTime: Infinity, queryFn: () => Promise.all(ids.map(async id => {
    const got = await fetch(`${BASE}/jobs/${id}/files/match_moments.json`, { credentials: "same-origin", cache: "no-store" }), value: unknown = got.ok ? await got.json() : null;
    return isMatchMoments(value) ? value : null; })) as Promise<(MatchMoments | null)[]> });
  const versions = useQuery({ queryKey: ["publish-versions", ...ids], enabled: !!record, retry: false, gcTime: 0, queryFn: () => Promise.all(ids.map(async id => {
    const got = await fetch(`${BASE}/jobs/${id}/library-analytics`, { credentials: "same-origin", cache: "no-store" });
    return got.ok ? await got.json() as LibraryVersion : null; })) });
  const reread = useCallback(() => { void versions.refetch(); }, [versions.refetch]);
  const publish = useMutation({ mutationFn: () => publishMatch(ask), onSuccess: async () => {
    onDone();
    for (const queryKey of [["analysed-records"], ["analysed-matches"], ["analysis-requests-all"]]) void client.invalidateQueries({ queryKey });
  } });
  // A part saved for the other side of a swap is as good as not saved until it has been worked out again.
  const current = useMemo(() => {
    if (!record || !files.data || !versions.data) return null;
    const stale = new Set(staleParts(record.windows.map((w, i) => ({ job_id: w.job_id, own_kit_index: w.own_kit_index, file: files.data[i], version: versions.data[i] }))));
    return versions.data.map((v, i) => stale.has(record.windows[i].job_id) ? null : v);
  }, [record, files.data, versions.data]);
  const app = useMemo(() => record && files.data && current?.every(Boolean) ? trialFrom(record, files.data, current) : null, [record, files.data, current]);
  if (found.error) return <p role="alert" className="text-sm text-danger">{found.error.message}</p>;
  if (!found.data || !record) return <p role="status" className="text-sm text-fg-muted">Checking the match.</p>;
  const checks: Checked[] = publishChecks(found.data, app, current ?? []);
  const held = checks.some(c => c.state === "stop" || c.state === "wait"), look = checks.some(c => c.state === "look");
  const noTeam = !match.team || !match.age_group || match.age_group === NO_AGE, teams = found.data.teams, seen = found.data.seen_by;
  return <div className="space-y-3">
    <ul aria-label="Checks" className="space-y-1.5 text-sm">{checks.map(c => <li key={c.key} className="flex gap-2"><span className="mt-0.5 shrink-0">{ICON[c.state]}</span><span>{c.text}</span></li>)}</ul>
    {noTeam && <form className="flex flex-wrap items-end gap-2 text-sm" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget);
      const team = String(f.get("team")).trim(), age_group = String(f.get("age")).trim().toUpperCase(); setSaid({ ...(team ? { team } : {}), ...(age_group ? { age_group } : {}) }); }}>
      <label>Our team<input name="team" required maxLength={80} list="publish-teams" defaultValue={said.team ?? match.team ?? ""} className="mt-1 block rounded-lg border border-line bg-ink-900 p-2" /></label>
      <datalist id="publish-teams">{teams.map(t => <option key={t} value={t} />)}</datalist>
      <label>Age group<input name="age" required pattern="[Uu]\d{1,2}" placeholder="U11" defaultValue={said.age_group ?? ""} className="mt-1 block w-24 rounded-lg border border-line bg-ink-900 p-2" /></label>
      <Button type="submit">Use these</Button></form>}
    {versions.data && <PartsRefresh key={String(swap)} record={record} selected="" versions={versions.data} onSaved={reread} renderPart={renderPart}
      canLoad={id => jobs.some(j => j.id === id && j.state === "complete")} idle="Every part is worked out for the library." />}
    <p className="text-xs text-fg-muted">{seen.length ? `It will also show for ${seen.join(", ")}, who ${seen.length > 1 ? "have" : "has"} the same Veo match.` : "Nobody else has this Veo match, so only you will see it."}</p>
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="primary" disabled={held || publish.isPending || found.isFetching} onClick={() => publish.mutate()}>{publish.isPending ? "Putting it in" : "Put it in the library"}</Button>
      <Button disabled={publish.isPending} onClick={() => setSwap(s => !s)}><ArrowLeftRight size={14} aria-hidden /> Swap the teams</Button>
      {look && !held && <span className="text-xs text-warn">Look at the marked lines first.</span>}</div>
    {publish.error && <p role="alert" className="text-sm text-danger">{publish.error.message}</p>}
  </div>;
}
