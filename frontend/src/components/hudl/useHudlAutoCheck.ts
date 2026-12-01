import { useLocation } from "react-router-dom";
import { useArchiveFilters } from "../../lib/archiveFilters";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { hudlAgeGroups, hudlRequest, useHudlLibrary, useHudlStatus } from "../../api/hudl";
import { autoCheck } from "../../lib/hudlAutoCheck";
import { useReturns } from "../../lib/veoAutoCheck";

/** Owner request (2026-11-10): opening the app records tag metadata for any match that has
 *  none. Owner decision 012 (2026-11-20): with no age group saved, every match's tags are
 *  indexed. Owner request 2026-12-01: it no longer checks Hudl for new matches (on opening
 *  or coming back), because automatic refreshes caused Hudl account restrictions; families
 *  press Refresh. */
export function useHudlAutoCheck() {
  const status = useHudlStatus();
  const library = useHudlLibrary();
  const qc = useQueryClient();
  const {age}=useArchiveFilters();
  const {pathname}=useLocation();
  const returns = useReturns();
  const done = useRef<string|null>(null);
  useEffect(() => {
    if (!status.data || !library.isFetched || pathname.startsWith("/hudl/") || pathname.startsWith("/clips")) return;
    const changedScope = status.data.syncing && status.data.tag_age_group !== age;
    if ((!changedScope && done.current===`${age}/${returns}`) || (status.data.busy && !changedScope)) return;
    done.current = `${age}/${returns}`;
    const now = Date.now();
    const found = changedScope ? "sync_tags" : autoCheck(status.data, age ? library.data?.filter(m=>hudlAgeGroups(m).includes(age)) : library.data, now);
    // The tag sweep for older gaps runs once per app load, not on every return.
    const action = returns > 0 && !changedScope ? null : found;
    if (action) {
      void hudlRequest("/account/action", { action, age_group:age })
        .then(() => qc.invalidateQueries({ queryKey: ["hudl-account"] }))
        .catch(() => undefined);
    }
  }, [status.data, library.isFetched, library.data, qc, age, pathname, returns]);
}
