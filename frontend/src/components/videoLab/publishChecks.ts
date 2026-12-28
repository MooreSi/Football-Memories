import type { AnalysedRecord, TrialMatch } from "../../api/analysedMatches";
import type { LibraryVersion } from "../analysed/libraryVersion";

/* Spec 2000: what is looked at before a whole match goes in the library. "stop" holds the button,
 * "look" asks the owner to look first, "wait" is a figure still being worked out.
 * The limits are from the seven matches published by 28 December 2026: in every part one team had 28 to 85% of the
 * ball, and we had 42% or more in every match won well. The misreads they are for were 98% and more
 * (one kit split in two, spec 1650). */

export type CheckedPart = { job_id: string | null; offset_s: number; duration_s: number; own_kit_index: 0 | 1 | null;
  votes: [number, number]; how: string | null };
export type PublishCheck = { record: AnalysedRecord; parts: CheckedPart[]; usual_kit: "same" | "other" | "unknown"; seen_by: string[]; teams: string[] };
export type Check = { key: "parts" | "team" | "kits" | "usual" | "score" | "ball"; state: "ok" | "look" | "stop" | "wait"; text: string };

const NEARLY_ALL = 0.92, WON_WELL = 3, LITTLE_BALL = 0.38, ENOUGH_S = 60;
export const NO_AGE = "Unclassified";
const list = (parts: number[]) => `part ${parts.join(", ")}`;

export function publishChecks(check: PublishCheck, app: Pick<TrialMatch, "score"> | null, versions: (LibraryVersion | null)[]): Check[] {
  const { parts, record } = check, m = record.match, out: Check[] = [];
  const numbers = (bad: (p: CheckedPart) => boolean) => parts.flatMap((p, i) => bad(p) ? [i + 1] : []);
  const missing = numbers(p => !p.job_id), unknown = numbers(p => !!p.job_id && p.own_kit_index === null), told = numbers(p => p.how === "parts");
  out.push(missing.length ? { key: "parts", state: "stop", text: `Not analysed yet: ${list(missing)}.` }
    : { key: "parts", state: "ok", text: `All ${parts.length} parts are analysed.` });
  out.push(m.team && m.age_group && m.age_group !== NO_AGE ? { key: "team", state: "ok", text: `${m.team}, ${m.age_group}.` }
    : { key: "team", state: "stop", text: "Veo does not say which team and age group this is. Fill them in below." });
  out.push(unknown.length ? { key: "kits", state: "stop", text: `Which kit is ours is not clear in ${list(unknown)}. Open it above and teach the two kits.` }
    : { key: "kits", state: "ok", text: `Our kit is known in every part${told.length ? ` (${list(told)} from the other parts)` : ""}.` });
  out.push(check.usual_kit === "other" ? { key: "usual", state: "look", text: "This is not the kit the team usually wears; the other side's is nearer to it. Either it is a change kit, or Veo has the two teams the wrong way round. If the score below is the wrong way round, swap them." }
    : { key: "usual", state: "ok", text: check.usual_kit === "same" ? "It is the kit the team has worn before." : "There is no clear earlier kit to compare with." });

  const ready = versions.length === parts.length && versions.every(Boolean);
  const veo = m.score, ours = app?.score;
  if (!ready || !app) out.push({ key: "score", state: "wait", text: "Working out the score." });
  else if (!veo || !ours) out.push({ key: "score", state: "look", text: "There are not two scores to compare." });
  else {
    const same = veo.ours === ours.ours && veo.theirs === ours.theirs;
    out.push({ key: "score", state: same ? "ok" : "look", text: same ? `The app and Veo both say ${ours.ours}-${ours.theirs}.` : `The app says ${ours.ours}-${ours.theirs}, Veo says ${veo.ours}-${veo.theirs}.` });
  }
  if (!ready) return [...out, { key: "ball", state: "wait", text: "Working out who had the ball." }];
  const held = versions.map(v => v?.possession ?? { own: 0, opponent: 0 }), total = held.map(h => h.own + h.opponent);
  const oneSided = held.flatMap((h, i) => total[i] >= ENOUGH_S && Math.max(h.own, h.opponent) / total[i] > NEARLY_ALL ? [i + 1] : []);
  const all = total.reduce((a, b) => a + b, 0), share = all ? held.reduce((n, h) => n + h.own, 0) / all : null;
  const pct = share === null ? 0 : Math.round(share * 100), margin = veo ? veo.ours - veo.theirs : 0;
  const odd = share !== null && ((margin >= WON_WELL && share < LITTLE_BALL) || (margin <= -WON_WELL && share > 1 - LITTLE_BALL));
  out.push(share === null ? { key: "ball", state: "look", text: "No time on the ball was found for either team." }
    : oneSided.length ? { key: "ball", state: "look", text: `One team has nearly all of the ball in ${list(oneSided)}. The two kits may be mixed up there.` }
    : odd ? { key: "ball", state: "look", text: `We have ${pct}% of the ball, which is odd for this score. The teams may be the wrong way round.` }
    : { key: "ball", state: "ok", text: `We have ${pct}% of the ball, and no part is one-sided.` });
  return out;
}
