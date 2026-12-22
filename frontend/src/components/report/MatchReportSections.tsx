import type { ReactNode } from "react";
import type { Axis } from "../../lib/matchProfile";
import { radarPoints } from "../../lib/player";
import type { ReportLine, ReportStat } from "../../lib/report";
import { type Territory, territoryVerdict } from "../../lib/territory";
import { REPORT_WIDTH, textWidth } from "../../lib/reportLayout";
import { OURS, THEIRS } from "../../lib/teamColours";

/** Owner request 2026-12-08: the match report card draws the Match Profile radar, the key
 *  match stats as bars (as on the match page, reference image in the request) and the
 *  team's goalkeeping, in place of text rows. Flat colours, no gradients. Each section
 *  returns where it ends, so the card can stack them. */

const MARGIN = 90;
const INNER = REPORT_WIDTH - MARGIN * 2;
const MUTED = "#94a3b8";
const TRACK = "rgb(255 255 255 / 0.08)";
type Section = { node: ReactNode; bottom: number };

const fmt = (n: number, unit?: string) => `${n}${unit ?? ""}`;

function Heading({ y, text, colour }: { y: number; text: string; colour: string }) {
  return <text x={MARGIN} y={y} fill={colour} fontSize={30} fontWeight={700} letterSpacing={4}>{text}</text>;
}

/** Swatch and name for each side, left to right under the heading. */
function Legend({ y, ours, theirs }: { y: number; ours: string; theirs: string }) {
  const second = MARGIN + 40 + textWidth(ours, 26) + 50;
  return <g>
    <rect x={MARGIN} y={y - 18} width={26} height={16} rx={3} fill={OURS} fillOpacity={0.3} stroke={OURS} strokeWidth={2} />
    <text x={MARGIN + 40} y={y - 3} fill="#e2e8f0" fontSize={26}>{ours}</text>
    <rect x={second} y={y - 18} width={26} height={16} rx={3} fill={THEIRS} fillOpacity={0.3} stroke={THEIRS} strokeWidth={2} strokeDasharray="5 3" />
    <text x={second + 40} y={y - 3} fill="#e2e8f0" fontSize={26}>{theirs}</text>
  </g>;
}

/** The Match Profile radar: each point scaled to whichever side had more, as in the Library. */
export function radarSection(axes: Axis[], ours: string, theirs: string, top: number): Section {
  const r = 165, cx = MARGIN + r + 40, cy = top + 110 + r + 40;
  const pts = (values: number[], radius = r) => radarPoints(values, 1, radius, cx, cy).map((p) => p.join(",")).join(" ");
  const share = (side: "ours" | "theirs") => axes.map((a) => a[side] / Math.max(1, a.ours, a.theirs));
  const marks = radarPoints(axes.map(() => 1), 1, r + 28, cx, cy);
  const listX = cx + r + 90, rowH = 52, listTop = cy - (axes.length * rowH) / 2 + 30;
  const node = <g data-section="radar" aria-label={`Match profile: ${axes.map((a) => `${a.name} ${fmt(a.ours, a.unit)} v ${fmt(a.theirs, a.unit)}`).join(", ")}`}>
    <Heading y={top + 30} text="MATCH PROFILE" colour="#22d3ee" />
    <Legend y={top + 82} ours={ours} theirs={theirs} />
    {[1, 0.66, 0.33].map((f) => <polygon key={f} points={pts(axes.map(() => f))} fill="none" stroke="rgb(255 255 255 / 0.14)" strokeWidth={2} />)}
    <polygon data-side="theirs" points={pts(share("theirs"))} fill={THEIRS} fillOpacity={0.22} stroke={THEIRS} strokeWidth={4} strokeDasharray="10 6" strokeLinejoin="round" />
    <polygon data-side="ours" points={pts(share("ours"))} fill={OURS} fillOpacity={0.22} stroke={OURS} strokeWidth={4} strokeLinejoin="round" />
    {marks.map(([x, y], i) => <text key={i} x={x} y={y + 9} textAnchor="middle" fill="#cbd5e1" fontSize={26} fontWeight={700}>{i + 1}</text>)}
    {axes.map((a, i) => {
      const y = listTop + i * rowH;
      return <g key={a.name}>
        <text x={listX} y={y} fill={MUTED} fontSize={26} fontWeight={700}>{i + 1}</text>
        <text x={listX + 34} y={y} fill="#e2e8f0" fontSize={26}>{a.name}</text>
        <text x={REPORT_WIDTH - MARGIN - 90} y={y} textAnchor="end" fill={OURS} fontSize={28} fontWeight={700}>{fmt(a.ours, a.unit)}</text>
        <text x={REPORT_WIDTH - MARGIN} y={y} textAnchor="end" fill={THEIRS} fontSize={28} fontWeight={700}>{fmt(a.theirs, a.unit)}</text>
      </g>;
    })}
  </g>;
  return { node, bottom: cy + r + 50 };
}

