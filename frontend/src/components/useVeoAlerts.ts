import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef } from "react";
import { useTrialMatches } from "../api/analysedMatches";
import { api } from "../api/client";
import { useVeoLibrary } from "../api/veo";
import { connectionShown } from "../lib/connections";
import { momentsIn } from "../lib/namedPlayer";
import { usePrimaryPlayerName } from "../lib/usePrimaryPlayerName";
import { useVeoOnly } from "../lib/useVeoOnly";
import { type VeoAlert, veoAlerts, veoSnapshot } from "../lib/veoAlerts";
import { useSaveVeoAlertsSeen, useVeoAlertsSeen } from "../lib/viewerState";
import { useNamedNumbers } from "./player/useNamedNumbers";
import { useSavedInFull } from "./veo/useVeoSaving";

/** Spec 1930: the bell's Veo half. `ready` is false in a library that shows no Veo matches, or while they are read. */
export function useVeoAlerts(): { ready: boolean; alerts: VeoAlert[]; markRead: () => void } {
  const shown = connectionShown("veo"), library = useVeoLibrary(), trials = useTrialMatches(), seen = useVeoAlertsSeen(shown), save = useSaveVeoAlertsSeen(), saved = useSavedInFull();
  const client = useQueryClient(), { name } = usePrimaryPlayerName(), id = useQuery({ queryKey: ["preferences"], queryFn: api.preferences, retry: false }).data?.primary_player_id ?? undefined;
  // With Hudl too, the player's moments are Hudl's tags and the other half of the bell counts them.
  const { veoOnly } = useVeoOnly(), only = shown && veoOnly, { rows } = useNamedNumbers(only ? name ?? "" : "", true);
  const counts = useQuery({ queryKey: ["analysed-seen", id], queryFn: () => api.analysedSeen(id!), enabled: only && id !== undefined && rows.length > 0, retry: false }).data?.counts;
  const analysed = useMemo(() => (trials.data ?? []).map(t => ({ id: t.id, record: t.record.id, title: t.title })), [trials.data]);
  // A match whose moments were never counted for this player is not news: naming the player in it is what made them.
  const moments = rows.flatMap(({ match, line }) => { const more = momentsIn(line) - (counts?.[match.id] ?? Infinity);
    return more > 0 ? [{ id: match.id, record: match.record.id, title: match.title, count: more }] : []; });
  const ready = shown && library.isSuccess && seen.isSuccess && !trials.isLoading, now = { matches: library.data ?? [], saved, analysed, moments, now: Date.now() }, started = useRef(false);
  const mutate = save.mutate;
  useEffect(() => {
    if (!ready || seen.data !== null || started.current || !(library.data?.length || analysed.length)) return;
    started.current = true;
    mutate({ ...veoSnapshot({ matches: library.data ?? [], saved: null, analysed, moments: [], now: 0 }, null) });
  }, [ready, seen.data, library.data, analysed, mutate]);
  return { ready, alerts: ready ? veoAlerts(seen.data ?? null, now) : [], markRead: () => {
    save.mutate(veoSnapshot(now, seen.data ?? null));
    if (id !== undefined && moments.length) void api.saveAnalysedSeen(id, Object.fromEntries(rows.map(r => [r.match.id, momentsIn(r.line)]))).then(d => client.setQueryData(["analysed-seen", id], d), () => undefined);
  } };
}
