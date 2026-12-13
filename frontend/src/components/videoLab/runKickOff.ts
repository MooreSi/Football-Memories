import { useMemo } from "react";
import { useHudlLibrary, type HudlMoment } from "../../api/hudl";
import { useVeoLibrary } from "../../api/veo";
import { hudlPeriods, kickOffOf, veoPeriods } from "../../lib/broadcast";
import type { LabSample } from "./useHudlRun";

/* Owner rule 13 December 2026: analytics start at kick-off (docs/system/rules/90-kick-off.md).
 * A Lab run is a window of a match starting `offset` seconds in, so the match's kick-off in the
 * run's own time is the match's less the offset; negative when the run starts after it. */

type HudlSide = { moments?: Pick<HudlMoment, "category" | "time_s" | "duration_s">[] };
type VeoSide = { halves?: number[][] | null; team_data?: { events?: { type: string; time_s: number }[] } | null };

/** Kick-off in the run's time, from the Hudl or Veo match it was cut from; null when not known. */
export function runKickOff(match: { hudl?: HudlSide; veo?: VeoSide }, offset: number): number | null {
  const kick = match.hudl ? kickOffOf(hudlPeriods(match.hudl.moments ?? []))
    : match.veo ? kickOffOf(veoPeriods(match.veo.halves, match.veo.team_data?.events)) : null;
  return kick === null ? null : kick - offset;
}

/** The run's kick-off from the libraries this computer's helper serves (already loaded by the Lab). */
export function useRunKickOff(job: { summary?: { source_offset_s?: number } }, sample: LabSample | null | undefined): number | null {
  const hudl = useHudlLibrary(), veo = useVeoLibrary();
  const hudlMatch = sample?.hudl_match_id ? hudl.data?.find(m => m.id === sample.hudl_match_id) : undefined;
  const veoMatch = sample?.veo_match_id ? veo.data?.find(m => m.id === sample.veo_match_id) : undefined;
  const offset = sample?.source_offset_s ?? job.summary?.source_offset_s ?? 0;
  return useMemo(() => runKickOff({ hudl: hudlMatch, veo: veoMatch }, offset), [hudlMatch, veoMatch, offset]);
}
