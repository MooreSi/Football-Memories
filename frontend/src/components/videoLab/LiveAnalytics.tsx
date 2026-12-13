import { useId } from "react";
import type { AnalyticsTag } from "./analyticsTags";
import type { Pt, Scene } from "./analyticsGraphic";
import type { HudlTag } from "./hudlTags";
import { TEAM_COLOUR } from "./LabVideo";
import { teamName, type Team, type VeoTags } from "./labTypes";
import { appCallAt, referenceCallAt, type LiveCall } from "./liveCalls";
import { preMatch } from "../../lib/broadcast";
import type { PitchSource } from "./livePitch";
import type { PitchSize } from "./metres";

/* Spec 980: the app's analytics on the video. Top right, a pill with the call at the playhead and,
 * under it, the club's own tag for the same moment (Hudl's or Veo's, in their words) while there is
 * one. With the graphics switched on, the call is also drawn: an arrow for a pass, a shaded zone for
 * an entry, a strap for a restart or a goal. Possession is never called (spec 1270). The geometry is
 * analyticsGraphic.ts; this file only paints it. Sizes follow the player's width (container units). */

/** What a video player needs to show the calls: the app's tags, the club's tags, and for the
 *  graphic the switch and the pitch placement the tags were read with. */
export type Live = { analytics: AnalyticsTag[]; hudl?: HudlTag[] | null; veo?: VeoTags; graphics: boolean; source?: PitchSource | null; size?: PitchSize;
  /** The match's kick-off in this run's time; before it the app calls and draws nothing (owner rule,
   *  13 December 2026). Null or absent when it is not known. */
  kickOff?: number | null };
export type Calls = { app: LiveCall | null; reference: LiveCall | null; preMatch?: boolean };

/** The calls at the playhead; null on a run with no analytics and no club tags (nothing to show at all). */
export function liveAt(live: Live, now: number): Calls | null {
  if (!live.analytics.length && !live.hudl?.length && !live.veo?.events.length && !live.veo?.highlights.length) return null;
  const early = preMatch(now, live.kickOff);
  const app = early ? null : appCallAt(live.analytics, now);
  return { app, reference: referenceCallAt(live.hudl, live.veo, now, app?.type ?? null), ...(early ? { preMatch: true } : {}) };
}

const colourOf = (team: Team | null) => (team ? TEAM_COLOUR[team] : TEAM_COLOUR.none);
const said = (call: LiveCall | null) => (call ? [call.team ? teamName(call.team) : null, call.label].filter(Boolean).join(", ") : "no call");

function Pill({ call, badge, name, idle = "No call" }: { call: LiveCall | null; badge: "App" | "Hudl" | "Veo"; name: string; idle?: string }) {
  return <div role="group" aria-label={`${name}: ${call ? said(call) : idle === "No call" ? "no call" : idle}`} className="flex items-center gap-[0.5em] rounded-full border border-white/15 bg-ink-950/80 py-[0.28em] pl-[0.32em] pr-[0.9em] font-semibold leading-none text-white shadow-lg shadow-black/40 backdrop-blur-sm">
    <span className={`rounded-full px-[0.65em] py-[0.34em] text-[0.72em] uppercase tracking-[0.14em] ${badge === "App" ? "bg-accent/20 text-accent" : "bg-white/10 text-fg-muted"}`}>{badge}</span>
    {call?.team && <span className="flex items-center gap-[0.4em] text-white/85"><span aria-hidden className="h-[0.62em] w-[0.62em] rounded-full" style={{ background: TEAM_COLOUR[call.team] }} />{teamName(call.team)}</span>}
    {call?.team && <span aria-hidden className="h-[1em] w-px bg-white/25" />}
    <span className={`uppercase tracking-wide ${call ? "" : "text-fg-muted"}`}>{call ? call.label : idle}</span>
    {call && badge !== "App" && call.also > 0 && <span className="text-[0.8em] font-normal text-fg-muted" title={`${call.also} more ${badge} ${call.also === 1 ? "tag is" : "tags are"} in force at this moment`}>+{call.also}</span>}
  </div>;
}

/** Also the match page's broadcast strap (owner request 3 December 2026), which names the clubs:
 *  `name` replaces "Our team" / "Opponent" and `label` the group's accessible name. */
