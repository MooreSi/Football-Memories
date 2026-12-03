import { useState } from "react";
import type { ScoreNow } from "../../lib/broadcast";
import type { LiveCall } from "../videoLab/liveCalls";
import { Strap } from "../videoLab/LiveAnalytics";
import { TEAM_COLOUR } from "../videoLab/LabVideo";

/* Owner request 3 December 2026: broadcast graphics over a Hudl or Veo match. Top left, a score
 * bug with the score at this point of the game, always on. Lower left, the tagged moment at the
 * playhead on the same strap as Video Lab's (spec 980), switched by "Match graphics" beside
 * Screenshot. Sizes follow the player's width (container units). Takes no clicks. Colours are
 * fixed, not theme tokens: a broadcast graphic looks the same in every theme (the Light theme
 * turns ink-950 pale). */

const KEY = "fm.matchGraphics";

/** The strap switch, on by default and remembered on this computer. */
export function useMatchGraphics(): [boolean, () => void] {
  const [on, setOn] = useState(() => {
    try { return localStorage.getItem(KEY) !== "off"; } catch { return true; }
  });
  const toggle = () => setOn(v => {
    try { localStorage.setItem(KEY, v ? "off" : "on"); } catch { /* storage unavailable: this page only */ }
    return !v;
  });
  return [on, toggle];
}

type Props = {
  ours: string; theirs: string; score: ScoreNow; clock: string;
  /** The match's score when it is known (corrected, tagged or Veo's), to say when the goals with a time do not add up to it. */
  final?: { ours: number; theirs: number } | null; fullTime: ScoreNow;
  call: LiveCall | null; graphics: boolean;
};

export function BroadcastOverlay({ ours, theirs, score, clock, final, fullTime, call, graphics }: Props) {
  const short = final && (final.ours !== fullTime.ours || final.theirs !== fullTime.theirs);
  const note = short
    ? `The match score is ${final.ours}–${final.theirs}; the goals with a time come to ${fullTime.ours}–${fullTime.theirs}, so the running score may be behind.`
    : fullTime.untimed ? `${fullTime.untimed} goal${fullTime.untimed === 1 ? " has" : "s have"} no time, so the running score leaves ${fullTime.untimed === 1 ? "it" : "them"} out.` : null;
  const name = call?.team === "own" ? ours : call?.team === "opponent" ? theirs : undefined;
  return <div className="@container pointer-events-none absolute inset-x-0 top-0 aspect-video">
    <ScoreBug ours={ours} theirs={theirs} score={score} clock={clock} note={note} />
    {graphics && call && <Strap call={call} strap={{ title: call.label, detail: null }} opacity={1} name={name}
      label={`Match graphic: ${[name, call.label].filter(Boolean).join(", ")}`} />}
  </div>;
}

function ScoreBug({ ours, theirs, score, clock, note }: { ours: string; theirs: string; score: ScoreNow; clock: string; note: string | null }) {
  const side = (team: "own" | "opponent", text: string) => <span className={`flex items-center gap-[0.55em] bg-[#060a14]/90 px-[0.8em] ${team === "opponent" ? "flex-row-reverse" : ""}`}>
    <span aria-hidden className="h-[1.1em] w-[0.28em] rounded-full" style={{ background: TEAM_COLOUR[team] }} />
    <span className="max-w-[15em] truncate">{text}</span>
  </span>;
  return <div role="group" aria-label={`Score: ${ours} ${score.ours}, ${theirs} ${score.theirs}, ${clock}${note ? ` (${note})` : ""}`} title={note ?? undefined}
    className="absolute left-[2.5%] top-[4%] flex items-stretch overflow-hidden rounded-[0.3em] text-[length:clamp(10px,1.45cqw,17px)] font-extrabold uppercase leading-none tracking-wide text-white shadow-lg shadow-black/50 drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]">
    {side("own", ours)}
    <span className="flex items-center gap-[0.45em] bg-white/95 px-[0.75em] py-[0.55em] text-[1.12em] tabular-nums text-[#060a14]">
      <span>{score.ours}</span><span aria-hidden className="text-[#060a14]/40">–</span><span>{score.theirs}</span>
    </span>
    {side("opponent", theirs)}
    <span className="flex items-center gap-[0.4em] bg-black/75 px-[0.75em] tabular-nums normal-case text-white/85">
      {clock}{note && <span aria-hidden className="size-[0.45em] rounded-full bg-warn" />}
    </span>
  </div>;
}
