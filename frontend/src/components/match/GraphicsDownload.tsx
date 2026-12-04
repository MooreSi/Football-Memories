import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Clapperboard, X } from "lucide-react";
import { useEffect, useState } from "react";
import { hudlRequest, useDownloadIndex } from "../../api/hudl";
import { useHelperEnabled } from "../../api/hostedPermissions";
import { clubKey, resolveClub } from "../../lib/clubs";
import { trimCrest } from "../../lib/crestTrim";
import { canvasMeasure, crestDataUrl } from "../../lib/frameCapture";
import { type ExportInput, graphicsPayload, graphicsPlan, svgToPng } from "../../lib/graphicsExport";
import { Button } from "../ui/Button";

/* Spec 1050 (owner request 4 December 2026): "download an analysed match with all the graphics
 * on top". Beside Match graphics: the downloaded full match made again with the score bug, the
 * moment straps and saved drawings burned in, by the desktop helper. The new file is listed on
 * Downloaded; the downloaded match is only read. */

type ExportStatus = { state: "idle" | "running" | "done" | "error" | "cancelled"; match_id?: string; progress?: number; file?: string; error?: string | null };
/** The helper's proxies take 40 MB; a match's graphics are usually about 10. */
const MAX_BODY = 38_000_000;

/** The crest as a data URL for the export: the one on the score bug when it is showing, else
 *  fetched as the badge does; null draws the initials. */
async function crest(team: "own" | "opponent", name: string): Promise<string | null> {
  const shown = crestDataUrl(document.querySelector<HTMLImageElement>(`[data-bug-crest="${team}"] img`));
  if (shown) return shown;
  if (/^(?:us|home|away|opposition|opponent)$/i.test(name.trim())) return null;
  try {
    const resolved = resolveClub(name);
    const trimmed = await trimCrest(`/api/team-logo?name=${encodeURIComponent(clubKey(resolved) === clubKey(name) ? name : resolved)}`);
    if (!trimmed) return null;
    const img = new Image();
    await new Promise<void>((ok, fail) => { img.onload = () => ok(); img.onerror = () => fail(new Error("crest")); img.src = trimmed.url; });
    return crestDataUrl(img);
  } catch {
    return null;
  }
}

export function GraphicsDownload({ matchId, title, input }: { matchId: string; title: string; input: () => Omit<ExportInput, "crests" | "measure"> }) {
  const qc = useQueryClient();
  const enabled = useHelperEnabled("hudl");
  const index = useDownloadIndex();
  const downloaded = (index.data ?? []).some((e) => e.kind === "match" && (e.matches?.length ? e.matches : [e.match_id]).includes(matchId));
  const [drawing, setDrawing] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const status = useQuery<ExportStatus>({
    enabled, queryKey: ["graphics-export"], retry: false,
    queryFn: () => hudlRequest<ExportStatus>("/graphics/export"),
    refetchInterval: (q) => (q.state.data?.state === "running" ? 1500 : false),
  });
  const mine = status.data?.match_id === matchId ? status.data : undefined;
  const running = status.data?.state === "running";
  const made = mine?.state === "done" ? (index.data ?? []).find((e) => e.file === mine.file) : undefined;

  const start = async () => {
    setFailed(null);
    try {
      setDrawing("Drawing the graphics…");
      // The video's own length when the player knows it (the file is the same video).
      const shown = document.querySelector("video")?.duration;
      const base = { ...input() };
      if (shown && Number.isFinite(shown) && shown > 0) base.duration = shown;
      if (!(base.duration > 0)) throw new Error("The match's length is not known yet. Play the video, then try again.");
      const [ours, theirs] = await Promise.all([crest("own", base.ours), crest("opponent", base.theirs)]);
      const plan = graphicsPlan({ ...base, crests: { ours, theirs }, measure: canvasMeasure() ?? undefined });
      const payload = await graphicsPayload(plan, svgToPng, (done, total) => setDrawing(`Drawing the graphics… ${Math.round((done / total) * 100)}%`));
      const body = { match_id: matchId, title, ...payload };
      if (JSON.stringify(body).length > MAX_BODY) throw new Error("This match has too many graphics to send in one go.");
      setDrawing("Sending the graphics to the helper…");
      qc.setQueryData(["graphics-export"], await hudlRequest<ExportStatus>("/graphics/export", body));
    } catch (e) {
      setFailed(e instanceof Error ? e.message : "The video with graphics could not be started.");
    } finally {
      setDrawing(null);
    }
  };
  const cancel = async () => {
    await hudlRequest("/graphics/export/cancel", {}).catch(() => undefined);
    void qc.invalidateQueries({ queryKey: ["graphics-export"] });
  };
  // A finished copy is listed on Downloaded: fetch the list again to link it here.
  useEffect(() => { if (mine?.state === "done") void qc.invalidateQueries({ queryKey: ["hudl-download-index"] }); }, [mine?.state, mine?.file]);
  if (!enabled) return null;

  return <>
    <Button variant="ghost" aria-label="Download with graphics" disabled={!downloaded || running || drawing !== null} onClick={() => void start()}
      title={downloaded ? "Make a copy of the downloaded match with the score, the tagged moments and drawings on it" : "Download the full match first, then make a copy with the graphics on it"}>
      <Clapperboard size={15} /> <span className="hidden md:inline">Download with graphics</span>
    </Button>
    {!downloaded && !index.isPending && <span className="text-xs text-fg-subtle">Download the full match to make a copy with graphics</span>}
    {drawing && <span role="status" className="text-xs text-fg-muted">{drawing}</span>}
    {running && <span role="status" className="flex items-center gap-1 text-xs text-fg-muted">
      {mine ? "Making the video with graphics" : "Making a video with graphics for another match"} {Math.round((status.data?.progress ?? 0) * 100)}%
      {mine && <button type="button" aria-label="Stop making the video with graphics" onClick={() => void cancel()} className="grid size-6 place-items-center rounded-full hover:bg-white/10"><X size={13} /></button>}
    </span>}
    {mine?.state === "done" && <span role="status" className="text-xs text-fg-muted">Video with graphics saved{made ? <> · <a className="text-accent underline" href={made.url} download>Open it</a></> : null} · listed on Downloaded</span>}
    {(failed || mine?.state === "error") && <span role="alert" className="text-xs text-danger">{failed ?? mine?.error}</span>}
  </>;
}
