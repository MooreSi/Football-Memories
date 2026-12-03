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
      const lead = (t.type ? LEAD_S[t.type] : undefined) ?? LEAD_BY_LABEL[t.label];
      if (lead === undefined || t.end_s - t.time_s <= lead) return t;
      const at = t.time_s + lead;
      return { ...t, time_s: at, end_s: Math.min(t.end_s, at + (t.type === "goal" ? GOAL_UP_S : UP_S)) };
    });
}

/** Veo's team events (they carry a side) and its highlights, in the shape the call picker reads. */
export function veoBroadcastTags(match: Pick<VeoMatch, "team_data" | "moments">): VeoTags {
  return {
    events: (match.team_data?.events ?? []).filter(e => Number.isFinite(e.time_s)).map((e, i) => ({
      id: `${e.type}-${i}`, type: e.type.toLowerCase(), time_s: e.time_s, side: e.side ?? undefined })),
    highlights: (match.moments ?? []).map(h => ({ source_id: h.id, source_label: h.category.toLowerCase(), time_s: h.time_s })),
  };
}

/** The moment to show at t, from Hudl's tags or Veo's. */
export function broadcastCallAt(tags: { hudl?: HudlTag[]; veo?: VeoTags }, t: number): LiveCall | null {
  return tags.hudl ? hudlCallAt(tags.hudl, t) : veoCallAt(tags.veo, t);
}

/** The clock on the score bug: time into the half when the halves are known (Veo gives them),
 *  else the video's own time. */
