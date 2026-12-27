import type { PitchBasis } from "./officials";
import { useMemo, useState, type RefObject } from "react";
import { clock, teamName, type Assignment, type Observation } from "./labTypes";
import { TEAM_COLOUR, colourFor, useFrameTime } from "./LabVideo";
import { PITCH_PRESETS, trackMovement, type PitchSize } from "./metres";
import { ballPath, pitchSource, playersAt, pointAt, sidelineTracks, trackPaths, trailOf, type PitchPoint, type PitchSource } from "./livePitch";
import { pathMovement } from "./veoPitch";
import type { BallPoint } from "./ball";
import { tagText } from "./NumberTag";
import type { ShirtNumber } from "./shirtNumbers";
import type { TagSeen } from "./squadNumbers";
import type { Camera, PitchKeyframe } from "./pitch";
import type { AnalyticsTag } from "./analyticsTags";
import type { HudlRun } from "./hudlTags";
import { AnalyticsSummary } from "./AnalyticsSummary";
import { marksBox, type BoxShare } from "./penaltyBox";
import { shapedAt, type BoxShape, type Quads } from "./boxShapes";

/** Spec 880: a whole-pitch Veo run. Veo's homography places the follow-cam (the ball) exactly, and the
 * panorama's pitch tracks (metres) are everyone on the pitch; `infoAt` gives a track's team at a moment
 * from its follow-cam link, an earlier link, or the kit you taught, and says which. */
export type VeoPitchView = {
  source: PitchSource; paths: Map<number, PitchPoint[]>; size: PitchSize;
  /** App spec 910: your confirmed corners or pitch marks place the pitch (at the size you choose), not Veo's calibration. */
  corrected?: boolean; veoSize?: PitchSize;
  infoAt: (id: number, time: number) => { info?: Assignment; basis: PitchBasis };
  followOf: (id: number, time: number) => number | null;
  pitchOf: (follow: number, time: number) => number | null;
};
type Props = {
  rows: Observation[]; camera: Camera | null; marks: PitchKeyframe[]; size: PitchSize | null; at: number;
  /** Spec 1150: the game's part of the painted pitch, used until you choose a size. */
  automaticSize?: PitchSize | null;
  /** A whole-pitch Veo run: everyone from the panorama, exact metres from Veo (spec 880). */
  veo?: VeoPitchView;
  teams: Map<number, Assignment>; selected: number | null;
  /** Choose the pitch size; left out where nothing can be changed (a published match's 2D view), the size is only shown. */
  onSize?: (size: PitchSize | null) => void;
  /** Team at a moment: a tracklet's kit can change when the tracker swaps people. */
  teamAt?: (track: number, time: number) => Assignment | undefined;
  onSelect?: (track: number) => void;
  videoRef?: RefObject<HTMLVideoElement | null>;
  /** Where run time 0 is in `videoRef`'s time (another page's player showing the whole match). */
  shift?: number;
  ball?: BallPoint[]; frame?: { w: number; h: number };
  /** Show everyone: include people standing along the touchlines (parents, coaches). */
  everyone?: boolean;
  /** Shirt numbers: yours, else the automatic reading. */
  numbers?: Map<number, ShirtNumber>;
  /** Spec 1750: our numbered players by whole-pitch track at a moment, as on the video (`shirts`: the shirt's number
   *  rather than the app's own). They come before `numbers`. */
  players?: { at: (now: number) => Map<number, TagSeen>; shirts: boolean };
  /** Pitch analytics tags read off this pitch (analyticsTags.ts), summarised under it. */
  analytics?: AnalyticsTag[];
  /** Spec 1850: they are the whole match's, not only this run's. */
  wholeMatch?: boolean;
  /** Spec 1850: where this run starts in the match, for a clock in match time. */
  matchFrom?: number;
  /** A run made from a Hudl match: Hudl's own tags for the same minutes, compared in the summary. */
  hudl?: HudlRun;
  /** Spec 1480: the penalty boxes you shaped on the video. */
  shapes?: BoxShape[];
};
type View = "live" | "own" | "opponent";
const COLS = 12, ROWS = 8;
/** Drawn shape until the owner picks the real size; youth pitch sizes vary (positions are relative). */
const ASSUMED: PitchSize = PITCH_PRESETS[2].size;
const NO_REF = { current: null };

function who(info?: Assignment) {
  if (info?.role === "referee") return "Referee";
  if (info?.role === "other") return "Not a player";
  if (!info?.team) return "Unassigned person";
  return `${teamName(info.team)} ${info.role === "goalkeeper" ? "goalkeeper" : "player"}`;
}

