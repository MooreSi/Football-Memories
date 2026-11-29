import { useMemo, useState, type MouseEvent } from "react";
import { Check } from "lucide-react";
import { Button } from "../../ui/Button";
import { ACTIVE_ROW } from "../../match/statsUi";
import { clock, type Appearance, type Assignment, type Review, type Role, type Team } from "../labTypes";
import { BASE } from "../useLabData";
import { colourFor } from "../LabVideo";
import { ShirtNumberField } from "../Inspector";
import type { ShirtNumber } from "../shirtNumbers";
import { labelPeople, peopleToShow, rangeOf, type PeopleFilter } from "./people";

type Change = (change: (review: Review) => Review) => void;
const PAGE = 60, SCALE = 1.5;
// Compact on phones, so the bar that stays in view leaves room for the people above it.
const ACTION = "rounded-lg border border-line bg-ink-700/70 px-2 py-1 text-xs text-fg transition hover:bg-ink-700 disabled:cursor-not-allowed disabled:opacity-40 sm:px-3.5 sm:py-2 sm:text-sm";
const FILTERS: [PeopleFilter, string][] = [["needs", "Needs a label"], ["unlabelled", "Not labelled by you"], ["mine", "Your labels"], ["all", "Everyone"]];
const ACTIONS: { label: string; team: Team | null; role: Role; hint?: string }[] = [
  { label: "Our player", team: "own", role: "player" }, { label: "Our goalkeeper", team: "own", role: "goalkeeper" },
  { label: "Opponent player", team: "opponent", role: "player" }, { label: "Opponent goalkeeper", team: "opponent", role: "goalkeeper" },
  { label: "Referee", team: null, role: "referee" },
  { label: "Sideline (not playing)", team: null, role: "other", hint: "Coaches, substitutes, parents and spectators: never given a team, and never used to claim others by colour" },
];
const SOURCE: Record<Assignment["source"], string> = { you: "labelled by you", kit: "matched by kit", group: "from your group label", similar: "looks like people you labelled", model: "suggested from kit colour", none: "not assigned yet" };

const said = (a?: Assignment) => !a || !a.role && !a.team ? "Not set" : a.role === "referee" ? "Referee" : a.role === "other" ? "Sideline"
  : `${a.team === "own" ? "Ours" : a.team === "opponent" ? "Opp" : "?"}${a.role === "goalkeeper" ? " GK" : ""}`;
const full = (a?: Assignment) => !a || a.source === "none" ? "not assigned yet" : `${a.role === "referee" ? "Referee" : a.role === "other" ? "Sideline" : `${a.team === "own" ? "Our team" : a.team === "opponent" ? "Opponent" : "No team"}${a.role === "goalkeeper" ? " goalkeeper" : ""}`} (${SOURCE[a.source]})`;
// Rings as on the video: bold your label, solid a kit or group decision, dashed a look-alike suggestion.
const ring = (a?: Assignment) => {
  const colour = colourFor(a);
  if (!a || a.source === "none") return `1px solid ${colour}66`;
  return a.source === "you" ? `3px solid ${colour}` : a.source === "kit" || a.source === "group" ? `2px solid ${colour}` : `2px dashed ${colour}`;
};

