/** App spec 1880: the shirt reader that teaches itself (gateway `video_analytics_shirt_reader`). */
export type Score = { right: number; wrong: number };
export type ExamSet = { name: string | null; kind: "by-eye" | "match" | "taught"; pictures: number; live: Score; new: Score };
export type ReaderVersion = { id: string; made_at: string | null; verdict: "built-in" | "better" | "not-better"; why: string | null; taught: { title: string | null; pictures: number }[]; sets: ExamSet[] };
export type ReaderMatch = { title: string | null; state: "ready" | "failed"; pictures: number; yours: number; shirts: number };
export type ShirtReaderState = {
  ready: boolean; auto: boolean; asked: boolean; doing: "off" | "idle" | "collecting" | "teaching" | "macbook-away"; title: string | null; waiting: boolean; since: string | null;
  in_use: string | null; in_use_since: string | null; last_failed: boolean; versions: ReaderVersion[]; matches: ReaderMatch[];
};

/** Both readers on the pictures neither was taught by this round: the ones that decide. */
export function unseen(v: ReaderVersion): { pictures: number; live: Score; new: Score } | null {
  const sets = v.sets.filter(s => s.kind !== "taught");
  if (!sets.length) return null;
  const sum = (who: "live" | "new") => sets.reduce((n, s) => ({ right: n.right + s[who].right, wrong: n.wrong + s[who].wrong }), { right: 0, wrong: 0 });
  return { pictures: sets.reduce((n, s) => n + s.pictures, 0), live: sum("live"), new: sum("new") };
}

/** What the reader is doing, in a sentence. */
export function doingNow(s: ShirtReaderState): string {
  if (s.doing === "teaching") return "Learning now. It takes about three quarters of an hour, and a new analysis waits until it is done.";
  if (s.doing === "collecting") return `Taking examples from ${s.title ?? "a match"}.`;
  if (s.doing === "macbook-away") return "Waiting for the MacBook, which does the learning.";
  if (s.asked) return "It learns as soon as the worker is free.";
  if (!s.auto) return "Switched off. It learns only when you press Teach it now.";
  if (s.waiting) return "Waiting for a match's players to be worked out first.";
  return "Nothing new to learn from. It learns again after your next analysed match.";
}

const WHY: Record<string, string> = {
  "no-better": "it read no more numbers", "more-wrong": "it made more mistakes", "worse-on-one": "it did worse on one of the matches", "nothing-unseen": "there was nothing new to test it on",
};
/** How a version did, in a few words. */
export function outcome(v: ReaderVersion): string {
  if (v.verdict === "built-in") return "Came with the app";
  return v.verdict === "better" ? "Better" : `Not used: ${WHY[v.why ?? ""] ?? "it was no better"}`;
}