/** Pitch lines scaled from the full-size proportions (youth pitches shrink every marking); the
 * penalty boxes at the size you set in the pitch line editor, when you have set one (spec 1040), and an
 * end you shaped on the video as you shaped it (`quads`, spec 1480). */
export function Markings({ l, w, line, size, quads }: { l: number; w: number; line: number; size?: BoxShare | null; quads?: Partial<Quads> }) {
  const box = { d: l * (size?.depth ?? 0.157), h: w * (size?.width ?? 0.593) }, six = { d: l * 0.052, h: w * 0.269 }, spot = l * 0.105, r = Math.min(9.15, w * 0.15), goal = w * 0.11;
  const reach = r > box.d - spot ? Math.sqrt(r * r - (box.d - spot) ** 2) : 0;
  return <g fill="none" stroke="white" strokeOpacity={0.85} strokeWidth={line}>
    <rect x={0} y={0} width={l} height={w} />
    <line x1={l / 2} y1={0} x2={l / 2} y2={w} />
    <circle cx={l / 2} cy={w / 2} r={r} />
    <circle cx={l / 2} cy={w / 2} r={line * 1.2} fill="white" />
    {[0, 1].map(end => { const x = (d: number) => end ? l - d : d, sweep = end ? 0 : 1, quad = quads?.[end ? "Right" : "Left"];
      return <g key={end}>
        {quad ? <polygon points={quad.map(([u, v]) => `${u * l},${w - v * w}`).join(" ")} aria-label={`${end ? "Right" : "Left"} penalty box as you shaped it`} />
          : <rect x={Math.min(x(0), x(box.d))} y={(w - box.h) / 2} width={box.d} height={box.h} />}
        <rect x={Math.min(x(0), x(six.d))} y={(w - six.h) / 2} width={six.d} height={six.h} />
        <circle cx={x(spot)} cy={w / 2} r={line * 1.2} fill="white" />
        {!quad && reach > 0 && <path d={`M ${x(box.d)} ${w / 2 - reach} A ${r} ${r} 0 0 ${sweep} ${x(box.d)} ${w / 2 + reach}`} />}
        <rect x={end ? l : -1.2} y={(w - goal) / 2} width={1.2} height={goal} strokeOpacity={0.6} />
      </g>; })}
  </g>;
}

function Marker({ x, y, r, info, selected, shirt, tag, faint = false }: { x: number; y: number; r: number; info?: Assignment; selected: boolean; shirt?: ShirtNumber; /** The player's number and whether it is sure. */ tag?: { text: string; sure: boolean }; faint?: boolean }) {
  const colour = colourFor(info), ring = selected ? "white" : "#0b1220", sw = r * (selected ? 0.3 : 0.18);
  const label = tag ? tag.text : shirt ? String(shirt.number) : info?.role === "goalkeeper" ? "GK" : info?.role === "referee" ? "R" : "";
  const shape = info?.role === "referee"
    ? <polygon points={`${x},${y - r * 1.15} ${x + r * 1.15},${y} ${x},${y + r * 1.15} ${x - r * 1.15},${y}`} fill={colour} stroke={ring} strokeWidth={sw} />
    : info?.team === "opponent"
      ? <polygon points={`${x},${y - r * 1.25} ${x + r * 1.15},${y + r * 0.8} ${x - r * 1.15},${y + r * 0.8}`} fill={colour} stroke={ring} strokeWidth={sw} strokeLinejoin="round" />
      : <circle cx={x} cy={y} r={info?.team ? r : r * 0.7} fill={colour} fillOpacity={info?.team ? 1 : 0.75} stroke={ring} strokeWidth={sw} />;
  return <g opacity={faint ? 0.55 : 1}>{selected && <circle cx={x} cy={y} r={r * 1.9} fill="white" fillOpacity={0.18} />}{shape}
    {label && <text x={x} y={y + (info?.team === "opponent" ? r * 0.25 : 0)} fontSize={r * (label.length > 1 ? 0.8 : 0.95)} fontWeight={700} textAnchor="middle" dominantBaseline="central" fill="#0b1220" fillOpacity={(tag ? !tag.sure : shirt?.source === "read") ? 0.78 : 1} pointerEvents="none">{label}</text>}</g>;
}

/** Spec 610 + live 2D pitch: everyone's position moving with the video, team heat maps and the
 * selected person's running. Builds from the automatic outline as soon as a match is analysed. */
