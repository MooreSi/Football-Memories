import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { downloadState, useDownloadIndex } from "../../api/hudl";
import { useVeoLibrary, useVeoStatus, type VeoMatch, veoRequest } from "../../api/veo";
import { connectionShown } from "../../lib/connections";
import { useVeoTeam } from "../../lib/useHomeTeams";
import { nextToSave } from "../../lib/veoAlerts";
import { veoClubNames, veoClubOf } from "../../lib/veoClubs";
import { useNoteVeoTried, useVeoSavingChoice } from "../../lib/viewerState";

const LOOK_MS = 60_000;

/** The matches saved in full, or null while that is not known: nothing is called unsaved on a guess. */
export function useSavedInFull(): ReadonlySet<string> | null {
  const index = useDownloadIndex().data;
  return useMemo(() => Array.isArray(index) ? new Set([...downloadState(index)].filter(([, s]) => s.match).map(([id]) => id)) : null, [index]);
}

/** Which team a match is, as this library's Veo titles name it. */
export function useVeoSavingTeam(): (match: VeoMatch) => string | null {
  const library = useVeoLibrary().data, team = useVeoTeam();
  return useMemo(() => {
    const known = veoClubNames(library ?? [], team);
    return match => { const club = veoClubOf(match, known); return club === "Other" ? null : club; };
  }, [library, team]);
}

/** Spec 1930: a chosen team's match is downloaded before Veo deletes it, while the app is open and Veo has nothing else to
 *  do. It is the Download full match button's own action. Not on a match page or in Clips, where it would stop the video. */
export function useVeoSaving() {
  const shown = connectionShown("veo"), choice = useVeoSavingChoice(shown).data, on = !!choice?.on;
  const status = useVeoStatus(shown).data, matches = useVeoLibrary().data, saved = useSavedInFull(), teamOf = useVeoSavingTeam();
  const note = useNoteVeoTried(), qc = useQueryClient(), { pathname } = useLocation(), starting = useRef(false), [look, setLook] = useState(0);
  useEffect(() => {
    if (!on) return;
    const timer = setInterval(() => setLook(n => n + 1), LOOK_MS);
    return () => clearInterval(timer);
  }, [on]);
  useEffect(() => {
    if (!choice || !status || status.busy || !(status.configured || status.shared) || !matches || starting.current || /^\/(veo|clips|analysed|video-lab)(\/|$)/.test(pathname)) return;
    const now = Date.now(), match = nextToSave(choice, { matches, saved, now }, teamOf);
    if (!match) return;
    starting.current = true;
    void note(match.id, now).then(() => veoRequest("/action", { action: "download", match_id: match.id }))
      .then(() => qc.invalidateQueries({ queryKey: ["veo-account"] })).catch(() => undefined).finally(() => { starting.current = false; });
  }, [choice, status, matches, saved, teamOf, pathname, note, qc, look]);
}