export function matchClock(t: number, halves?: number[][] | null): string {
  if (!halves?.length) return formatClock(t);
  if (t < halves[0][0]) return "Pre-match";
  for (let i = 0; i < halves.length; i++) {
    const [from, to] = halves[i];
    if (t >= from && t <= to) return `${i + 1}H ${formatClock(t - from)}`;
    if (t > to && i + 1 < halves.length && t < halves[i + 1][0]) return i === 0 ? "HT" : "Break";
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

/** The graphics as an SVG over a 1920x1080 frame, for the screenshot: the same score bug and
 *  strap as on screen (BroadcastOverlay.tsx), at the places and sizes they take there. */
export function broadcastSvg(g: BroadcastGraphic, measure: Measure = estimate): string {
  const W = 1920, H = 1080, parts: string[] = [];
  const text = (x: number, y: number, value: string, px: number, fill: string, anchor = "start") =>
    `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill="${fill}" font-family="${FONT}" font-size="${px}" font-weight="800" letter-spacing="${(px * 0.04).toFixed(1)}" dominant-baseline="central" text-anchor="${anchor}">${esc(value)}</text>`;
  // Score bug, top right: 2.5% in, 4% down, text 1.45% of the width (as on screen); a crest, the
  // score, the other crest, the clock.
  {
    const px = Math.round(W * 0.0145), h = Math.round(px * 2.1), y = Math.round(H * 0.04), cy = y + h / 2;
    const scorePx = px * 1.12, scoreW = scorePx * 1.4 * 2 + px * 1.2, clockW = measure(g.clock, px) + px * 1.2, slab = h * 1.05;
    const total = slab + scoreW + slab + clockW;
    let x = Math.round(W * 0.975 - total);
    const crest = (team: "own" | "opponent", name: string, url: string | null | undefined) => {
      const r = h * 0.4, cx = x + slab / 2, clip = `crest-${team}`;
      parts.push(`<rect x="${x.toFixed(1)}" y="${y}" width="${slab.toFixed(1)}" height="${h}" fill="${INK}" fill-opacity="0.9"/>`);
      parts.push(`<rect x="${(x + slab * 0.15).toFixed(1)}" y="${(y + h - px * 0.16).toFixed(1)}" width="${(slab * 0.7).toFixed(1)}" height="${(px * 0.16).toFixed(1)}" fill="${TEAM[team]}"/>`);
      if (url) {
        parts.push(`<clipPath id="${clip}"><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}"/></clipPath>`);
        parts.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="#f1f3f7"/>`);
        parts.push(`<image href="${esc(url)}" x="${(cx - r * 0.8).toFixed(1)}" y="${(cy - r * 0.8).toFixed(1)}" width="${(r * 1.6).toFixed(1)}" height="${(r * 1.6).toFixed(1)}" preserveAspectRatio="xMidYMid meet" clip-path="url(#${clip})"/>`);
      } else {
        parts.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${team === "own" ? TEAM.own : "#c3ccdc"}"/>`);
        parts.push(text(cx, cy, initials(name), px * 0.7, INK, "middle"));
      }
      x += slab;
    };
    parts.push(`<rect x="${x.toFixed(1)}" y="${y + px * 0.25}" width="${total.toFixed(1)}" height="${h}" rx="${px * 0.3}" fill="#000" fill-opacity="0.35"/>`);
    crest("own", g.ours, g.crests?.ours);
    parts.push(`<rect x="${x.toFixed(1)}" y="${y}" width="${scoreW.toFixed(1)}" height="${h}" fill="#fff" fill-opacity="0.95"/>`);
    parts.push(text(x + scoreW * 0.25, cy, String(g.score.ours), scorePx, INK, "middle"));
    parts.push(text(x + scoreW / 2, cy, "–", scorePx, `${INK}66`, "middle"));
    parts.push(text(x + scoreW * 0.75, cy, String(g.score.theirs), scorePx, INK, "middle"));
    x += scoreW;
    crest("opponent", g.theirs, g.crests?.theirs);
    parts.push(`<rect x="${x.toFixed(1)}" y="${y}" width="${clockW.toFixed(1)}" height="${h}" fill="#000" fill-opacity="0.75"/>`);
    parts.push(text(x + px * 0.6, cy, g.clock, px, "#ffffffd9"));
  }
  // Strap, low on the left: 2.5% in, its foot 4% up (a still has no video controls to clear).
  if (g.call) {
    const px = Math.round(W * 0.0155), h = Math.round(px * 2.25), x0 = Math.round(W * 0.025), y = Math.round(H * 0.96) - h, cy = y + h / 2, slant = px * 0.55;
    const name = g.call.team ? (g.call.name ?? (g.call.team === "own" ? "Our team" : "Opponent")).toUpperCase() : "";
    const title = g.call.label.toUpperCase();
    const teamW = name ? px * 0.9 + measure(name, px) + px * 1.4 : px * 1.1;
    const titleW = px * 1.25 + measure(title, px) + px * 1.1;
    const colour = g.call.team ? TEAM[g.call.team] : TEAM.none;
    parts.push(`<polygon points="${x0},${y + px * 0.3} ${x0 + teamW + titleW - slant},${y + px * 0.3} ${x0 + teamW + titleW - slant},${y + h + px * 0.3} ${x0},${y + h + px * 0.3}" fill="#000" fill-opacity="0.3"/>`);
    parts.push(`<polygon points="${x0},${y} ${x0 + teamW},${y} ${x0 + teamW - slant},${y + h} ${x0},${y + h}" fill="${colour}"/>`);
    parts.push(`<polygon points="${x0 + teamW},${y} ${x0 + teamW + titleW - slant},${y} ${x0 + teamW + titleW - slant},${y + h} ${x0 + teamW - slant},${y + h}" fill="${INK}" fill-opacity="0.9"/>`);
    if (name) parts.push(text(x0 + px * 0.9, cy, name, px, INK));
    parts.push(text(x0 + teamW - slant + px * 1.25, cy, title, px, "#fff"));
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${parts.join("")}</svg>`;
}

/** The graphic as the screenshot draws it, from what the overlay shows. */
export function broadcastGraphic(ours: string, theirs: string, score: ScoreNow, clock: string, call: LiveCall | null): BroadcastGraphic {
  return { ours, theirs, score, clock,
    call: call && { label: call.label, team: call.team, name: call.team === "own" ? ours : call.team === "opponent" ? theirs : undefined } };
}