/** Key match stats: two columns of both-sides bars meeting in the middle. */
export function statsSection(stats: ReportStat[], top: number): Section {
  const colGap = 70, colW = (INNER - colGap) / 2, rowH = 112, valueW = 104, barGap = 6;
  const perCol = Math.ceil(stats.length / 2);
  const node = <g data-section="key-stats">
    <Heading y={top + 30} text="KEY MATCH STATS" colour="#22d3ee" />
    <line x1={MARGIN + colW + colGap / 2} x2={MARGIN + colW + colGap / 2} y1={top + 70} y2={top + 70 + perCol * rowH - 30} stroke="rgb(255 255 255 / 0.12)" strokeWidth={2} />
    {stats.map((s, i) => {
      const x = MARGIN + Math.floor(i / perCol) * (colW + colGap), y = top + 70 + (i % perCol) * rowH;
      const max = Math.max(1, s.ours, s.theirs), side = (colW - valueW * 2 - barGap) / 2;
      const mid = x + colW / 2, barY = y + 52;
      const lead = s.ours === s.theirs ? null : s.ours > s.theirs ? "ours" : "theirs";
      return <g key={s.label} data-stat={s.label} aria-label={`${s.label}: ${fmt(s.ours, s.unit)} v ${fmt(s.theirs, s.unit)}`}>
        <text x={mid} y={y + 22} textAnchor="middle" fill={MUTED} fontSize={26}>{s.label}</text>
        <text x={x} y={barY + 13} fill={lead === "theirs" ? MUTED : "#fff"} fontSize={36} fontWeight={800}>{fmt(s.ours, s.unit)}</text>
        <text x={x + colW} y={barY + 13} textAnchor="end" fill={lead === "ours" ? MUTED : "#fff"} fontSize={36} fontWeight={800}>{fmt(s.theirs, s.unit)}</text>
        <rect x={mid - barGap / 2 - side} y={barY - 7} width={side} height={14} rx={7} fill={TRACK} />
        <rect x={mid + barGap / 2} y={barY - 7} width={side} height={14} rx={7} fill={TRACK} />
        {s.ours > 0 && <rect data-side="ours" x={mid - barGap / 2 - side * (s.ours / max)} y={barY - 7} width={side * (s.ours / max)} height={14} rx={7} fill={OURS} />}
        {s.theirs > 0 && <rect data-side="theirs" x={mid + barGap / 2} y={barY - 7} width={side * (s.theirs / max)} height={14} rx={7} fill={THEIRS} />}
      </g>;
    })}
  </g>;
  return { node, bottom: top + 70 + perCol * rowH + 20 };
}

/** The team's goalkeeping as four tiles, with how the numbers were found underneath. Spec 1450: the
 *  other team's below ours, each row under its team's name, where its saves are known. */
