import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import type { Assignment } from "./labTypes";
import { PitchMap, type VeoPitchView } from "./PitchMap";
import type { TagSeen } from "./squadNumbers";

/* Spec 1750 (owner, 27 December 2026): "add shirt numbers to the 2d map as well". Whole-pitch tracks 7 and 9 of ours
 * and 30 of theirs, standing still. */
const OWN: Assignment = { team: "own", role: "player", source: "kit", confidence: 1 }, THEIRS: Assignment = { ...OWN, team: "opponent" };
const still = (x: number, y: number) => [0, 1, 2].map(time_s => ({ time_s, x, y }));
const veo: VeoPitchView = {
  source: { exact: true, project: () => null }, size: { length_m: 60, width_m: 40 },
  paths: new Map([[7, still(10, 10)], [9, still(20, 20)], [30, still(40, 30)]]),
  infoAt: id => ({ info: id === 30 ? THEIRS : OWN, basis: "follow" }), followOf: () => null, pitchOf: () => null,
};
const seen = (player: string, tag: number, sure = true): TagSeen => ({ player, tag, sure, how: "read" });
const show = (players?: { at: (now: number) => Map<number, TagSeen>; shirts: boolean }) =>
  render(<PitchMap veo={veo} rows={[]} camera={null} marks={[]} size={null} at={1} teams={new Map()} selected={null} everyone players={players} />);
const at = () => new Map([[7, seen("5", 3)], [9, seen("x1", 4, false)]]);

it("shows each of our players' numbers on their marker, the app's own or the shirt's as chosen for the video", () => {
  const { unmount } = show({ at, shirts: false });
  expect(screen.getByRole("button", { name: /^Our team player number 3 at 10 m along/ })).toHaveTextContent("3");
  expect(screen.getByRole("button", { name: /^Our team player number 4 \(not sure\) at 20 m along/ })).toHaveTextContent("4");
  expect(screen.getByRole("button", { name: /^Opponent player at 40 m along/ })).toHaveTextContent("");
  unmount();
  show({ at, shirts: true });
  expect(screen.getByRole("button", { name: /^Our team player number 5 at 10 m along/ })).toHaveTextContent("5");
  // A player whose shirt was never read has none to show.
  expect(screen.getByRole("button", { name: /^Our team player number \? \(not sure\) at 20 m along/ })).toHaveTextContent("?");
});
it("shows no numbers where there are none to show", () => {
  show();
  expect(screen.getByRole("button", { name: /^Our team player at 10 m along/ })).toHaveTextContent("");
});
it("keeps a numbered player on the map where a short track by the touchline would be taken for somebody watching", () => {
  // Track 76: a few seconds by the near touchline, which is how the map tells parents and coaches from players.
  const line: VeoPitchView = { ...veo, paths: new Map([...veo.paths, [76, still(22, 0.5)]]) };
  const draw = (players?: { at: (now: number) => Map<number, TagSeen>; shirts: boolean }) =>
    render(<PitchMap veo={line} rows={[]} camera={null} marks={[]} size={null} at={1} teams={new Map()} selected={null} players={players} />);
  const { unmount } = draw({ at: () => new Map([[76, seen("5", 3)]]), shirts: false });
  expect(screen.getByRole("button", { name: /^Our team player number 3 at 22 m along, 1 m in/ })).toBeInTheDocument();
  unmount();
  // Negative control: without a number they are left off, as before.
  draw();
  expect(screen.queryByRole("button", { name: /at 22 m along, 1 m in/ })).toBeNull();
});
