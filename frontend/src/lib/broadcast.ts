import type { HudlMoment } from "../api/hudl";
import type { VeoMatch } from "../api/veo";
import { hudlWindowTags, type HudlTag } from "../components/videoLab/hudlTags";
import type { VeoTags } from "../components/videoLab/labTypes";
import type { AnalyticsType } from "../components/videoLab/analyticsTags";
import { hudlCallAt, veoCallAt, type LiveCall } from "../components/videoLab/liveCalls";
import { formatClock } from "./format";
import { initials } from "../components/TeamBadge";
import type { Goal } from "./goals";

/* Owner request 3 December 2026: broadcast graphics over a Hudl or Veo match. Two things: the
 * moment at the playhead (a strap, switched on and off) and the score at that point (always).
 * Both come from the club's own tags: Hudl's codes or Veo's team events and highlights, the same
 * ones the match page lists. Nothing here reads the picture. */

export type ScoreNow = { ours: number; theirs: number; untimed: number };

/** The score at time t: goals with a time at or before t. A Hudl goal counts from when the ball
 *  went in, not from the start of its clip. Goals the owner added without a time cannot be
 *  placed, so they are counted apart. */
export function scoreAt(goals: Pick<Goal, "side" | "time_s" | "ball_in_s">[], t: number): ScoreNow {
  const now: ScoreNow = { ours: 0, theirs: 0, untimed: 0 };
  for (const g of goals) {
    const at = g.ball_in_s ?? g.time_s;
    if (at === null) now.untimed++;
    else if (at <= t) now[g.side]++;
  }
  return now;
}

/** Hudl's codes that run through most of a match: on the strap they would hide the moments. */
const NOT_MOMENTS = new Set(["possession", "contested_possession", "ball_out_of_play"]);
/** Seconds into a Hudl clip that its moment happens. Hudl's event tags are fixed-length clips with
 *  a lead-in; measured on the owner's cached tags (296 matches, 3 December 2026). Restarts happen
 *  when the ball comes back in, the end of the out-of-play span inside the clip (throw 5 s on
 *  6,857 of 8,728, corner 7, free kick 7, goal kick 5, kick-off 2). Goals, chances and shots on
 *  target come just before the ball goes out, 20 s in (goals.ts measured the goals). A cross is
 *  10 s in (the chance after it lands 12 s in), a foul 14 s (the out-of-play span starts there on
 *  2,569 of 2,949), offside 10 s, a box entry 12 s (after the attacking third entry, 10 to 13 s,
 *  before the chance, 14 s). */
const LEAD_S: Partial<Record<AnalyticsType, number>> = {
  throw: 5, corner: 7, free_kick: 7, goal_kick: 5, kick_off: 2,
  goal: 20, chance: 20, on_target: 20, cross: 10, foul: 14, penalty_area_entry: 12,
};
/** The same for Hudl codes the analytics have no kind for, by their words. */
const LEAD_BY_LABEL: Record<string, number> = { "set piece": 7, offside: 10 };
/** Seconds a moment stays on the strap from when it happens (a goal a little longer). */
const UP_S = 6, GOAL_UP_S = 8;

/** The whole match's Hudl tags for the strap: player codes and running spans left out, and each
 *  moment moved to when it happens, so the strap never shows it during the build-up. A clip
 *  shorter than its lead-in, or a code with none measured, keeps its own span. */
export function hudlBroadcastTags(moments: HudlMoment[], club: string | null): HudlTag[] {
  return hudlWindowTags(moments, club, 0, Number.POSITIVE_INFINITY)
    .filter(t => !(t.type && NOT_MOMENTS.has(t.type)))
    .map(t => {
      const at = hudlMomentAt(t);
      if (at === t.time_s) return t;
      return { ...t, time_s: at, end_s: Math.min(t.end_s, at + (t.type === "goal" ? GOAL_UP_S : UP_S)) };
    });
}

/** When a Hudl tag's moment happens: its clip's start plus the measured lead-in (the ball going in
 *  for a goal, the ball played for a kick-off); the clip's own start when it has none or is shorter. */
export function hudlMomentAt(t: Pick<HudlTag, "type" | "label" | "time_s" | "end_s">): number {
  const lead = (t.type ? LEAD_S[t.type] : undefined) ?? LEAD_BY_LABEL[t.label];
  return lead === undefined || t.end_s - t.time_s <= lead ? t.time_s : t.time_s + lead;
}

/** Veo's team events (they carry a side) and its highlights, in the shape the call picker reads. */
export function veoBroadcastTags(match: Pick<VeoMatch, "team_data" | "moments">): VeoTags {
  return {
    events: (match.team_data?.events ?? []).filter(e => Number.isFinite(e.time_s)).map((e, i) => ({
      id: `${e.type}-${i}`, type: e.type.toLowerCase(), time_s: e.time_s, side: e.side ?? undefined })),
    highlights: (match.moments ?? []).map(h => ({ source_id: h.id, source_label: h.category.toLowerCase(), time_s: h.time_s })),
  };
}

