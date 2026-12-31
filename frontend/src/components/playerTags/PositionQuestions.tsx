import { Play } from "lucide-react";
import { formatClock } from "../../lib/format";
import { POSITION_LABEL } from "../../lib/matchRating";
import type { Question, Stretch } from "../../lib/playerPositions";
import { Button } from "../ui/Button";

/* Spec 2550 (owner, 31 December 2026): "the coach may change a player's position during the game, which can be settled
 * as a question in the app for the user to settle". The app asks when somebody seems to have played somewhere else
 * for a while; the answer is saved for the match, and either way the question is not asked again. */

/** Who a question is about, as the list of players shows them: the name given, else the shirt. */
export function whoIs(player: string, tag: number | undefined, name?: string): string {
  if (name) return name;
  if (player === "gk") return "The goalkeeper";
  return player.startsWith("x") ? `No. ${tag ?? "?"}, shirt not read` : `Shirt ${player}`;
}

export function addStretch(stretches: Stretch[], at: number, to: Stretch["position"]): Stretch[] {
  return [...stretches.filter(s => s.from_s < at), { from_s: at, position: to }].sort((a, b) => a.from_s - b.from_s);
}

export function PositionQuestions({ questions, called, stretchesOf, onWatch, onAnswer, saving }: {
  questions: { player: string; at_s: number; from: Question["from"]; to: Question["to"] }[]; called: (player: string) => string;
  stretchesOf: (player: string) => Stretch[]; onWatch: (t: number) => void; onAnswer: (player: string, at: number, stretches: Stretch[] | null) => void; saving: boolean }) {
  if (!questions.length) return null;
  return <section className="panel space-y-3 p-3" aria-label="Position questions">
    <div><h2 className="font-semibold">Did the coach move anybody?</h2>
      <p className="mt-1 text-xs text-fg-muted">These players seem to have played somewhere else for a while. Watch the moment and say: the rating judges each stretch by the position played in it.</p></div>
    <ul className="space-y-2">{questions.map(q => <li key={`${q.player} ${q.at_s}`} className="space-y-2 rounded-xl border border-line bg-ink-850 p-2 text-sm">
      <p><span className="font-semibold">{called(q.player)}</span> started this stretch as {POSITION_LABEL[q.from].toLowerCase()}, and from about {formatClock(q.at_s)} seems to play as {POSITION_LABEL[q.to].toLowerCase()}.</p>
      <div className="flex flex-wrap gap-2">
        <Button className="px-2 py-1 text-xs" aria-label={`Watch ${called(q.player)} from ${formatClock(q.at_s)}`} onClick={() => onWatch(q.at_s)}><Play size={12} aria-hidden /> Watch</Button>
        <Button className="px-2 py-1 text-xs" disabled={saving} onClick={() => onAnswer(q.player, q.at_s, addStretch(stretchesOf(q.player), q.at_s, q.to))}>Yes, {POSITION_LABEL[q.to].toLowerCase()} from {formatClock(q.at_s)}</Button>
        <Button className="px-2 py-1 text-xs" disabled={saving} onClick={() => onAnswer(q.player, q.at_s, null)}>No, stayed {POSITION_LABEL[q.from].toLowerCase()}</Button>
      </div></li>)}</ul>
  </section>;
}