// Fixed colours, not theme tokens: the Light theme turns ink-950 pale, and a strap over video
// must read the same in every theme.
export function Strap({ call, strap, opacity, top = false, name, label = "Analytics strap", at }: { call: LiveCall; strap: NonNullable<Scene["strap"]>; opacity: number; top?: boolean; name?: string; label?: string; at?: string }) {
  // A lower third: the team on a slab of its colour, the call beside it, a figure where there is one.
  // On the whole-pitch strip it sits at the top instead: the video's controls fill the bottom of so short a picture.
  const slant = "0.55em";
  return <div role="group" aria-label={label} data-place={top ? "top" : "bottom"} className={`pointer-events-none absolute ${at ?? (top ? "left-[1.5%] top-[6%]" : "bottom-[15%] left-[3%]")} flex items-stretch text-[length:clamp(10px,1.55cqw,18px)] font-extrabold uppercase leading-none drop-shadow-[0_6px_14px_rgba(0,0,0,0.55)]`} style={{ opacity }}>
    <span className={`flex items-center text-[#060a14] ${call.team ? "pl-[0.9em] pr-[1.4em]" : "w-[1.1em]"}`} style={{ background: colourOf(call.team), clipPath: `polygon(0 0, 100% 0, calc(100% - ${slant}) 100%, 0 100%)` }}>{call.team ? name ?? teamName(call.team) : ""}</span>
    <span className="flex items-center bg-[#060a14]/90 py-[0.62em] pl-[1.25em] pr-[1.1em] tracking-wide text-white" style={{ marginLeft: `-${slant}`, clipPath: `polygon(${slant} 0, 100% 0, 100% 100%, 0 100%)` }}>{strap.title}</span>
    {strap.detail && <span className="flex items-center bg-white/95 px-[0.8em] tabular-nums normal-case text-[#060a14]">{strap.detail}</span>}
  </div>;
}

/** The pills (always, when the run has anything to call) and the strap (only with a scene, so only
 *  with the graphics on). Sits over the whole player; takes no clicks. */
export function LiveCallouts({ calls, scene }: { calls: Calls | null; scene: Scene | null }) {
  if (!calls) return null;
  return <>
    <div role="group" aria-label="Live analytics" className="pointer-events-none absolute right-[2.5%] top-[4%] flex flex-col items-end gap-[0.45em] text-[length:clamp(11px,1.5cqw,16px)]">
      <Pills calls={calls} />
    </div>
    <LiveStrap calls={calls} scene={scene} />
  </>;
}

function Pills({ calls }: { calls: Calls }) {
  const club = calls.reference?.source === "hudl" ? "Hudl" : "Veo";
  return <>
    <Pill call={calls.app} badge="App" name="Analytics now" idle={calls.preMatch ? "Pre-match" : undefined} />
    {calls.reference && <Pill call={calls.reference} badge={club} name={`${club} tag now`} />}
  </>;
}

/** The pills as a bar of the player, for a picture too short to carry them: the whole-pitch view is
 *  about 3.6 wide to 1 high, and two pills stacked over it hid half of it (seen on a real run). The
 *  club's pill sits beside the app's and wraps under it when the player is narrow. */
export function LivePillBar({ calls }: { calls: Calls | null }) {
  if (!calls) return null;
  return <div role="group" aria-label="Live analytics" className="flex flex-wrap items-center justify-end gap-[0.45em] bg-ink-950 px-[1.5%] py-[0.5em] text-[length:clamp(11px,1.5cqw,16px)]">
    <Pills calls={calls} />
  </div>;
}

/** The strap alone (only with a scene, so only with the graphics on). */
export function LiveStrap({ calls, scene, top }: { calls: Calls | null; scene: Scene | null; top?: boolean }) {
  return calls?.app && scene?.strap ? <Strap call={calls.app} strap={scene.strap} opacity={scene.opacity} top={top} /> : null;
}