/* Owner rule 13 December 2026: analytics start at kick-off. Before it the score bug stays up
 * (its clock reads "Pre-match") but nothing is called or drawn: no strap, no pass, shot or zone,
 * on Hudl and Veo matches alike. Kick-off is the first period's start (hudlPeriods, veoPeriods);
 * where it is not known nothing is held back. Rule: docs/system/rules/90-kick-off.md. */

/** The match's first kick-off; null when its periods are not known. */
export function kickOffOf(periods: number[][] | null | undefined): number | null {
  const first = periods?.[0]?.[0];
  return first !== undefined && Number.isFinite(first) ? first : null;
}

/** Before a known kick-off. */
export function preMatch(t: number, kickOff: number | null | undefined): boolean {
  return kickOff !== null && kickOff !== undefined && t < kickOff;
}

/** The tags that start at or after kick-off (all of them when kick-off is not known). */
export function fromKickOff<T extends { time_s: number }>(tags: T[], kickOff: number | null | undefined): T[] {
  return kickOff === null || kickOff === undefined ? tags : tags.filter(t => t.time_s >= kickOff);
}

/** The moment to show at t, from Hudl's tags or Veo's; nothing before kick-off. */
export function broadcastCallAt(tags: { hudl?: HudlTag[]; veo?: VeoTags }, t: number, kickOff?: number | null): LiveCall | null {
  if (preMatch(t, kickOff)) return null;
  return tags.hudl ? hudlCallAt(tags.hudl, t) : veoCallAt(tags.veo, t);
}

/* Owner request 4 December 2026: the clock on the score bug runs with the clock burned into the
 * video, from each period's kick-off. On the owner's 261129 U11 v Sheffield Wednesday the video's
 * own clock read "1ST QUARTER 00:33" at 1:05, and the first kick-off tag starts at 31.2 s: the
 * kick-off tag's own time, not the ball coming in 2 s later (possession tags start then on 225
 * of 537 periods). Play stops 5 s into an END HALF clip: the last possession ends there on 201
 * of 568 (the next most common, 3 and 4 s, on 47 and 30). Measured on the admin library's
 * cached tags, 312 matches, 4 December 2026. */
const KICK_OFF = /\bKICK ?OFF$/i;
const END_HALF = /^END (OF )?(HALF|PERIOD|QUARTER)$/i;
const WHISTLE_S = 5;
/** Kick-off this long after a period ended still opens the next period (a long break). */
const BREAK_MAX_S = 900;

/** A Hudl match's periods, [kick-off, final whistle], from its kick-off and END HALF tags: the
 *  first kick-off, then the first kick-off after each END HALF. A period with no END HALF after
 *  it runs on to the end. No kick-off tags, no periods (the clock is then the video's time). */
export function hudlPeriods(moments: Pick<HudlMoment, "category" | "time_s" | "duration_s">[]): number[][] {
  const kicks = moments.filter(m => KICK_OFF.test(m.category.trim())).map(m => m.time_s).sort((a, b) => a - b);
  if (!kicks.length) return [];
  const ends = moments.filter(m => END_HALF.test(m.category.trim())).map(m => m.time_s + Math.min(WHISTLE_S, m.duration_s)).sort((a, b) => a - b);
  const periods: number[][] = [];
  let from: number | undefined = kicks[0];
  while (from !== undefined) {
    const start: number = from;
    const end = ends.find(e => e > start);
    if (end === undefined) { periods.push([start, Number.POSITIVE_INFINITY]); break; }
    periods.push([start, end]);
    from = kicks.find(k => k >= end && k - end <= BREAK_MAX_S);
  }
  return periods;
}

/** Veo's halves, each started at Veo's own kick-off event beside its start (Veo's timeframes
 *  are whole seconds; its kick-off events sit up to a second later). */
export function veoPeriods(halves: number[][] | null | undefined, events: { type: string; time_s: number }[] | null | undefined): number[][] {
  const kicks = (events ?? []).filter(e => e.type.toUpperCase() === "KICK OFF").map(e => e.time_s);
  return (halves ?? []).map(([from, to]) => {
    const kick = kicks.filter(k => k >= from - 5 && k <= from + 15).sort((a, b) => a - b)[0];
    return [kick ?? from, to];
  });
}

/** The clock on the score bug: time since the period's kick-off when the periods are known
 *  ("1H" and "2H" for halves, "Q1" to "Q4" for quarters, only the clock for one period), else
 *  the video's own time. Between periods "HT" at the middle break, else "Break". */
