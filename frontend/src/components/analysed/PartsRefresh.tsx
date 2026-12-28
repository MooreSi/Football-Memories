import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { Button } from "../ui/Button";
import type { AnalysedRecord } from "../../api/analysedMatches";
import { isMatchMoments, type MatchMoments } from "../videoLab/matchMoments";
import { asReview, putReview, useLabBase } from "../videoLab/useLabData";
import { carryInto, changedSettings, viewKey, type MatchSettings, type SettingKey } from "./matchSettings";
import { matchKits, type LibraryVersion, type SaveState } from "./libraryVersion";
import { staleParts } from "./matchSides";

/* Spec 1290 (owner, 14 December 2026): "if they are changed on any part need to carry over to all
 * parts and then update to the main library without having to re-run the analysis". While a part of
 * a library match is open in the Lab, the other parts' library versions are brought up to date here,
 * one at a time, by a hidden Workspace (`renderPart`) that works out the part's analytics exactly as
 * the open Lab would and saves them. A part is refreshed when its stored version used a side your
 * labels no longer give (staleParts), when the labels in the open part change what it teaches, or
 * on "Update every part". Nothing is analysed again. */

/** How long one part may take to load and save before the next one is tried. */
const NAMES: Record<SettingKey, string> = { pitch_size: "The pitch size", match_names: "Player names", outline: "The whole-pitch outline" };
const describe = (keys: SettingKey[]) => {
  const words = keys.map((k, i) => i ? NAMES[k].replace(/^The /, "the ").replace(/^Player/, "player") : NAMES[k]);
  return words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}` : words[0];
};

export const PART_TIMEOUT_MS = 4 * 60_000;

export type PartPublished = { ownKitIndex: 0 | 1 | null; taught: ReturnType<typeof matchKits> };
type Result = "updated" | "current" | "failed";

export function PartsRefresh({ record, selected, versions, onSaved, renderPart, canLoad = () => true, settings, panoramaOf = () => null, idle }: {
  record: AnalysedRecord; selected: string;
  /** The open part's match-wide settings as they stand; a change is carried to every other part. */
  settings?: MatchSettings;
  /** A part's own whole-pitch id (its Veo panorama), for an outline carried there. */
  panoramaOf?: (jobId: string) => string | null;
  /** Whether a part's run can be loaded here (it is in the Lab's run list). */
  canLoad?: (jobId: string) => boolean;
  /** What it says when there is nothing to do (spec 2000: a match not in the library yet). */
  idle?: string;
  /** Every part's stored library version, in record order (null when none). */
  versions: (LibraryVersion | null)[] | undefined;
  /** A part was saved: read the versions again. */
  onSaved: () => void;
  renderPart: (jobId: string, published: PartPublished, onState: (state: SaveState) => void) => ReactNode;
}) {
  const base = useLabBase();
  const ids = record.windows.map(w => w.job_id);
  const files = useQuery({
    queryKey: ["video-lab-part-moments", base, ...ids], retry: false, staleTime: Infinity,
    queryFn: () => Promise.all(ids.map(async id => {
      try {
        const got = await fetch(`${base}/jobs/${id}/files/match_moments.json`, { credentials: "same-origin", cache: "no-store" });
        const value: unknown = got.ok ? await got.json() : null;
        return isMatchMoments(value) ? value : null;
      } catch { return null; }
    })) as Promise<(MatchMoments | null)[]>,
  });
  const [queue, setQueue] = useState<string[]>([]);
  const [results, setResults] = useState<Record<string, Result>>({});
  // A part is queued once for what the other parts taught; it comes back only when that changes.
  const tried = useRef(new Set<string>());
  const withIds = useMemo(() => versions?.map((v, i) => v ? { ...v, job_id: v.job_id ?? ids[i] } : null), [versions, ids.join()]);
  const taughtKey = (id: string) => JSON.stringify(withIds ? matchKits(withIds, id) : []);
  const enqueue = useCallback((parts: string[], force = false) => {
    const fresh = parts.filter(id => id !== selected && canLoad(id) && (force || !tried.current.has(`${id}|${taughtKey(id)}`)));
    if (!fresh.length) return;
    for (const id of fresh) tried.current.add(`${id}|${taughtKey(id)}`);
    setQueue(q => [...q, ...fresh.filter(id => !q.includes(id))]);
  }, [selected, withIds, canLoad]);

  // Parts whose stored side is not the side your labels give.
  useEffect(() => {
    if (!withIds || !files.data) return;
    enqueue(staleParts(record.windows.map((w, i) => ({ job_id: w.job_id, own_kit_index: w.own_kit_index, file: files.data[i], version: withIds[i] }))));
  }, [withIds, files.data, enqueue]);

  // The open part taught something new: every other part learns it.
  const openIndex = ids.indexOf(selected);
  const openKits = JSON.stringify(withIds?.[openIndex]?.kits ?? null);
  const seenOpen = useRef<{ part: string; kits: string } | null>(null);
  useEffect(() => {
    if (!withIds) return;
    const before = seenOpen.current;
    seenOpen.current = { part: selected, kits: openKits };
    if (before && before.part === selected && before.kits !== openKits) enqueue(ids);
  }, [selected, openKits, withIds, enqueue]);

  // Spec 1290 stage 2: a match-wide setting changed in the open part goes into every other part's own
  // review (revisioned, the server's own checks), and those parts' library versions are worked out again.
  const [carried, setCarried] = useState<string | null>(null);
  const baseline = useRef<{ part: string; settings: MatchSettings } | null>(null);
  useEffect(() => {
    if (!settings) return;
    const before = baseline.current;
    baseline.current = { part: selected, settings };
    if (!before || before.part !== selected) return;
    const keys = changedSettings(before.settings, settings);
    if (!keys.length) return;
    let live = true;
    void carry(keys, settings).then(({ done, failed, skipped }) => {
      if (!live) return;
      const what = describe(keys);
      setCarried([
        done.length ? `${what} carried to part ${done.map(part).join(", ")}.` : "",
        skipped.length ? `The outline was not carried to part ${skipped.map(part).join(", ")}: Veo's whole-pitch view is not the same there.` : "",
        failed.length ? `Part ${failed.map(part).join(", ")} could not be changed; open it to set it there.` : "",
      ].filter(Boolean).join(" ") || `${what}: the other parts already match.`);
      enqueue(done, true);
    });
    return () => { live = false; };
  }, [settings, selected]);
  async function carry(keys: SettingKey[], from: MatchSettings) {
    const done: string[] = [], failed: string[] = [], skipped: string[] = [];
    for (const id of ids.filter(i => i !== selected && canLoad(i))) {
      try {
        let view: string | null = null;
        if (keys.includes("outline")) {
          const got = await fetch(`${base}/jobs/${id}/files/veo_geometry.json`, { credentials: "same-origin", cache: "no-store" });
          view = got.ok ? viewKey(((await got.json()) as { view?: Parameters<typeof viewKey>[0] }).view) : null;
          if (view !== from.view || !panoramaOf(id)) skipped.push(id);
        }
        // Read it fresh and save on that revision; one more try if it changed in between.
        for (let attempt = 0; ; attempt++) {
          const got = await fetch(`${base}/jobs/${id}/review`, { credentials: "same-origin", cache: "no-store" });
          if (!got.ok) throw new Error(String(got.status));
          const next = carryInto(asReview(await got.json()), from, keys, view, panoramaOf(id));
          if (!next) break;
          try { await putReview(id, next); done.push(id); break; } catch (e) { if (attempt) throw e; }
        }
      } catch { failed.push(id); }
    }
    return { done, failed, skipped: skipped.filter(id => !failed.includes(id)) };
  }

  const current = queue[0] ?? null;
  const finish = useCallback((id: string, result: Result) => {
    setResults(r => ({ ...r, [id]: result }));
    setQueue(q => q[0] === id ? q.slice(1) : q);
    if (result === "updated") onSaved();
  }, [onSaved]);
  const onState = useCallback((state: SaveState) => {
    if (!current) return;
    if (state === "saved") finish(current, "updated");
    else if (state === "current") finish(current, "current");
    else if (state === "error") finish(current, "failed");
  }, [current, finish]);
  useEffect(() => {
    if (!current) return;
    const timer = window.setTimeout(() => finish(current, "failed"), PART_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [current, finish]);

  const part = (id: string) => ids.indexOf(id) + 1;
  const win = record.windows.find(w => w.job_id === current);
  const failed = Object.entries(results).filter(([, r]) => r === "failed").map(([id]) => part(id));
  const updated = Object.values(results).filter(r => r === "updated").length;
  const status = current
    ? `Bringing the other parts up to date in the library: part ${part(current)}${queue.length > 1 ? ` (${queue.length - 1} more after it)` : ""}. Nothing is analysed again.`
    : failed.length ? `Part ${failed.join(", ")} could not be brought up to date in the library. Open it, or try again.`
    : updated && !idle ? `The other parts are up to date in the library (${updated} updated with your changes).`
    : idle ?? "Changes you save in one part (which team is which, referee, keepers) reach every part and the library.";
  return <div className="flex flex-wrap items-center gap-2 text-xs">
    {carried && <p role="status" aria-label="Carried to the other parts" className="w-full text-fg-muted">{carried}</p>}
    <p role="status" aria-label="Other parts in the library" className={failed.length && !current ? "text-warn" : "text-fg-subtle"}>{status}</p>
    <Button className="px-2 py-1 text-xs" disabled={!!current || !withIds} onClick={() => { setResults({}); enqueue(ids, true); }}
      title="Work out every other part again from your labels and save it to the library"><RefreshCw size={13} aria-hidden /> Update every part</Button>
    {current && win && withIds && <div hidden aria-hidden key={current}>
      {renderPart(current, { ownKitIndex: win.own_kit_index, taught: matchKits(withIds, current) }, onState)}</div>}
  </div>;
}
