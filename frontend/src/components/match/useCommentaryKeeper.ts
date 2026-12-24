import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef } from "react";
import { usePublishedRecords, useTrialMatches } from "../../api/analysedMatches";
import { askForCommentary, getCommentary, getWritten } from "../../api/commentary";
import { HOSTED } from "../../api/hostedFlag";
import { useHudlLibrary } from "../../api/hudl";
import { useVeoLibrary } from "../../api/veo";
import { analysedCommentary, type CommentaryInput, factsOf, hudlCommentary, veoCommentary } from "../../lib/commentaryInput";
import { useGoalEntries } from "../../lib/goals";
import { useScoreCorrections } from "../../lib/matchScore";
import { minutesOf } from "../../lib/playerMinutes";
import { useHomeClub } from "../../lib/useHomeClub";
import { useHomeTeams } from "../../lib/useHomeTeams";
import { useVeoClubOf } from "../../lib/useVeoClub";
import { withCorrectedSides } from "../../lib/veoSides";

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/** Spec 1590 (owner request 24 December 2026): a match with no AI commentary gets one by itself
 *  while the app is open, one at a time. The service gives a match another library already has at
 *  no cost, and keeps some of each day's for people pressing the button. A saved one is never
 *  replaced here, and each match is asked for once a day (UTC, as the service counts) per visit. */
export function useCommentaryKeeper(pace = 5000) {
  const qc = useQueryClient();
  const written = useQuery({ queryKey: ["commentaries"], queryFn: getWritten, retry: false, staleTime: 5 * 60_000, refetchInterval: 10 * 60_000 });
  const has = useMemo(() => new Set(written.data?.written), [written.data]);
  const on = Boolean(written.data?.available);
  const hudl = useHudlLibrary(), veoRaw = useVeoLibrary(), records = usePublishedRecords();
  // Their analytics are large, so they are only read when one of these matches has no commentary.
  const trials = useTrialMatches(on && Boolean(records.data?.some(r => !has.has(`analysed-${r.id}`))));
  const entries = useGoalEntries(), scores = useScoreCorrections(), teams = useHomeTeams(), club = useHomeClub(), clubOf = useVeoClubOf();
  // The commentary is only as right as what the family saved, so nothing is written before that is known.
  const ready = on && Boolean(entries.data && scores.data && teams) && (Boolean(teams?.hudl) || qc.getQueryState(["home-club"])?.status === "success");

  const missing: { id: string; input: () => CommentaryInput }[] = [];
  if (ready) {
    for (const m of hudl.data ?? []) if (m.moments?.length && m.tag_status !== "unsynced") missing.push({ id: m.id, input: () => hudlCommentary(m, club, scores.data) });
    if (!HOSTED || records.data) {
      const analysed = new Set(records.data?.map(r => r.veo_match_id));
      for (const m of withCorrectedSides(veoRaw.data ?? [], records.data)) if (!analysed.has(m.id)) missing.push({ id: m.id, input: () => veoCommentary(m, clubOf(m), undefined, entries.data) });
    }
    for (const t of trials.data ?? []) missing.push({ id: t.id, input: () => analysedCommentary(t) });
  }
  const now = useRef({ missing, entries: entries.data });
  now.current = { missing: missing.filter(m => !has.has(m.id)), entries: entries.data };
  const today = new Date().toISOString().slice(0, 10);
  const asked = useRef(new Set<string>()), day = useRef(today), running = useRef(false), gone = useRef(false);
  useEffect(() => { gone.current = false; return () => { gone.current = true; }; }, []);

  if (day.current !== today) { day.current = today; asked.current = new Set(); }
  const waiting = now.current.missing.some(m => !asked.current.has(m.id));
  // On every render: `asked` changes without one, so a list of dependencies would miss new matches.
  useEffect(() => {
    if (!waiting || running.current) return;
    running.current = true;
    void (async () => {
      for (;;) {
        const next = now.current.missing.find(m => !asked.current.has(m.id));
        if (gone.current || !next) return;
        asked.current.add(next.id);
        const input = next.input();
        // Without its moments there is only a score, which is no story.
        if (factsOf(input, now.current.entries, {}).moments.length === 0) continue;
        await wait(pace);
        if (gone.current) return;
        const facts = factsOf(input, now.current.entries, await minutesOf(input.match.id));
        if (!await askForCommentary(next.id, facts)) continue;
        while (!gone.current && (await getCommentary(next.id)).state === "writing") await wait(pace);
        void qc.invalidateQueries({ queryKey: ["commentary", next.id] });
      }
      // Off the network or signed out: the next visit carries on.
    })().catch(() => undefined).finally(() => { running.current = false; });
  });
}