/** Spec 890: every tracked person as a picture; select one or many and say who they are. */
export function PeoplePicker({ jobId, appearance, review, update, verdicts, offPitch, numbers }: {
  jobId: string; appearance: Appearance; review: Review; update: Change; verdicts?: Map<number, Assignment>; offPitch?: Set<number>; numbers: Map<number, ShirtNumber>;
}) {
  const [filter, setFilter] = useState<PeopleFilter>("needs");
  const [group, setGroup] = useState<number | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [anchor, setAnchor] = useState<number | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const people = useMemo(() => peopleToShow(appearance.tracks, review.track_labels, verdicts, filter, group, offPitch), [appearance.tracks, review.track_labels, verdicts, filter, group, offPitch]);
  const shown = people.slice(0, limit);
  const ids = shown.map(t => t.track_id);
  const sprite = appearance.sprite, w = sprite.w * SCALE, h = sprite.h * SCALE;
  const reset = () => { setSelected(new Set()); setAnchor(null); setLimit(PAGE); };
  const pick = (id: number, e: MouseEvent) => {
    const next = new Set(selected);
    if (e.shiftKey && anchor !== null) rangeOf(ids, anchor, id).forEach(t => next.add(t));
    else if (next.has(id)) next.delete(id); else next.add(id);
    setSelected(next); setAnchor(id);
  };
  const label = (team: Team | null, role: Role | null) => {
    const chosen = [...selected];
    update(r => labelPeople(r, chosen, team, role));
    setSelected(new Set()); setAnchor(null);
  };
  const one = selected.size === 1 ? [...selected][0] : null;

  return <div className="space-y-3">
    <div className="flex flex-wrap items-center gap-2">
      {FILTERS.map(([key, name]) => <button key={key} type="button" aria-pressed={filter === key} onClick={() => { setFilter(key); reset(); }}
        className={`rounded-full border px-3 py-1 text-xs ${filter === key ? "border-accent bg-accent/15 text-fg" : "border-line text-fg-muted hover:border-accent/60"}`}>{name}</button>)}
      <label className="ml-auto flex items-center gap-2 text-xs text-fg-muted">Look-alike group
        <select className="rounded-md border border-line bg-ink-900 p-1 text-fg" value={group ?? ""} onChange={e => { setGroup(e.target.value === "" ? null : Number(e.target.value)); reset(); }}>
          <option value="">Every group</option>
          {appearance.groups.map(g => <option key={g.id} value={g.id}>Group {g.id + 1} · {g.size}</option>)}
        </select></label>
    </div>
    <p className="text-xs text-fg-muted">Click people to select them (Shift-click selects everyone in between), then say who they are below. People on the pitch come first, longest on screen first: they teach the most. Rings: blue our team, orange opponent, yellow referee, grey sideline; bold is your label, solid a kit match, dashed a look-alike guess.</p>
    {shown.length ? <ul aria-label="People in this run" className="flex flex-wrap gap-2">
      {shown.map(t => {
        const a = verdicts?.get(t.track_id), on = selected.has(t.track_id), away = offPitch?.has(t.track_id);
        const name = `Person ${t.track_id} · on screen ${clock(t.start_s)}–${clock(t.end_s)} · ${full(a)}${away ? " · off the pitch" : ""}`;
        return <li key={t.track_id}><button type="button" aria-label={name} title={name} aria-pressed={on} onClick={e => pick(t.track_id, e)}
          className={`relative flex flex-col items-center gap-1 rounded-lg border p-1.5 text-[10px] leading-tight transition ${on ? "border-accent bg-accent/20" : "border-transparent hover:border-line"} ${away ? "opacity-60" : ""}`}>
          <span aria-hidden className="block rounded-sm" style={{ width: w, height: h, outline: ring(a), outlineOffset: 1, backgroundImage: `url(${BASE}/jobs/${jobId}/files/${sprite.file})`, backgroundSize: `${sprite.cols * w}px auto`, backgroundPosition: `-${(t.thumb % sprite.cols) * w}px -${Math.floor(t.thumb / sprite.cols) * h}px` }} />
          {on && <span aria-hidden className="absolute right-1 top-1 rounded-full bg-accent p-0.5 text-ink-950"><Check size={10} /></span>}
          <span className="tabular-nums text-fg-muted">{Math.round(t.end_s - t.start_s)} s</span>
          <span className="max-w-[4.5rem] truncate" style={{ color: colourFor(a) }}>{said(a)}</span>
        </button></li>;
      })}
    </ul> : <p className="text-sm text-fg-muted">{filter === "needs" ? "Nobody here needs a label: the lab has a kit or your label for everyone shown. Try Everyone to check its calls." : "Nobody to show with this filter."}</p>}
    {people.length > shown.length && <Button variant="ghost" onClick={() => setLimit(l => l + PAGE)}>Show {Math.min(PAGE, people.length - shown.length)} more ({people.length - shown.length} left)</Button>}
    <div role="group" aria-label="Say who the selected people are" className="sticky bottom-2 z-10 space-y-2 rounded-xl border border-line bg-ink-900/95 p-2 shadow-lg backdrop-blur">
      <div className="flex flex-wrap items-center gap-2">
        {selected.size ? <span className={`rounded-full px-3 py-1 text-xs font-semibold ${ACTIVE_ROW}`}>{selected.size} selected</span> : <span className="px-1 text-xs text-fg-muted">Select people above</span>}
        {ACTIONS.map(a => <button key={a.label} type="button" disabled={!selected.size} title={a.hint} onClick={() => label(a.team, a.role)} className={ACTION}>{a.label}</button>)}
        <button type="button" disabled={!selected.size} onClick={() => label(null, null)} className={`${ACTION} border-transparent bg-transparent text-fg-muted`}>Clear my label</button>
        <span className="ml-auto flex gap-2 text-xs">
          <button type="button" className="text-accent underline disabled:opacity-40" disabled={!ids.length} onClick={() => { setSelected(new Set(ids)); setAnchor(null); }}>Select all shown</button>
          {selected.size > 0 && <button type="button" className="text-fg-muted underline" onClick={() => { setSelected(new Set()); setAnchor(null); }}>Clear selection</button>}
        </span>
      </div>
      {one !== null && <ShirtNumberField key={one} track={one} shirt={numbers.get(one)} corrected={(review.shirt_numbers ?? []).some(n => n.track_id === one)} update={update} />}
    </div>
  </div>;
}