export function matchClock(t: number, halves?: number[][] | null): string {
  if (!halves?.length) return formatClock(t);
  if (t < halves[0][0]) return "Pre-match";
  const n = halves.length;
  const name = (i: number) => (n === 1 ? "" : n === 4 ? `Q${i + 1} ` : `${i + 1}H `);
  for (let i = 0; i < n; i++) {
    const [from, to] = halves[i];
    if (t >= from && t <= to) return `${name(i)}${formatClock(t - from)}`;
    if (t > to && i + 1 < n && t < halves[i + 1][0]) return i === Math.floor(n / 2) - 1 ? "HT" : "Break";
  }
  return "FT";
}

/** What the graphics show at one moment: the score bug, and the strap when `call` is set. */
export type BroadcastGraphic = {
  ours: string; theirs: string; score: Pick<ScoreNow, "ours" | "theirs">; clock: string;
  call: { label: string; team: "own" | "opponent" | null; name?: string } | null;
  /** The crests as data URLs (a still cannot fetch them); null draws the club's initials. */
  crests?: { ours: string | null; theirs: string | null };
};
type Measure = (text: string, px: number) => number;

const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
const INK = "#060a14";
const TEAM = { own: "#38bdf8", opponent: "#fb923c", none: "#e2e8f0" };
/** Bold capitals run about 0.68 em a letter; a browser passes canvas measureText instead. */
const estimate: Measure = (text, px) => text.length * px * 0.68;
const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** A box over the 1920x1080 frame, in whole pixels. */
export type Box = { x: number; y: number; w: number; h: number };
/** The graphics in three pieces, each with the box it is drawn in: the score bug without its
 *  clock, the clock, the strap. Spec 1050 draws each as its own image for the video export. */
export type BroadcastPieces = { bug: string; bugBox: Box; clock: string; clockBox: Box; strap: string; strapBox: Box };
const box = (x: number, y: number, right: number, bottom: number): Box => {
  const bx = Math.floor(x), by = Math.floor(y);
  return { x: bx, y: by, w: Math.ceil(right) - bx, h: Math.ceil(bottom) - by };
};
const BW = 1920, BH = 1080;

/** The pieces of the graphics. `clockWidth` holds the clock's slab at one width (the export,
 *  so the bug stays still as the clock runs); by default it fits the clock's text. */
