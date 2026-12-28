import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "../../ui/Button";
import { BASE } from "../useLabData";
import { doingNow, outcome, unseen, type ReaderVersion, type Score, type ShirtReaderState } from "./readerState";
import { send } from "./trainingApi";

const URL = "/training/shirt-reader";
const score = (s: Score) => `${s.right.toLocaleString()} right, ${s.wrong.toLocaleString()} wrong`;
const when = (at: string | null) => at ? new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "";

/** `null`: not this account's to see (it reads every library's matches, so it is the admin's), or a gateway without it. */
async function load(): Promise<ShirtReaderState | null> {
  const response = await fetch(BASE + URL, { credentials: "same-origin", cache: "no-store" });
  if (response.status === 403 || response.status === 404) return null;
  if (!response.ok) throw new Error("The shirt reader could not be loaded.");
  return await response.json() as ShirtReaderState;
}

/** App spec 1880: the shirt number reader learns from each new match, and is replaced only by one that did better. */
export function ShirtReader() {
  const cache = useQueryClient();
  const query = useQuery({ queryKey: ["shirt-reader"], queryFn: load, retry: false,
    refetchInterval: q => q.state.data ? (q.state.data.doing === "teaching" || q.state.data.doing === "collecting" || q.state.data.asked ? 5000 : 30_000) : false });
  const ask = useMutation({ mutationFn: ([path, body]: [string, unknown]) => send("POST", `${URL}/${path}`, body, "That could not be sent. Reload the page and try again."),
    // The worker takes a request within a few seconds when it is free.
    onSuccess: () => { void cache.invalidateQueries({ queryKey: ["shirt-reader"] }); setTimeout(() => void cache.invalidateQueries({ queryKey: ["shirt-reader"] }), 4000); } });
  const s = query.data;
  if (query.isError) return <p className="panel p-4 text-sm text-fg-muted">{query.error.message}</p>;
  if (!s) return null;
  const busy = s.doing === "teaching" || s.asked, current = s.versions.find(v => v.id === s.in_use), learnt = s.matches.filter(m => m.pictures > 0);
  return <section className="panel space-y-3 p-4" aria-label="Shirt reader">
    <div className="flex items-start justify-between gap-4">
      <div>
        <h2 className="font-semibold">Shirt reader</h2>
        <p className="mt-1 text-sm text-fg-muted">Reads the numbers on your players' shirts. After each analysed match it learns from the players it was sure of and from the numbers you corrected. A new version is used only if it reads more numbers with no more mistakes on pictures it has never seen.</p>
      </div>
      {s.ready && <button type="button" role="switch" aria-checked={s.auto} aria-label="Learn after each match" disabled={ask.isPending} onClick={() => ask.mutate(["auto", { on: !s.auto }])}
        className={`relative mt-1 inline-flex h-7 w-12 shrink-0 items-center rounded-full border border-line transition-colors ${s.auto ? "bg-accent" : "bg-ink-900"} disabled:cursor-not-allowed disabled:opacity-50`}>
        <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${s.auto ? "translate-x-6" : "translate-x-1"}`} /></button>}
    </div>
    {!s.ready ? <p className="text-sm text-fg-muted">Not set up on this computer yet.</p> : <>
      <p className="text-sm" role="status">{doingNow(s)}{s.last_failed && !busy && <span className="text-warn"> The last try did not finish; the reader in use was not changed.</span>}</p>
      {ask.error && <p role="alert" className="text-sm text-warn">{ask.error.message}</p>}
      <Button disabled={busy || ask.isPending || learnt.length < 2} onClick={() => ask.mutate(["teach", {}])}>Teach it now</Button>
      {learnt.length < 2 && <p className="text-xs text-fg-muted">It needs examples from two matches: one to learn from and one to be tested on.</p>}
      <div className="overflow-x-auto"><table className="w-full text-sm" aria-label="Shirt reader versions">
        <thead className="text-left text-xs text-fg-muted"><tr><th className="py-1 pr-3 font-normal">Version</th><th className="pr-3 font-normal">Before</th><th className="pr-3 font-normal">This version</th><th className="pr-3 font-normal">Result</th><th className="font-normal"><span className="sr-only">Use</span></th></tr></thead>
        <tbody>{s.versions.map(v => <Row key={v.id} v={v} used={v.id === s.in_use} disabled={ask.isPending || busy} onUse={() => ask.mutate(["use", { version: v.id }])} />)}</tbody>
      </table></div>
      {current && <p className="text-xs text-fg-muted">Before and This version are readings of the same unseen pictures. A different version reads matches analysed from then on; earlier matches keep their numbers.</p>}
      {!!s.matches.length && <details className="text-sm"><summary className="cursor-pointer">Examples from {learnt.length} {learnt.length === 1 ? "match" : "matches"}</summary>
        <ul className="mt-2 space-y-1" aria-label="Examples from each match">{s.matches.map((m, i) => <li key={i} className="flex flex-wrap justify-between gap-x-4 border-t border-line pt-1">
          <span>{m.title ?? "A match"}</span><span className="tabular-nums text-fg-muted">{m.state === "failed" ? "Could not be read; it is tried again" : m.pictures ? `${m.pictures.toLocaleString()} pictures of ${m.shirts} shirts${m.yours ? `, ${m.yours.toLocaleString()} from your corrections` : ""}` : "No shirts read surely enough"}</span></li>)}</ul></details>}
    </>}
  </section>;
}

function Row({ v, used, disabled, onUse }: { v: ReaderVersion; used: boolean; disabled: boolean; onUse: () => void }) {
  const exam = unseen(v);
  return <tr className="border-t border-line align-top [&>td]:py-1.5">
    <td className="pr-3">{when(v.made_at)}</td>
    <td className="pr-3 tabular-nums">{exam ? score(exam.live) : "-"}</td><td className="pr-3 tabular-nums">{exam ? score(exam.new) : "-"}</td>
    <td className="pr-3">{outcome(v)}</td>
    <td className="text-right">{used ? <strong className="text-accent">In use</strong> : <button type="button" className="text-accent hover:underline disabled:opacity-40" disabled={disabled} onClick={onUse}>Use this one</button>}</td>
  </tr>;
}
