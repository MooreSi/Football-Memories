import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { analysedBase } from "../../api/analysedMatches";
import type { Review } from "../videoLab/labTypes";
import { isSquadTracks, NO_SQUAD, type SquadReview, type SquadTracks } from "../videoLab/squadNumbers";
import type { MatchNumbers } from "../videoLab/useSquadNumbers";
import { asReview, csrfToken } from "../videoLab/useLabData";

/* App spec 1720 (Player Tags): a library match's numbered players, read and saved through the match itself, for
 * somebody who may not open the Video Lab or the run the numbers live in. The gateway replaces only these answers
 * (numbers, never names) and refuses a save made from answers somebody else has changed since. */

export type TagSave = "idle" | "pending" | "saving" | "saved" | "error";
type Held = { run: string; doc: SquadTracks };

const CONFLICT = "These numbers were changed somewhere else since this page loaded. Reload the page to see them, then make your change again.";
const REFUSED = "Your change was not saved: Player Tags is not switched on for this account, or you are signed out. Sign in again, then reload the page.";
const FAILED = "Your change could not be saved. Check your connection; it is sent again with your next change.";

/** `wanted` false (a Hudl match: its players are not numbered) asks for nothing. */
export function useSharedSquad(recordId: string, delay = 1200, wanted = true) {
  const base = `${analysedBase(recordId)}/players`, cache = useQueryClient();
  const [held, setHeld] = useState<Held | null>(null), [none, setNone] = useState(false), [failed, setFailed] = useState(false);
  const [squad, setSquad] = useState<SquadReview | null>(null), [state, setState] = useState<TagSave>("idle"), [error, setError] = useState("");
  // The answers as last changed here, the revision they follow, and whether a save is on its way or must not be made.
  const latest = useRef<SquadReview | null>(null), revision = useRef(0), run = useRef(""), timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saving = useRef(false), unsent = useRef(false), stopped = useRef(false), live = useRef(true);

  const send = useCallback(async () => {
    const sending = latest.current;
    if (!sending || saving.current || stopped.current) return;
    saving.current = true; unsent.current = false;
    if (live.current) setState("saving");
    try {
      const token = await csrfToken();
      const response = await fetch(`${base}/squad`, { method: "PUT", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CSRF-Token": token },
        body: JSON.stringify({ run: run.current, revision: revision.current, squad: sending }) });
      if (response.status === 409) { stopped.current = true; throw new Error(CONFLICT); }
      if (response.status === 401 || response.status === 403) throw new Error(REFUSED);
      if (!response.ok) throw new Error(FAILED);
      revision.current = (await response.json() as { revision: number }).revision;
      // The match page, Player Stats, My Player and Player Lab read the match's players again when next shown.
      void cache.invalidateQueries({ queryKey: ["match-players"] });
      if (!live.current) return;
      setError("");
      if (latest.current !== sending) { setState("pending"); timer.current = setTimeout(() => void send(), delay); } else setState("saved");
    } catch (e) {
      if (live.current) { setError(e instanceof Error && [CONFLICT, REFUSED].includes(e.message) ? e.message : FAILED); setState("error"); }
    } finally { saving.current = false; }
  }, [base, cache, delay]);

  useEffect(() => {
    live.current = true;
    if (!wanted) return;
    let here = true;
    const get = async (url: string) => { const r = await fetch(url, { credentials: "same-origin", cache: "no-store" }); if (!r.ok) throw new Error(`${r.status}`); return r.json() as Promise<unknown>; };
    (async () => {
      const now = await get(`${base}/squad`) as { run: string | null; revision: number; squad: SquadReview | null };
      if (!now.run) { if (here) setNone(true); return; }
      const doc = await get(`${base}/squad_tracks.json`);
      if (!isSquadTracks(doc)) throw new Error("unreadable");
      if (!here) return;
      run.current = now.run; revision.current = now.revision; latest.current = now.squad;
      setSquad(now.squad); setHeld({ run: now.run, doc });
    })().catch(() => { if (here) setFailed(true); });
    return () => {
      here = false; live.current = false;
      if (timer.current) { clearTimeout(timer.current); timer.current = null; }
      // A change still waiting is sent now rather than dropped with the page.
      if (unsent.current) void send();
    };
  }, [base, send, wanted]);

  const update = useCallback((change: (r: Review) => Review) => {
    if (stopped.current) return;
    const next = change(asReview(latest.current ? { squad: latest.current } : {})).squad ?? NO_SQUAD;
    latest.current = next; unsent.current = true;
    setSquad(next); setState("pending");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void send(), delay);
  }, [send, delay]);

  const review = useMemo(() => asReview(squad ? { squad } : {}), [squad]);
  const numbers = useMemo<MatchNumbers | null>(() => held ? { ...held, review, update, error } : null, [held, review, update, error]);
  return { numbers, /** The match's players were never worked out. */ none, /** They could not be read. */ failed, state };
}
