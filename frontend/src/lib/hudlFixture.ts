/** Readable fixture names and dates from Hudl library titles such as "261108 U11 v Stoke (A)". */
import { resolveClub, sameClub } from "./clubs";

export function fixtureDate(title: string): Date | null {
  const t = title.trim();
  const found = /^(\d{2})(\d{2})(\d{2})(?:\s|$)/.exec(t) ?? /^20(\d{2})[.-](\d{2})[.-](\d{2})(?:\s|$)/.exec(t);
  if (!found) return null;
  const date = new Date(2000 + Number(found[1]), Number(found[2]) - 1, Number(found[3]));
  return date.getMonth() === Number(found[2]) - 1 ? date : null;
}

// Our side written as an age group or birth year: "U10s", "U12/U13s", "2015s".
const OUR_SIDE = /^(?:(?:u\s*\d{1,2}s?|\d{4}s?)(?:\s*\/\s*(?:u\s*)?\d{1,4}s?)?\s*)*$/i;

/** Whether a side of a title names only an age group, not a club: it is ours. */
export const ageSide = (text: string): boolean => OUR_SIDE.test(text.trim());

/** One side of "X v Y", without brackets, " - Pitch 2", "| UYL" or a trailing "Pitch 1". */
function side(text: string): string {
  return text.split(/\s+-\s+|\s*\|\s*|\(/)[0].replace(/\s+pitch\s+\w+$/i, "").trim();
}

/** The opponent in a Hudl title. Our club, when known, tells which side is which in
 *  "Arsenal v Aston Villa" or "Barcelona 3-0 Aston Villa"; otherwise it is the side
 *  after "v" (owner request 2026-11-13: nicknames and short forms resolve to clubs). */
export function fixtureParts(title: string, home?: string | null): { opponent: string; venue: "Home" | "Away" | null } | null {
  const body = title.trim().replace(/^(?:\d{6}|20\d{2}[.-]\d{2}[.-]\d{2})\s+/, "");
  const split = /^(.*?)\s*(?:\b(?:vs?)\.?\s+|\s\d+\s*[-\u2013]\s*\d+\s+)(.+)$/i.exec(body);
  if (!split) return null;
  const left = side(split[1]);
  const right = side(split[2]);
  if (!right) return null;
  let opponent = right;
  if (left && !OUR_SIDE.test(left) && home && sameClub(right, home) && !sameClub(left, home)) opponent = left;
  const venue = /\(H\)/i.test(title) ? "Home" : /\(A\)/i.test(title) ? "Away" : null;
  return { opponent: resolveClub(opponent), venue };
}

/** Our side of a fixture title (owner report 4 December 2026: the score bug said "US" on
 *  "NL v Stoke City" with no club set). The club setting when the title names it on either
 *  side; otherwise the title's first side, when it is a club and not only an age group ("NL"
 *  reads as Norton Lindsey); otherwise the setting, or null. */
export function fixtureHome(title: string, club?: string | null): string | null {
  const body = title.trim().replace(/^(?:\d{6}|20\d{2}[.-]\d{2}[.-]\d{2})\s+/, "");
  const split = /^(.*?)\s*(?:\b(?:vs?)\.?\s+|\s\d+\s*[-\u2013]\s*\d+\s+)(.+)$/i.exec(body);
  if (!split) return club || null;
  const left = side(split[1]), right = side(split[2]);
  if (club && (sameClub(left, club) || sameClub(right, club))) return club;
  if (left && !OUR_SIDE.test(left)) return resolveClub(left);
  return club || null;
}

/** "Aston Villa vs. Stoke City U11"; titles that are not fixtures are kept as written. */
export function fixtureLabel(title: string, club: string | null, age: string): string {
  const parts = fixtureParts(title, club);
  if (!parts) return title;
  return `${club || "Home"} vs. ${parts.opponent}${age && age !== "Unclassified" ? ` ${age}` : ""}`;
}

/** Newest dated title first; undated videos keep their library order after them. */
export function latestFirst<T extends { title: string }>(items: T[]): T[] {
  return items
    .map((item, index) => ({ item, index, time: fixtureDate(item.title)?.getTime() ?? -Infinity }))
    .sort((a, b) => b.time - a.time || a.index - b.index)
    .map((x) => x.item);
}

/** "Aston Villa U10" -> "Aston Villa". */
export function clubName(team: string | undefined): string | null {
  if (!team) return null;
  return team.replace(/\b(?:u\s*\d{1,2}s?|under[ -]?\d{1,2})\b/gi, "").replace(/\s+/g, " ").trim() || null;
}

/** UK long date, e.g. "8 November 2026" (spec 190). */
export function ukDate(date: Date): string {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

/** A match's title as a phrase: "261213 NL vs Hill Town" is "NL vs Hill Town, 13 December 2026". */
export function titleAndDate(title: string): string {
  const date = fixtureDate(title);
  return date ? `${title.trim().replace(/^\S+\s*/, "")}, ${ukDate(date)}` : title.trim();
}

/** Long date with an ordinal day, e.g. "15th November 2026" (owner request 2026-11-15). */
export function ordinalDate(date: Date): string {
  const d = date.getDate();
  const suffix = d % 100 >= 11 && d % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][d % 10] ?? "th";
  return `${d}${suffix} ${date.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}`;
}
