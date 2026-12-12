import { useMemo } from "react";
import { useHudlLibrary } from "../../api/hudl";
import { useHomeClub } from "../../lib/useHomeClub";
import { hudlWindowTags, type HudlRun } from "./hudlTags";

/** One row of the lab's sample catalogue. A Hudl clip's row names the Hudl match it was cut from. */
export type LabSample = { id: string; label: string; duration_s: number; source_offset_s: number; hudl_match_id?: string; veo_match_id?: string };

/** Hudl's tags for a run made from a Hudl match: undefined for any other run. `sample` is the run's
 *  catalogue row (undefined while the catalogue loads, null when it has none). The tags come from the
 *  Hudl library this computer's helper serves; when they cannot be read the note says why. */
export function useHudlRun(job: { sample_id?: string; summary?: { source_offset_s?: number } }, sample: LabSample | null | undefined): HudlRun | undefined {
  const fromHudl = !!job.sample_id?.startsWith("hudl-");
  const library = useHudlLibrary();
  const club = useHomeClub();
  const matchId = sample?.hudl_match_id;
  const match = useMemo(() => (matchId ? library.data?.find(m => m.id === matchId) : undefined), [library.data, matchId]);
  const offset = sample?.source_offset_s ?? job.summary?.source_offset_s ?? 0, duration = sample?.duration_s ?? 0;
  const tags = useMemo(() => (match?.moments?.length ? hudlWindowTags(match.moments, club, offset, duration) : null), [match, club, offset, duration]);
  if (!fromHudl) return undefined;
  if (sample === undefined) return { tags: null, note: null };
  if (!matchId) return { tags: null, note: "This run does not record which Hudl match it came from, so Hudl's tags cannot be shown beside it." };
  if (!library.data) return { tags: null, note: library.isFetching ? "Loading Hudl's tags." : "Hudl's tags are not available: the Hudl helper is not answering on this computer." };
  if (!match) return { tags: null, note: "Hudl's tags are not available: this match is not in the Hudl library on this computer." };
  if (!tags) return { tags: null, note: "This computer has no Hudl tags stored for this match yet. Open the match under Hudl matches to load them." };
  return { tags, note: tags.length ? null : "Hudl has no tags in these minutes of the match." };
}