export function keepingSection(lines: ReportLine[], note: string, top: number, both?: { theirLines: ReportLine[]; ours: string; theirs: string } | null): Section {
  const gap = 24, box = (INNER - gap * (lines.length - 1)) / lines.length, named = both ? 44 : 0;
  const sides = [{ side: "ours", name: both?.ours ?? "", lines, colour: OURS }, ...(both ? [{ side: "theirs", name: both.theirs, lines: both.theirLines, colour: THEIRS }] : [])];
  const rowH = 140 + named + 24, first = top + 60;
  const node = <g data-section="keeping">
    <Heading y={top + 30} text="GOALKEEPING" colour="#facc15" />
    {sides.map((s, row) => {
      const y = first + row * rowH, tileTop = y + named;
      return <g key={s.side} data-keeping-side={s.side}>
        {both && <><rect x={MARGIN} y={y + 8} width={26} height={16} rx={3} fill={s.colour} fillOpacity={0.3} stroke={s.colour} strokeWidth={2} strokeDasharray={s.side === "theirs" ? "5 3" : undefined} />
          <text x={MARGIN + 40} y={y + 25} fill="#e2e8f0" fontSize={26}>{s.name}</text></>}
        {s.lines.map((l, i) => {
          const x = MARGIN + i * (box + gap);
          return <g key={l.label} data-keeping={l.label}>
            <rect x={x} y={tileTop} width={box} height={140} rx={22} fill="rgb(255 255 255 / 0.06)" stroke="rgb(255 255 255 / 0.12)" />
            <text x={x + box / 2} y={tileTop + 76} textAnchor="middle" fill="#fff" fontSize={56} fontWeight={800}>{l.value}</text>
            {/* Long labels (GOALS CONCEDED) shrink to stay inside their tile. */}
            <text x={x + box / 2} y={tileTop + 116} textAnchor="middle" fill={MUTED} fontSize={Math.min(22, ((box - 36) / textWidth(l.label.toUpperCase(), 22)) * 22)} fontWeight={700} letterSpacing={1}>{l.label.toUpperCase()}</text>
          </g>;
        })}
      </g>;
    })}
    <text x={MARGIN} y={first + sides.length * rowH + 22} fill={MUTED} fontSize={24}>{note}</text>
  </g>;
  return { node, bottom: first + sides.length * rowH + 66 };
}

/** Owner request 2026-12-08: where the game was played, our third on the left; each end takes
 *  the colour of the side the ball being there favours, as on the match page. */
export function territorySection(t: Territory, ours: string, theirs: string, top: number): Section {
  const barY = top + 110, gap = 6;
  const parts = [
    { label: `${ours} third`, pct: t.oursPct, fill: THEIRS, anchor: "start" as const },
    { label: "Middle third", pct: t.middlePct, fill: "rgb(255 255 255 / 0.18)", anchor: "middle" as const },
    { label: `${theirs} third`, pct: t.theirsPct, fill: OURS, anchor: "end" as const },
  ];
  const usable = INNER - gap * 2;
  let x = MARGIN;
  const segments = parts.map((p) => { const w = (usable * p.pct) / 100; const seg = { ...p, x, w }; x += w + gap; return seg; });
  const labelX = { start: MARGIN, middle: MARGIN + INNER / 2, end: MARGIN + INNER };
  const node = <g data-section="territory"
    aria-label={`Where the game was played: ${ours} third ${t.oursPct}%, middle third ${t.middlePct}%, ${theirs} third ${t.theirsPct}%`}>
    <Heading y={top + 30} text="WHERE THE GAME WAS PLAYED" colour="#22d3ee" />
    <text x={MARGIN} y={top + 76} fill="#e2e8f0" fontSize={28} fontWeight={700}>{territoryVerdict(t, ours, theirs)}</text>
    <rect x={MARGIN} y={barY} width={INNER} height={22} rx={11} fill={TRACK} />
    {segments.map((s) => s.w > 0 && <rect key={s.label} x={s.x} y={barY} width={s.w} height={22} rx={11} fill={s.fill} />)}
    {segments.map((s) => <g key={s.label}>
      <text x={labelX[s.anchor]} y={barY + 72} textAnchor={s.anchor} fill="#fff" fontSize={36} fontWeight={800}>{s.pct}%</text>
      <text x={labelX[s.anchor]} y={barY + 106} textAnchor={s.anchor} fill={MUTED} fontSize={24}>{s.label}</text>
    </g>)}
  </g>;
  return { node, bottom: barY + 170 };
}
