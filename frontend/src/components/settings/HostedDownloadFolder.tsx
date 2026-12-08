import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Download, HardDrive, Network, TriangleAlert } from "lucide-react";
import { type DownloadFolderInfo, hudlRequest, useDownloadFolder } from "../../api/hudl";
import { formatBytes } from "../../lib/format";
import { Button } from "../ui/Button";
import { Spinner } from "../ui/Spinner";

/** Spec 1170 (owner request 2026-12-08): a hosted library whose gateway mounted the owner's
 *  network share can save new downloads there instead of in the library's own storage.
 *  Files already downloaded stay where they are. Libraries without a share show nothing. */
export function HostedDownloadFolder() {
  const q = useDownloadFolder();
  const qc = useQueryClient();
  const folder = useMutation({
    mutationFn: (action: "share" | "reset") => hudlRequest<DownloadFolderInfo>("/downloads/folder", { action }),
    onSuccess: (data) => {
      qc.setQueryData(["hudl-downloads"], data);
      void qc.invalidateQueries({ queryKey: ["hudl-download-index"] });
    },
  });
  if (q.isPending) return null;
  if (q.isError || !q.data.share) return null;
  const { share, files } = q.data;
  const onShare = share.in_use;

  return (
    <section aria-label="Downloaded files" className="panel space-y-4 p-5">
      <div className="flex flex-wrap items-start gap-3">
        <span className="grid size-11 place-items-center rounded-xl bg-ink-800 text-accent"><Download size={20} aria-hidden /></span>
        <div className="mr-auto min-w-0">
          <h2 className="font-semibold">Downloaded files</h2>
          <p className="text-sm text-fg-muted">
            Where full matches, moments and highlight reels from Hudl and Veo are saved. Files you have already
            downloaded stay where they are. Video Lab keeps its own files on this server.
          </p>
        </div>
      </div>
      {(q.data.saved_unavailable || !share.available) && (
        <p role="alert" className="flex gap-2 text-sm text-warn">
          <TriangleAlert size={15} className="mt-0.5 shrink-0" aria-hidden />
          The network share is not reachable, so new downloads go to library storage. Check it is mounted on the
          server ({share.label}), then reload.
        </p>
      )}
      <div className="tile flex flex-wrap items-center gap-3 p-4">
        <span className="text-accent">{onShare ? <Network size={18} aria-hidden /> : <HardDrive size={18} aria-hidden />}</span>
        <div className="mr-auto min-w-0">
          <p className="font-medium">{onShare ? "Network share" : "Library storage"}</p>
          <p className="font-mono text-xs break-all text-fg-subtle">{onShare ? share.label : "Inside this library, counted against its storage limit"}</p>
          {q.data.free_bytes != null && <p className="mt-1 text-xs text-fg-subtle">{formatBytes(q.data.free_bytes)} free</p>}
        </div>
        {onShare ? (
          <Button variant="ghost" disabled={folder.isPending} onClick={() => folder.mutate("reset")}><HardDrive size={14} aria-hidden /> Use library storage</Button>
        ) : (
          <Button disabled={folder.isPending || !share.available} onClick={() => folder.mutate("share")}><Network size={14} aria-hidden /> Save to network share</Button>
        )}
      </div>
      {folder.isPending && <Spinner label="Changing where downloads are saved" />}
      {folder.error && <p role="alert" className="text-sm text-danger">{(folder.error as Error).message}</p>}
      {files.length === 0 ? <p className="text-sm text-fg-muted">No downloaded files in this folder.</p> : (
        <ul className="divide-y divide-white/5 text-sm">
          {files.map((f) => (
            <li key={f.name} aria-label={f.name} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
              <span className="mr-auto min-w-0 break-all">{f.name}</span>
              <span className="text-xs text-fg-subtle tabular-nums">{new Date(f.modified * 1000).toLocaleDateString()}</span>
              <span className="w-20 text-right text-xs text-fg-muted tabular-nums">{formatBytes(f.size)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
