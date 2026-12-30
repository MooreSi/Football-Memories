import { useQuery } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";
import { formatBytes } from "../../lib/format";
import { FILL_CLASS } from "../match/statsUi";
import { Spinner } from "../ui/Spinner";

/** Disk space on both Macs (spec 2270), as the analysis worker measures it every ten minutes. */
type Disk = { free_bytes: number; total_bytes: number; low: boolean };
type Storage = {
  checked_at: number | null; mini?: Disk | null; macbook?: Disk | null; films_bytes?: number | null;
  runs?: number | null; runs_bytes?: number | null; published_bytes?: number | null;
  archived_runs?: number | null; archived_bytes?: number | null; freed_bytes?: number | null; waiting?: string | null;
};
const MACS = [["mini", "Mac mini"], ["macbook", "MacBook Pro"]] as const;
const WAITING: Record<string, string> = {
  away: "Finished runs move when the MacBook is connected.",
  busy: "Finished runs move when no analysis is waiting.",
  full: "Finished runs stay on the Mac mini: the MacBook does not have enough free space.",
  failed: "A finished run could not be moved to the MacBook. It is still on the Mac mini and is tried again every hour.",
};

function useMacStorage(enabled = true) {
  return useQuery<Storage>({ queryKey: ["mac-storage"], enabled, retry: false, refetchInterval: 60_000,
    queryFn: async () => {
      const r = await fetch("/_admin/api/video-nodes/storage", { credentials: "same-origin", cache: "no-store" });
      if (!r.ok) throw new Error("Storage could not be read.");
      return await r.json() as Storage;
    },
  });
}

function Warnings({ data }: { data: Storage }) {
  return MACS.filter(([id]) => data[id]?.low).map(([id, name]) => <p key={id} role="alert" className="flex gap-2 text-sm text-warn">
    <TriangleAlert size={15} className="mt-0.5 shrink-0" aria-hidden />
    The {name} has {formatBytes(data[id]!.free_bytes)} free. A whole match needs about 20 GB to analyse.
  </p>);
}

/** Video Lab: nothing at all unless a Mac is low on space. */
export function LowSpaceWarning({ admin }: { admin: boolean }) {
  const { data } = useMacStorage(admin);
  if (!admin || !data?.checked_at || !MACS.some(([id]) => data[id]?.low)) return null;
  return <div className="space-y-1 rounded-xl border border-warn/40 p-3"><Warnings data={data} /></div>;
}

function Free({ name, disk }: { name: string; disk?: Disk | null }) {
  const used = disk ? 1 - disk.free_bytes / disk.total_bytes : 0;
  return <div role="group" aria-label={name} className="rounded-xl border border-line p-3">
    <p className="text-sm font-medium">{name}</p>
    {!disk ? <p className="mt-1 text-xs text-fg-muted">Not connected</p> : <>
      <div className="mt-1 mb-1 flex justify-between text-xs text-fg-muted"><span>{formatBytes(disk.free_bytes)} free</span><span>{formatBytes(disk.total_bytes)} disk</span></div>
      <div className="h-2 overflow-hidden rounded-full bg-white/10">
        <div className={`h-full rounded-full ${disk.low ? "bg-warn" : FILL_CLASS}`} style={{ width: `${Math.round(used * 100)}%` }} />
      </div>
    </>}
  </div>;
}

/** Advanced settings, admin only. Reference 01 panels. */
export function MacStorage() {
  const storage = useMacStorage();
  const { data } = storage;
  const rows: [string, number | null | undefined][] = data?.checked_at ? [
    ["Match films, kept for analysing again", data.films_bytes],
    [`Finished runs on the Mac mini (${data.runs ?? 0})`, data.runs_bytes],
    [`Finished runs on the MacBook (${data.archived_runs ?? 0})`, data.archived_bytes],
    ["Videos of published matches", data.published_bytes],
    ["Removed after analysis so far", data.freed_bytes],
  ] : [];
  return <div className="space-y-4 border-t border-line pt-4">
    <h3 className="font-semibold">Storage on both Macs</h3>
    <p className="text-sm text-fg-muted">After a match is analysed its working files are removed, and finished runs move to the MacBook after two days. Match films, results, labels and published matches are never removed.</p>
    {storage.isPending ? <Spinner label="Reading storage" /> : storage.isError ? <p className="text-sm text-danger">{storage.error.message}</p>
      : !data?.checked_at ? <p className="text-sm text-fg-muted">Storage has not been measured in the last two hours. Check the analysis worker is running.</p> : <>
        <Warnings data={data} />
        <div className="grid gap-3 sm:grid-cols-2">{MACS.map(([id, name]) => <Free key={id} name={name} disk={data[id]} />)}</div>
        <dl className="space-y-1 text-sm">{rows.map(([label, bytes]) => bytes == null ? null : <div key={label} className="flex justify-between gap-4">
          <dt className="text-fg-muted">{label}</dt><dd className="shrink-0">{formatBytes(bytes)}</dd></div>)}</dl>
        {data.waiting && WAITING[data.waiting] && <p className="text-xs text-fg-muted">{WAITING[data.waiting]}</p>}
      </>}
  </div>;
}
