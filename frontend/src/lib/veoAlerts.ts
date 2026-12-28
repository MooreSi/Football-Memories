import type { VeoMatch } from "../api/veo";
import { veoExpired } from "../api/veo";
import { fixtureDate } from "./hudlFixture";

/* Spec 1930: what is new for a Veo family, what is about to leave Veo, and what to save next. */
const DAY_MS = 86400000, WARN_DAYS = 60, LAST_DAYS = 30, A_DAY = 3;
export type VeoSeen = { matches: string[]; analysed: string[]; leaving: string[] };
export type VeoSaving = { on: boolean; clubs: string[]; /** When each match was last started, in ms. */ tried: Record<string, number> };
export type Analysed = { id: string; record: string; title: string };
export type VeoNow = { matches: VeoMatch[]; /** Matches saved in full; null when that is not known. */ saved: ReadonlySet<string> | null; analysed: Analysed[];
  /** Matches with moments of the player's nobody has been shown yet. */ moments: (Analysed & { count: number })[]; now: number };
export type VeoAlert = { kind: "leaving" | "match" | "analysed" | "moments"; id: string; title: string; to: string; count?: number; days?: number };

/** Days until Veo deletes the video: twelve months from the match (owner decision 010). Null when nothing says. */
export function daysLeft(match: VeoMatch, now: number): number | null {
  const played = fixtureDate(match.title);
  if (!played || match.expiration_status === "does-not-expire") return null;
  const goes = new Date(played.getFullYear() + 1, played.getMonth(), played.getDate()), today = new Date(now);
  const days = Math.max(0, Math.round((goes.getTime() - new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) / DAY_MS));
  return match.expiration_status === "expires-soon" ? Math.min(LAST_DAYS, days) : days;
}

/** Matches still on Veo, not saved, with 60 days or less: the most urgent first. */
function leaving({ matches, saved, now }: Pick<VeoNow, "matches" | "saved" | "now">) {
  if (!saved) return [];
  return matches.flatMap(match => {
    const days = veoExpired(match) || saved.has(match.id) ? null : daysLeft(match, now);
    return days === null || days > WARN_DAYS ? [] : [{ match, days, key: `${match.id}:${days > LAST_DAYS ? WARN_DAYS : LAST_DAYS}` }];
  }).sort((a, b) => a.days - b.days);
}

/** Before anything was read only a match about to leave is worth saying: the rest was always there. */
export function veoAlerts(seen: VeoSeen | null, now: VeoNow): VeoAlert[] {
  const going = leaving(now).filter(g => !seen?.leaving.includes(g.key))
    .map(({ match, days }): VeoAlert => ({ kind: "leaving", id: match.id, title: match.title, to: `/veo/${encodeURIComponent(match.id)}`, days }));
  if (!seen) return going;
  const known = new Set(seen.matches), read = new Set(seen.analysed), count = new Map(now.moments.map(m => [m.id, m.count]));
  const fresh = now.analysed.filter(a => !read.has(a.id)), said = new Set(fresh.map(a => a.id)), page = (a: Analysed) => `/analysed/${encodeURIComponent(a.record)}`;
  return [...going,
    ...now.matches.filter(m => !known.has(m.id) && !veoExpired(m)).map((m): VeoAlert => ({ kind: "match", id: m.id, title: m.title, to: `/veo/${encodeURIComponent(m.id)}` })),
    ...fresh.map((a): VeoAlert => ({ kind: "analysed", id: a.id, title: a.title, to: page(a), count: count.get(a.id) })),
    ...now.moments.filter(m => !said.has(m.id)).map((m): VeoAlert => ({ kind: "moments", id: m.id, title: m.title, to: page(m), count: m.count }))];
}

/** Everything as it is now, read. What was read before stays read: a list can come back short. */
export function veoSnapshot(now: VeoNow, seen: VeoSeen | null): VeoSeen {
  const add = (before: string[] | undefined, more: string[]) => [...new Set([...(before ?? []), ...more])];
  return { matches: add(seen?.matches, now.matches.filter(m => !veoExpired(m)).map(m => m.id)), analysed: add(seen?.analysed, now.analysed.map(a => a.id)), leaving: add(seen?.leaving, leaving(now).map(g => g.key)) };
}

/** The match to save next by itself: a chosen team's, least time left first; not one tried in the last day, and no more
 *  than three a day, so a family's Veo account sees no more than a person pressing Download now and then. */
export function nextToSave(choice: VeoSaving, now: Pick<VeoNow, "matches" | "saved" | "now">, clubOf: (m: VeoMatch) => string | null): VeoMatch | undefined {
  const recent = new Set(Object.entries(choice.tried).filter(([, at]) => now.now - at < DAY_MS).map(([id]) => id));
  if (!choice.on || recent.size >= A_DAY) return undefined;
  return leaving(now).find(({ match }) => !recent.has(match.id) && choice.clubs.includes(clubOf(match) ?? ""))?.match;
}