const points = (list: Pt[]) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The graphic of the call, over the picture, in frame pixels. `now` only moves the dashes and chevrons. */
export function AnalyticsGraphic({ scene, call, w, h, now, fill = false }: { scene: Scene; call: LiveCall; w: number; h: number; now: number;
  /** Fill the picture it sits on (the whole-pitch view, about 3.6 to 1) instead of a 16:9 layer. */
  fill?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const colour = colourOf(call.team), ink = "#060a14";
  const { arrow, zone, halo } = scene;
  const chip = (x: number, y: number, label: string, value: string | null, kind: string, align: "centre" | "left" | "right" = "centre") => {
    const fs = h / 44, text = label.toUpperCase(), width = (text.length * 0.7 + (value ? value.length * 0.62 + 0.9 : 0) + 1.7) * fs, height = fs * 1.8;
    const left = clamp(align === "left" ? x : align === "right" ? x - width : x - width / 2, w * 0.01, w * 0.99 - width), top = clamp(y - height / 2, h * 0.02, h * 0.9);
    return <g data-graphic={kind}>
      <rect x={left} y={top + h / 300} width={width} height={height} rx={fs * 0.3} fill="black" fillOpacity={0.35} filter={`url(#${id}-soft)`} />
      <rect x={left} y={top} width={width} height={height} rx={fs * 0.3} fill={ink} fillOpacity={0.92} stroke={colour} strokeOpacity={0.9} strokeWidth={h / 700} />
      <rect x={left + fs * 0.22} y={top + fs * 0.32} width={fs * 0.2} height={height - fs * 0.64} rx={fs * 0.1} fill={colour} />
      <text x={left + fs * 0.8} y={top + height / 2} dominantBaseline="central" fill="white" fontSize={fs} fontWeight={800} letterSpacing={fs * 0.06}>{text}{value && <tspan dx={fs * 0.55} fill={colour} fontWeight={700} letterSpacing={0}>{value}</tspan>}</text>
    </g>;
  };
  const shaftEnd: Pt | null = arrow ? [(arrow.outline[1][0] + arrow.outline[5][0]) / 2, (arrow.outline[1][1] + arrow.outline[5][1]) / 2] : null;
  return <svg role="img" aria-label={`Analytics graphic: ${said(call)}`} className={`pointer-events-none absolute ${fill ? "inset-0 h-full" : "inset-x-0 top-0 aspect-video"} w-full`} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid meet" style={{ opacity: scene.opacity }}>
    <defs>
      {arrow && <linearGradient id={`${id}-shaft`} gradientUnits="userSpaceOnUse" x1={arrow.tail[0]} y1={arrow.tail[1]} x2={arrow.tip[0]} y2={arrow.tip[1]}>
        <stop offset="0" stopColor={colour} stopOpacity="0.3" /><stop offset="0.45" stopColor={colour} stopOpacity="0.88" /><stop offset="1" stopColor={colour} stopOpacity="1" />
      </linearGradient>}
      <radialGradient id={`${id}-spot`}><stop offset="0.3" stopColor={colour} stopOpacity="0" /><stop offset="1" stopColor={colour} stopOpacity="0.5" /></radialGradient>
      <filter id={`${id}-soft`} x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation={h / 240} /></filter>
    </defs>
    {zone && <g data-graphic="zone">
      <polygon points={points(zone.outline)} fill={colour} fillOpacity={0.26} stroke={colour} strokeOpacity={0.95} strokeWidth={h / 300} strokeLinejoin="round" />
      {zone.chevrons.map((c, i) => <polyline key={i} points={points(c)} fill="none" stroke="white" strokeOpacity={0.85} strokeWidth={h / 150} strokeLinecap="round" strokeLinejoin="round" />)}
    </g>}
    {zone && chip(clamp(zone.centre[0], w * 0.12, w * 0.88), clamp(zone.centre[1] - h / 8, h * 0.15, h * 0.8), call.label, null, "zone-label")}
    {scene.rings.map((r, i) => {
      const s = clamp(r.rx * 0.36, h / 110, h / 45), lift = h / 70 + Math.sin(now * 5) * (h / 450), tip = r.top - lift;
      return <g key={i} data-graphic="ring">
        <ellipse cx={r.cx} cy={r.cy} rx={r.rx} ry={r.ry} fill={`url(#${id}-spot)`} />
        <ellipse cx={r.cx} cy={r.cy} rx={r.rx} ry={r.ry} fill="none" stroke="black" strokeOpacity={0.4} strokeWidth={h / 150} />
        <ellipse cx={r.cx} cy={r.cy} rx={r.rx} ry={r.ry} fill="none" stroke={colour} strokeWidth={h / 240} />
        <ellipse cx={r.cx} cy={r.cy} rx={r.rx * 1.24} ry={r.ry * 1.24} fill="none" stroke="white" strokeOpacity={0.85} strokeWidth={h / 520} strokeDasharray={`${r.rx * 0.5} ${r.rx * 0.3}`} strokeDashoffset={-now * r.rx * 0.9} />
        {r.pointer && <path data-graphic="pointer" d={`M${r.cx - s},${tip - s * 1.5} L${r.cx + s},${tip - s * 1.5} L${r.cx},${tip} Z`} fill={colour} stroke="white" strokeWidth={h / 600} strokeLinejoin="round" />}
      </g>;
    })}
    {arrow && shaftEnd && <g data-graphic="arrow">
      <polygon points={points(arrow.outline)} fill="black" fillOpacity={0.45} transform={`translate(0 ${h / 200})`} filter={`url(#${id}-soft)`} />
      <polygon points={points(arrow.outline)} fill={colour} fillOpacity={0.55} filter={`url(#${id}-soft)`} />
      <polygon points={points(arrow.outline)} fill={`url(#${id}-shaft)`} stroke="white" strokeOpacity={0.9} strokeWidth={h / 620} strokeLinejoin="round" />
      <line x1={arrow.tail[0]} y1={arrow.tail[1]} x2={shaftEnd[0]} y2={shaftEnd[1]} stroke="white" strokeOpacity={0.6} strokeWidth={h / 650} strokeDasharray={`${h / 60} ${h / 45}`} strokeDashoffset={-now * (h / 9)} />
    </g>}
    {halo && <g data-graphic="halo">
      <circle cx={halo.cx} cy={halo.cy} r={halo.r} fill="none" stroke="black" strokeOpacity={0.4} strokeWidth={h / 200} />
      <circle cx={halo.cx} cy={halo.cy} r={halo.r} fill="none" stroke={colour} strokeWidth={h / 300} />
      <circle cx={halo.cx} cy={halo.cy} r={halo.r * (1.5 + 0.2 * Math.sin(now * 6))} fill="none" stroke="white" strokeOpacity={0.5} strokeWidth={h / 600} />
    </g>}
    {scene.chip && chip(scene.chip.x, scene.chip.y, scene.chip.label, scene.chip.value, "chip", scene.chip.align)}
  </svg>;
}