export function broadcastPieces(g: BroadcastGraphic, measure: Measure = estimate, clockWidth?: number): BroadcastPieces {
  const W = BW, H = BH;
  const text = (x: number, y: number, value: string, px: number, fill: string, anchor = "start") =>
    `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill="${fill}" font-family="${FONT}" font-size="${px}" font-weight="800" letter-spacing="${(px * 0.04).toFixed(1)}" dominant-baseline="central" text-anchor="${anchor}">${esc(value)}</text>`;
  // Score bug, top right: 2.5% in, 4% down, text 1.45% of the width (as on screen); a crest, the
  // score, the other crest, the clock.
  const bug: string[] = [], clock: string[] = [], strap: string[] = [];
  let bugBox: Box, clockBox: Box;
  {
    const px = Math.round(W * 0.0145), h = Math.round(px * 2.1), y = Math.round(H * 0.04), cy = y + h / 2;
    const scorePx = px * 1.12, scoreW = scorePx * 1.4 * 2 + px * 1.2, clockW = clockWidth ?? measure(g.clock, px) + px * 1.2, slab = h * 1.05;
    const total = slab + scoreW + slab + clockW;
    let x = Math.round(W * 0.975 - total);
    const crest = (team: "own" | "opponent", name: string, url: string | null | undefined) => {
      const r = h * 0.4, cx = x + slab / 2, clip = `crest-${team}`;
      bug.push(`<rect x="${x.toFixed(1)}" y="${y}" width="${slab.toFixed(1)}" height="${h}" fill="${INK}" fill-opacity="0.9"/>`);
      bug.push(`<rect x="${(x + slab * 0.15).toFixed(1)}" y="${(y + h - px * 0.16).toFixed(1)}" width="${(slab * 0.7).toFixed(1)}" height="${(px * 0.16).toFixed(1)}" fill="${TEAM[team]}"/>`);
      if (url) {
        bug.push(`<clipPath id="${clip}"><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}"/></clipPath>`);
        bug.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="#f1f3f7"/>`);
        bug.push(`<image href="${esc(url)}" x="${(cx - r * 0.8).toFixed(1)}" y="${(cy - r * 0.8).toFixed(1)}" width="${(r * 1.6).toFixed(1)}" height="${(r * 1.6).toFixed(1)}" preserveAspectRatio="xMidYMid meet" clip-path="url(#${clip})"/>`);
      } else {
        bug.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${team === "own" ? TEAM.own : "#c3ccdc"}"/>`);
        bug.push(text(cx, cy, initials(name), px * 0.7, INK, "middle"));
      }
      x += slab;
    };
    bugBox = box(x, y, x + total, y + px * 0.25 + h);
    bug.push(`<rect x="${x.toFixed(1)}" y="${y + px * 0.25}" width="${total.toFixed(1)}" height="${h}" rx="${px * 0.3}" fill="#000" fill-opacity="0.35"/>`);
    crest("own", g.ours, g.crests?.ours);
    bug.push(`<rect x="${x.toFixed(1)}" y="${y}" width="${scoreW.toFixed(1)}" height="${h}" fill="#fff" fill-opacity="0.95"/>`);
    bug.push(text(x + scoreW * 0.25, cy, String(g.score.ours), scorePx, INK, "middle"));
    bug.push(text(x + scoreW / 2, cy, "–", scorePx, `${INK}66`, "middle"));
    bug.push(text(x + scoreW * 0.75, cy, String(g.score.theirs), scorePx, INK, "middle"));
    x += scoreW;
    crest("opponent", g.theirs, g.crests?.theirs);
    clockBox = box(x, y, x + clockW, y + h);
    clock.push(`<rect x="${x.toFixed(1)}" y="${y}" width="${clockW.toFixed(1)}" height="${h}" fill="#000" fill-opacity="0.75"/>`);
    clock.push(text(x + px * 0.6, cy, g.clock, px, "#ffffffd9"));
  }
  // Strap, low on the left: 2.5% in, its foot 4% up (a still has no video controls to clear).
  const spx = Math.round(W * 0.0155), sh = Math.round(spx * 2.25), sx0 = Math.round(W * 0.025), sy = Math.round(H * 0.96) - sh;
  const strapBox = box(sx0, sy, W, sy + sh + spx * 0.3);
  if (g.call) {
    const px = spx, h = sh, x0 = sx0, y = sy, cy = y + h / 2, slant = px * 0.55;
    const name = g.call.team ? (g.call.name ?? (g.call.team === "own" ? "Our team" : "Opponent")).toUpperCase() : "";
    const title = g.call.label.toUpperCase();
    const teamW = name ? px * 0.9 + measure(name, px) + px * 1.4 : px * 1.1;
    const titleW = px * 1.25 + measure(title, px) + px * 1.1;
    const colour = g.call.team ? TEAM[g.call.team] : TEAM.none;
    strap.push(`<polygon points="${x0},${y + px * 0.3} ${x0 + teamW + titleW - slant},${y + px * 0.3} ${x0 + teamW + titleW - slant},${y + h + px * 0.3} ${x0},${y + h + px * 0.3}" fill="#000" fill-opacity="0.3"/>`);
    strap.push(`<polygon points="${x0},${y} ${x0 + teamW},${y} ${x0 + teamW - slant},${y + h} ${x0},${y + h}" fill="${colour}"/>`);
    strap.push(`<polygon points="${x0 + teamW},${y} ${x0 + teamW + titleW - slant},${y} ${x0 + teamW + titleW - slant},${y + h} ${x0 + teamW - slant},${y + h}" fill="${INK}" fill-opacity="0.9"/>`);
    if (name) strap.push(text(x0 + px * 0.9, cy, name, px, INK));
    strap.push(text(x0 + teamW - slant + px * 1.25, cy, title, px, "#fff"));
  }
  return { bug: bug.join(""), bugBox, clock: clock.join(""), clockBox, strap: strap.join(""), strapBox };
}

/** One piece as its own SVG, cut to its box (the export's images). */
export function pieceSvg(body: string, b: Box): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${b.x} ${b.y} ${b.w} ${b.h}" width="${b.w}" height="${b.h}">${body}</svg>`;
}

/** The clock's slab width for a set of clock labels: the widest, so it never moves. */
export function clockSlabWidth(labels: Iterable<string>, measure: Measure = estimate): number {
  const px = Math.round(BW * 0.0145);
  let widest = 0;
  for (const label of labels) widest = Math.max(widest, measure(label, px));
  return widest + px * 1.2;
}

/** The graphics as an SVG over a 1920x1080 frame, for the screenshot: the same score bug and
 *  strap as on screen (BroadcastOverlay.tsx), at the places and sizes they take there. */
export function broadcastSvg(g: BroadcastGraphic, measure: Measure = estimate): string {
  const p = broadcastPieces(g, measure);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BW} ${BH}" width="${BW}" height="${BH}">${p.bug}${p.clock}${p.strap}</svg>`;
}

/** The graphic as the screenshot draws it, from what the overlay shows. */
export function broadcastGraphic(ours: string, theirs: string, score: ScoreNow, clock: string, call: LiveCall | null): BroadcastGraphic {
  return { ours, theirs, score, clock,
    call: call && { label: call.label, team: call.team, name: call.team === "own" ? ours : call.team === "opponent" ? theirs : undefined } };
}