export function PitchMap({ rows, camera, marks, size, automaticSize = null, at, teams, selected, onSize, teamAt, onSelect, videoRef, shift = 0, ball, frame, everyone = false, numbers, players, analytics, wholeMatch, matchFrom, hudl, veo, shapes = [] }: Props) {
  const [view, setView] = useState<View>("live");
  const [custom, setCustom] = useState(false);
  const now = useFrameTime(videoRef ?? NO_REF, at, shift);
  const sized = size ?? automaticSize;
  const drawn = veo?.size ?? sized ?? ASSUMED;
  const known = veo ? veo.size : sized;
  const preset = size && PITCH_PRESETS.find(p => p.size.length_m === size.length_m && p.size.width_m === size.width_m);
  const source = useMemo(() => veo?.source ?? (camera ? pitchSource(camera, marks, drawn) : null), [veo, camera, marks, drawn]);
  const allPaths = useMemo(() => veo ? veo.paths : source ? trackPaths(rows, source) : new Map<number, PitchPoint[]>(), [veo, rows, source]);
  const sideline = useMemo(() => everyone ? new Set<number>() : sidelineTracks(allPaths, drawn, id => !veo && teams.get(id)?.source === "you"), [allPaths, drawn, teams, everyone, veo]);
  // On a whole-pitch run the selected follow-cam person is the pitch track linked to them now.
  const selectedPitch = veo && selected !== null ? veo.pitchOf(selected, at) : null;
  const keep = veo ? selectedPitch : selected;
  const paths = useMemo(() => sideline.size ? new Map([...allPaths].filter(([id]) => !sideline.has(id) || id === keep)) : allPaths, [allPaths, sideline, keep]);
  const ballTrack = useMemo(() => source && ball?.length ? ballPath(ball, source, frame?.w ?? 1920, frame?.h ?? 1080) : [], [ball, source, frame?.w, frame?.h]);
  const heat = useMemo(() => {
    if (view === "live") return null;
    const grid = Array.from({ length: ROWS }, () => new Array<number>(COLS).fill(0));
    for (const [track, path] of paths) {
      const fixed = veo ? undefined : teams.get(track);
      if (!veo && (fixed?.team !== view || fixed.role === "referee" || fixed.role === "other")) continue;
      for (const p of path) {
        if (veo) { const t = veo.infoAt(track, p.time_s).info; if (t?.team !== view || t.role === "referee" || t.role === "other") continue; }
        if (p.x >= 0 && p.y >= 0 && p.x < drawn.length_m && p.y < drawn.width_m) grid[Math.floor((p.y / drawn.width_m) * ROWS)][Math.floor((p.x / drawn.length_m) * COLS)] += 1;
      }
    }
    return grid;
  }, [paths, teams, view, drawn, veo]);
  const moved = useMemo(() => veo ? (selectedPitch !== null && veo.paths.get(selectedPitch) ? pathMovement(veo.paths.get(selectedPitch)!) : undefined)
    : sized && camera && source?.exact && selected !== null ? trackMovement(rows.filter(r => r.track_id === selected), camera, marks, sized).get(selected) : undefined, [veo, selectedPitch, rows, camera, marks, sized, source, selected]);
  const tags = useMemo(() => view === "live" ? players?.at(now) : undefined, [players, now, view]);
  const l = drawn.length_m, w = drawn.width_m, line = Math.max(l, w) / 250, r = Math.max(l, w) / 60;
  // A numbered player is on the map even where a short track by the touchline looks like somebody watching (spec 1750).
  const numbered = tags && sideline.size ? new Map([...tags.keys()].flatMap(id => sideline.has(id) && id !== keep && allPaths.has(id) ? [[id, allPaths.get(id)!] as const] : [])) : null;
  const live = view === "live" ? [...playersAt(paths, now), ...(numbered ? playersAt(numbered, now) : [])].filter(p => p.x > -2 && p.y > -2 && p.x < l + 2 && p.y < w + 2)
    .map(p => { const v = veo?.infoAt(p.track_id, now); return { ...p, info: v ? v.info : teamAt?.(p.track_id, now) ?? teams.get(p.track_id), basis: v?.basis ?? null }; })
    .filter(p => p.info?.role !== "other")
    .sort((a, b) => Number(a.track_id === keep) - Number(b.track_id === keep)) : [];
  const trail = view === "live" && keep !== null && paths.get(keep) ? trailOf(paths.get(keep)!, now, 3) : [];
  const ballNow = view === "live" && ballTrack.length ? pointAt(ballTrack, now, 0.2) : null;
  const where = (x: number, y: number) => !known ? "on the pitch" : `at ${source?.exact ? "" : "about "}${Math.round(x)} m along, ${Math.round(y)} m in`;
  const BASIS = { follow: "", earlier: " (last linked on the follow-cam)", kit: " (from kit colour)", keeper: " (goalkeeper by position)", referee: " (referee by position)" } as const;
  return <section className="panel space-y-3 p-3" aria-label="Pitch map">
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="font-semibold">Pitch map</h2>
      {view === "live" && <span className="text-xs tabular-nums text-fg-muted">{clock((matchFrom ?? 0) + now)} · {live.length} on the pitch</span>}
      {!onSize ? <span className="ml-auto text-xs text-fg-muted">Pitch {Math.round(drawn.length_m * 10) / 10} x {Math.round(drawn.width_m * 10) / 10} m</span>
        : veo && !veo.corrected ? <span className="ml-auto text-xs text-fg-muted">Veo's pitch: {Math.round(veo.size.length_m * 10) / 10} x {Math.round(veo.size.width_m * 10) / 10} m</span> : <label className="ml-auto flex items-center gap-2 text-sm">Pitch size
        <select aria-label="Pitch size" className="rounded-lg border border-line bg-ink-900 p-1 text-sm" value={custom || (size && !preset) ? "custom" : preset?.label ?? (veo ? "veo" : "")}
          onChange={e => { if (e.target.value === "custom") { setCustom(true); return; } setCustom(false); if (e.target.value === "veo") { onSize(null); return; } const p = PITCH_PRESETS.find(x => x.label === e.target.value); if (p) onSize(p.size); }}>
          {veo?.veoSize ? <option value="veo">Veo's size ({Math.round(veo.veoSize.length_m * 10) / 10} x {Math.round(veo.veoSize.width_m * 10) / 10} m)</option> : <option value="" disabled>Choose…</option>}{PITCH_PRESETS.map(p => <option key={p.label}>{p.label}</option>)}<option value="custom">Custom…</option>
        </select></label>}
      {onSize && (!veo || veo.corrected) && (custom || (size && !preset)) && <span className="flex items-center gap-1 text-sm">{(["length_m", "width_m"] as const).map(k => <input key={k} type="number" min={k === "length_m" ? 15 : 10} max={k === "length_m" ? 130 : 100} aria-label={k === "length_m" ? "Length in metres" : "Width in metres"} defaultValue={size?.[k] ?? ""} className="w-16 rounded border border-line bg-ink-900 p-1"
        onBlur={e => { const v = Number(e.target.value); if (v > 0) onSize({ length_m: k === "length_m" ? v : size?.length_m ?? 55, width_m: k === "width_m" ? v : size?.width_m ?? 37 }); }} />)} m</span>}
    </div>
    {!source ? <p className="text-sm text-fg-muted">The pitch cannot be placed yet: this run has no usable pitch outline. Mark the pitch corners or rebuild the complete pitch to see players on a 2D pitch.</p> : <>
      <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Map view">{([["live", "Live positions"], ["own", "Our team heat map"], ["opponent", "Opponent heat map"]] as [View, string][]).map(([v, label]) =>
        <button key={v} aria-pressed={view === v} onClick={() => setView(v)} className={`rounded-md border px-2 py-1 text-xs ${view === v ? "border-accent bg-accent/15" : "border-line text-fg-muted"}`}>{label}</button>)}
        {view === "live" && <span className="ml-auto flex items-center gap-3 text-xs text-fg-muted" aria-hidden>
          <span className="flex items-center gap-1"><svg width="10" height="10"><circle cx="5" cy="5" r="4.5" fill={TEAM_COLOUR.own} /></svg>Our team</span>
          <span className="flex items-center gap-1"><svg width="10" height="10"><polygon points="5,0 10,9 0,9" fill={TEAM_COLOUR.opponent} /></svg>Opponent</span>
          <span className="flex items-center gap-1"><svg width="10" height="10"><polygon points="5,0 10,5 5,10 0,5" fill={TEAM_COLOUR.referee} /></svg>Referee</span>
        </span>}</div>
      <svg viewBox={`${-3} ${-3} ${l + 6} ${w + 6}`} className="w-full rounded-lg" role="img" aria-label={`Pitch ${l} by ${w} metres, our near touchline at the bottom`}>
        <rect x={-3} y={-3} width={l + 6} height={w + 6} fill="#166534" />
        {Array.from({ length: 10 }, (_, i) => i % 2 ? <rect key={i} x={(i * l) / 10} y={0} width={l / 10} height={w} fill="#15803d" fillOpacity={0.55} /> : null)}
        {heat && (() => { const grid = heat, max = Math.max(1, ...grid.flat()), total = Math.max(1, grid.flat().reduce((a, b) => a + b, 0));
          return grid.flatMap((row, rr) => row.map((n, c) => n ? <rect key={`${rr}-${c}`} x={(c * l) / COLS} y={w - ((rr + 1) * w) / ROWS} width={l / COLS} height={w / ROWS} fill={TEAM_COLOUR[view as "own" | "opponent"]} fillOpacity={0.15 + 0.7 * (n / max)} aria-label={`${teamName(view as "own" | "opponent")} spent ${Math.round((100 * n) / total)}% of tracked time here`} /> : null)); })()}
        <Markings l={l} w={w} line={line} size={marksBox(marks)} quads={shapedAt(shapes, now)} />
        {trail.length > 1 && <polyline points={trail.map(p => `${p.x},${w - p.y}`).join(" ")} fill="none" stroke="white" strokeOpacity={0.7} strokeWidth={line * 1.6} strokeLinecap="round" strokeLinejoin="round" />}
        {live.map(({ track_id, x, y, info, basis }) => {
          const person = veo ? veo.followOf(track_id, now) : track_id;
          const shirt = info?.role === "referee" || person === null ? undefined : numbers?.get(person);
          const seen = info?.role === "referee" ? undefined : tags?.get(track_id), tag = seen && { text: tagText(seen, players!.shirts), sure: seen.sure };
          const pick = () => { if (person !== null) onSelect?.(person); };
          return <g key={track_id} role="button" tabIndex={0} aria-label={`${who(info)}${basis ? BASIS[basis] : ""}${tag ? ` number ${tag.text}${tag.sure ? "" : " (not sure)"}` : shirt ? ` number ${shirt.number}${shirt.source === "read" ? " (read automatically)" : ""}` : ""} ${where(x, y)}`} className="cursor-pointer outline-none"
          onClick={pick} onKeyDown={e => { if (e.key === "Enter") pick(); }}>
          <Marker x={x} y={w - y} r={r} info={info} selected={track_id === keep} shirt={shirt} tag={tag} faint={basis === "kit" || basis === "earlier"} />
        </g>; })}
        {ballNow && <g aria-label="Ball"><circle cx={ballNow.x} cy={w - ballNow.y} r={r * 0.55} fill="white" stroke="#0b1220" strokeWidth={r * 0.15} /></g>}
      </svg>
      <p className="text-xs text-fg-muted">
        {veo ? `Everyone Veo's whole-pitch camera sees, placed ${veo.corrected ? "from your pitch corners and the pitch size, on Veo's camera geometry; a misplaced corner shifts them" : "with Veo's own calibration of this pitch (no marking needed)"}. A fainter marker's team is a guess: from the kit colours you taught, or from the last time the follow-cam showed them. ` : <>
        {!size && (automaticSize ? <>Size taken from the painted lines: {l} x {w} m; choose the real size if it differs. </> : <>Size not set: drawn as a {l} x {w} m pitch until you choose the real size. </>)}
        {source.exact ? camera?.automatic ? "Positions come from the pitch placed from the painted lines; check it on the video." : "Positions come from your pitch marks and the pitch size; a misplaced corner shifts them." : "Built from the automatic pitch outline, so positions are approximate (the far half most of all). Confirm the pitch corners for exact metres."}</>}
        {" "}Tracked people are stretches, not whole matches. {sideline.size ? "People standing along the touchlines are left off; tick Show everyone to include them. " : ""}Click a player to follow them.</p>
      {selected !== null && <p className="text-sm">{moved && moved.seconds > 0
        ? <>Selected person: <strong>{Math.round(moved.distance_m)} m covered</strong> over {clock(moved.seconds)} tracked · top speed {moved.top_speed_ms.toFixed(1)} m/s ({Math.round(moved.top_speed_ms * 3.6)} km/h)</>
        : veo ? "The selected person is not linked to anyone on the whole-pitch camera at this moment." : source.exact && sized ? "The selected person has no positions on the marked pitch yet." : "Distance and speed need the pitch size and marked corners."}</p>}
      {analytics && <AnalyticsSummary tags={analytics} hudl={hudl} wholeMatch={wholeMatch} />}
    </>}
  </section>;
}
