import type { ReactNode } from "react";

/** A goal, an own team's or the opponent's, or a Hudl attack that ended in one; not a
 *  shot on goal or a goal kick. */
export function isGoalMoment(label: string): boolean {
  return /\bgoal\b(?!\s*kick)/i.test(label) && !/\bon goal\b/i.test(label) && !/^chance:/i.test(label);
}

/** Owner request 13 December 2026 (mockup B): one Veo highlight or Hudl moment as a compact
 *  broadcast "bug": the time in a solid block (yellow, cyan for goals, green while playing),
 *  the moment beside it, its own tick box at the end. Used by both match pages. */
export function MomentBug({ id, time, label, detail, extra, active, checked, onCheck, onPlay, disabled, checkLabel }: {
  id: string; time: string; label: string; detail?: ReactNode; extra?: ReactNode;
  active?: boolean; checked: boolean; onCheck: (on: boolean) => void; onPlay: () => void;
  disabled?: boolean; checkLabel: string;
}) {
  const goal = isGoalMoment(label);
  const frame = active ? "border-ok bg-ok/10 ring-1 ring-inset ring-ok" : goal ? "border-accent/60 bg-accent/5 hover:border-accent" : "border-line bg-ink-800/60 hover:border-fg-subtle/60";
  const block = active ? "bg-ok text-ink-950" : goal ? "bg-accent text-ink-950" : "bg-pin text-ink-950";
  return <li data-moment={id} data-tone={goal ? "goal" : "moment"} aria-current={active ? true : undefined}
    className={`flex h-11 min-w-0 items-stretch overflow-hidden rounded-md border transition-colors ${frame}`}>
    <button type="button" title={label} disabled={disabled} onClick={onPlay} className="flex min-w-0 flex-1 items-stretch text-left disabled:cursor-default">
      <span className={`flex w-14 shrink-0 items-center justify-center font-mono text-xs font-semibold tabular-nums ${block}`}>{time}</span>
      <span className="flex min-w-0 flex-1 flex-col justify-center px-2.5">
        <span className={`truncate text-[11px] leading-tight uppercase ${goal ? "font-semibold tracking-[0.12em]" : "tracking-wide"}`}>{label}</span>
        {detail && <span className={`flex min-w-0 items-center gap-1 truncate text-[10px] leading-tight ${active ? "text-ok" : "text-fg-subtle"}`}>{detail}</span>}
      </span>
    </button>
    {extra && <span className="flex items-center pr-1.5">{extra}</span>}
    <label className="flex shrink-0 cursor-pointer items-center px-2.5 hover:bg-white/5">
      <input type="checkbox" aria-label={checkLabel} checked={checked} onChange={e => onCheck(e.target.checked)} />
    </label>
  </li>;
}
