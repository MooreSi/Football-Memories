import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Review } from "./labTypes";
import { carry, isSquadTracks, KEEPER, NO_SQUAD, oursIndex, questions, spells, squadTags, substitutions, sureShare, tagIndex, type SquadReview, type SquadTracks, type TagSeen } from "./squadNumbers";
import { numberPlayers } from "./squadAuto";
import { canTeach } from "./squadTeach";
import { type Kept, useKept } from "../playerTags/kept";
import { useLabBase, useReview } from "./useLabData";
import { filmOf } from "./filmReads";
import { settleFilm } from "./filmSettle";
import { withSides } from "./filmSides";
import { numbersInPicture, type KeeperAt, type Side } from "./filmPeople";
import { linkedNow, type PitchPerson } from "./veoPitch";

type Run = { id: string; state: string; created_at?: string; artifacts?: string[] };
type OwnReview = { review: Review | null; update: (change: (r: Review) => Review) => void; error: string };
/** Spec 1720 (Player Tags): a library match's players and answers, read and saved through the match, not a run of the Lab's. */
export type MatchNumbers = OwnReview & { run: string; doc: SquadTracks };
export type Moment = { track: number; time_s: number };
/** Where to open another part of the match: its own time, played or waiting, and whether to go on asking there. */
export type PartStart = { t: number | null; play: boolean; answering: boolean;
  /** Spec 1850: the match simply goes on there, so the view stays as it is (else the whole pitch is shown). */ sameView?: boolean };
/** Moves the Lab's player: `hold` is a moment to play up to and stop at, `whole` shows the whole pitch. */
export type Watch = (t: number, how?: { play?: boolean; hold?: number; whole?: boolean }) => void;
export type Show = "tags" | "shirts" | "off";
/** Shirt numbers unless somebody chooses otherwise (owner, 27 December 2026). The key before that defaulted to the app's
 *  own numbers, so of what it holds only "off" is still a choice. */
const SHOW_KEY = "fm-player-numbers-shown", SHOW_KEY_BEFORE = "fm-lab-player-numbers";
export const savedShow = (): Show => {
  try {
    const v = localStorage.getItem(SHOW_KEY);
    return v === "tags" || v === "shirts" || v === "off" ? v : localStorage.getItem(SHOW_KEY_BEFORE) === "off" ? "off" : "shirts";
  } catch { return "shirts"; }
};
/** Shirt numbers need a shirt that was read: in a match where none of ours was, no number is shown (owner, 30 December
 *  2026, decision 045). Until then the app's own numbers stood in, in the badge a shirt number has, and shirt 5 with a 2
 *  over it read as a wrong shirt number. The app's own numbers are still there for whoever chooses them. */
export const shownAs = (show: Show, players?: Iterable<string>): Show => {
  if (show !== "shirts" || !players) return show;
  for (const p of players) if (p !== KEEPER && !p.startsWith("x")) return show;
  return "off";
};

/** The match players run whose numbers cover this run: itself, or the newest one with this run among its windows. */
function useSquadRun(job: Run, others: Run[], off: boolean) {
  const base = useLabBase(), has = (r: Run) => r.state === "complete" && !!r.artifacts?.includes("squad_tracks.json");
  const runs = off ? [] : has(job) ? [job.id] : others.filter(r => r.id !== job.id && has(r)).sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? "")).map(r => r.id);
  return useQuery({
    queryKey: ["video-lab-squad-run", base, job.id, runs], enabled: runs.length > 0, retry: false, staleTime: Infinity,
    queryFn: async (): Promise<{ run: string; doc: SquadTracks } | null> => {
      for (const run of runs) {
        const response = await fetch(`${base}/jobs/${run}/files/squad_tracks.json`, { credentials: "same-origin", cache: "no-store" });
        const doc: unknown = response.ok ? await response.json() : null;
        if (isSquadTracks(doc)) { if (run === job.id || doc.windows.some(w => w.job_id === job.id)) return { run, doc }; } else if (run === job.id) throw new Error("numbered players unavailable");
      }
      return null;
    },
  });
}

/**
 * App spec 1470, revision 2: our players' numbers on the Lab's one player, whichever part of the match is
 * open. The answers are one set for the whole match, saved in the match players run's review.
 */
export function useSquadNumbers({ job, others, own, off, people, watch, onOpenPart, match, kept }: {
  job: Run; others: Run[]; own: OwnReview; off: boolean; people: PitchPerson[]; watch: Watch; onOpenPart: (job: string, start: PartStart) => void;
  /** Given (null while it loads): the numbers are the match's own, and no run is looked for or opened. */ match?: MatchNumbers | null;
  /** Spec 1850: what the page holds from one run of the match to the next. */ kept?: Kept }) {
  const shared = match !== undefined, found = useSquadRun(job, others, off || shared);
  const doc = shared ? off ? undefined : match?.doc : found.data?.doc, run = shared ? match?.run : found.data?.run;
  // The run's own page already holds its review: two copies of one review would save over each other.
  const elsewhere = useReview(!shared && run && run !== job.id ? run : ""), { review, update, error } = match ?? (run === job.id ? own : elsewhere);
  // Saving returns the same answers as a new object: they are worked out again only when they differ.
  const held = review?.squad, answers = held ? JSON.stringify([held.marks.map(m => [m.job_id, m.track, m.time_s, m.player]), held.subs.map(s => [s.time_s, s.off, s.on]), held.tags.map(t => [t.player, t.tag])]) : "";
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const squad = useMemo(() => held ?? NO_SQUAD, [answers]);
  // The app tells our players apart by itself (spec 1550); your answers, if any, come before that.
  const carried = useMemo(() => doc ? carry(numberPlayers(doc, squad.marks), squad) : null, [doc, squad]);
  const tags = useMemo(() => carried ? squadTags(carried, squad) : new Map<string, number>(), [carried, squad]);
  const tagAt = useMemo(() => carried ? tagIndex(carried, tags) : null, [carried, tags]);
  const changes = useMemo(() => carried ? substitutions(carried, squad) : [], [carried, squad]);
  const on = useMemo(() => carried ? spells(carried) : new Map<string, [number, number][]>(), [carried]);
  const share = useMemo(() => carried ? sureShare(carried) : 0, [carried]);
  // The match players run is a copy of its first window.
  // (A part the match's players were not worked out from has no numbers, rather than the first part's.)
  const here = doc ? doc.windows.find(w => w.job_id === job.id) ?? (shared ? null : doc.windows[0]) : null, part = here?.job_id;
  const oursAt = useMemo(() => carried ? oursIndex(carried.doc) : null, [carried]);
  const film = useMemo(() => doc && part && tagAt && oursAt ? withSides(settleFilm(filmOf(doc, part, tags), people, (track, t) => tagAt(part, track, t)), people, (track, t) => oursAt(part, track, t)) : undefined, [doc, part, tags, tagAt, oursAt, people]);
  const onFilm = useMemo(() => tagAt && oursAt && part ? numbersInPicture(people, (track, t) => tagAt(part, track, t), (track, t) => oursAt(part, track, t), film) : null, [tagAt, oursAt, part, people, film]);
  const asked = useMemo(() => carried ? questions(carried, undefined, part) : [], [carried, part]);

  const [chosen, setShowState] = useState<Show>(savedShow), show = shownAs(chosen, tags.keys()), [answering, setAnswering] = useState(false), [close, setClose] = useState(true);
  const [skipped, setSkipped] = useKept<string[]>(kept, "skipped", []), [picked, setPicked] = useState<Moment | null>(null);
  /** Decision 045: nothing is drawn because no shirt of ours was read, not because numbers were turned off. A click on a
   *  player still says who they are, which is how such a match gets its first shirt number from a person. */
  const unread = show === "off" && chosen !== "off";
  const setShow = (next: Show) => { setShowState(next); try { localStorage.setItem(SHOW_KEY, next); } catch { /* kept for this page only */ } };
  const startAnswering = () => { setPicked(null); setClose(true); if (show === "off") { if (shownAs("shirts", tags.keys()) === "shirts") setShow("shirts"); else setShowState("tags"); } setAnswering(true); };
  const keyOf = (m: Moment) => `${m.track}:${m.time_s}`, skipKey = (m: Moment, job_id = part) => `${job_id}:${keyOf(m)}`;
  const mine = asked.filter(q => q.job_id === here?.job_id), next = answering ? mine.find(q => !skipped.includes(skipKey(q))) : undefined;
  /** The nearest moment to this one that they are tracked at: the tracker can miss somebody for a second or two. */
  const tracked = useCallback((m: Moment) => {
    const samples = people.find(p => p.id === m.track)?.samples ?? [];
    return samples.length ? samples.reduce((near, s) => Math.abs(s.t - m.time_s) < Math.abs(near.t - m.time_s) ? s : near).t : m.time_s;
  }, [people]);
  // While answering the player goes to each question: when you start, and after every answer or "Can't tell".
  const nextKey = next ? keyOf(next) : "", ready = people.length > 0;
  const showNext = () => { if (next) watch(tracked(next), { whole: true }); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (ready) showNext(); }, [nextKey, ready]);
  // Spec 1850: a match shown as one game is asked about as one: done here, the next run with a question left opens at it.
  const done = shared && answering && !next && !picked && !!carried;
  useEffect(() => {
    if (!done || !carried || !doc) return;
    const i = doc.windows.findIndex(w => w.job_id === part), round = [...doc.windows.slice(i + 1), ...doc.windows.slice(0, Math.max(0, i))];
    // Worked out as that run will work it out, so it always has the question it is opened for.
    const to = round.find(w => questions(carried, undefined, w.job_id).some(q => q.job_id === w.job_id && !skipped.includes(skipKey(q, w.job_id))));
    if (to) onOpenPart(to.job_id, { t: null, play: false, answering: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, carried, doc, part, skipped]);

  if (!doc || !carried || !tagAt || !here || !review) return { failed: found.isError, panel: null, tagOf: null, tagHere: null, tagsOnFollow: null, film: undefined, pick: () => undefined, pickOnFollow: () => undefined, startAnswering };
  const asking = picked ? { ...picked, match_s: here.offset_s + picked.time_s, seconds: null, teaches: undefined, player: tagAt(here.job_id, picked.track, picked.time_s)?.player ?? null, options: carried.players.filter(p => p !== KEEPER) } : next ? { ...next } : null;
  const save = (change: (s: SquadReview) => SquadReview) => update(r => {
    const before = r.squad ?? NO_SQUAD;
    // The tags in use are kept, so an answer never renumbers anybody you already know by their tag.
    return { ...r, squad: change({ ...before, tags: [...tags].map(([player, tag]) => ({ player, tag })) }) };
  });
  /** Somebody clicked on the video: only one of ours has a number to put right. */
  const pick = (track: number, t: number) => {
    const time_s = Math.round(t * 100) / 100;
    setPicked(chosen !== "off" && carried.doc.pieces.some(p => carried.doc.windows[p.w].job_id === here.job_id && p.track === track && p.from_s <= time_s && time_s <= p.to_s) ? { track, time_s } : null);
  };
  const open = (window: { job_id: string }, start: PartStart) => {
    if (window.job_id !== here.job_id) return onOpenPart(window.job_id, start);
    if (start.t !== null) watch(start.t, { play: start.play, whole: true });
    if (start.answering) startAnswering();
  };
  return {
    failed: false,
    /** The tag of a whole-pitch track of the open part, unless the numbers are off. */
    /** Whether the numbers are shown or not: the keeper's ring goes by it. */
    tagHere: (track: number, t: number): TagSeen | null => tagAt(here.job_id, track, t),
    tagOf: show !== "off" ? (track: number, t: number): TagSeen | null => tagAt(here.job_id, track, t) : unread ? (): TagSeen | null => null : null,
    /** The same on the follow-cam: tags by follow-cam person, through who is linked to whom at that moment. */
    film,
    tagsOnFollow: show === "off" && !unread ? null : (t: number, side?: (follow: number) => Side, keeper?: KeeperAt) => {
      const askedHere = asking ? [...linkedNow(people, t)].find(([, track]) => track === asking.track)?.[0] ?? null : null;
      return { tags: (show === "off" ? null : onFilm?.(t, side, keeper)) ?? new Map<number, TagSeen>(), asked: askedHere };
    },
    pick, pickOnFollow: (follow: number, t: number) => { const track = linkedNow(people, t).get(follow); if (track === undefined) setPicked(null); else pick(track, t); },
    startAnswering,
    panel: {
      doc, here, squad, tags, changes, spells: on, share, asking, mine, asked, answering, picked: !!picked, close, setClose, show, setShow, shirtsRead: shownAs("shirts", tags.keys()) === "shirts", error, players: carried.players,
      copy: run === job.id && here.job_id !== job.id, skipped: skipped.length,
      zoom: answering && close && asking ? asking.track : null, learns: canTeach(doc),
      startAnswering, stopAnswering: () => { setAnswering(false); setPicked(null); },
      say: (player: string | null) => { if (!asking) return; const m = { job_id: here.job_id, track: asking.track, time_s: asking.time_s, player }; 
        // Somebody the app numbered itself keeps that number on the video when you give them their shirt's.
        const was = asking.player, named = was?.startsWith("x") && player && !tags.has(player) && !squad.marks.some(k => k.player === was);
        save(s => ({ ...s, tags: named ? s.tags.map(t => t.player === was ? { ...t, player } : t) : s.tags, marks: [...s.marks.filter(k => k.job_id !== m.job_id || keyOf(k) !== keyOf(m)), m] })); setPicked(null); },
      undo: () => save(s => ({ ...s, marks: s.marks.slice(0, -1) })),
      confirm: (sub: SquadReview["subs"][number]) => save(s => ({ ...s, subs: [...s.subs, sub] })), remove: (n: number) => save(s => ({ ...s, subs: s.subs.filter((_, k) => k !== n) })),
      skip: () => asking && setSkipped(s => [...s, skipKey(asking)]), askSkipped: () => setSkipped([]),
      back: () => { setPicked(null); showNext(); },
      playMoment: () => { if (asking) { const t = tracked(asking); watch(Math.max(0, t - 4), { play: true, hold: t }); } },
      open, openFirst: () => onOpenPart(here.job_id, { t: null, play: false, answering: false }),
      /** A moment in match time, in the open part when it covers it. */
      watchMatch: (match: number, lead = 0) => {
        const covers = (w: SquadTracks["windows"][number]) => w.offset_s <= match && match <= w.offset_s + w.duration_s;
        const w = covers(here) ? here : [...doc.windows].reverse().find(covers) ?? [...doc.windows].reverse().find(x => x.offset_s <= match) ?? doc.windows[0];
        open(w, { t: Math.max(0, Math.min(match - w.offset_s, w.duration_s) - lead), play: true, answering: false });
      },
    },
  };
}
export type SquadPanel = NonNullable<ReturnType<typeof useSquadNumbers>["panel"]>;
