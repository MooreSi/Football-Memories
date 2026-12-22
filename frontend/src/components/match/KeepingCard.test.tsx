import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { ReportCard } from "../../pages/ReportPage";
import type { HudlMatch } from "../../api/hudl";
import { matchGoals } from "../../lib/goals";
import { keepingOf, withKeepingRows } from "../../lib/keeping";
import { matchReport, seasonReport } from "../../lib/report";
import { teamSplit, type VeoTeamEvent } from "../../lib/veoTeamSplit";
import { renderWithProviders } from "../../test/render";
import { GoalsPanel } from "./GoalsPanel";
import { MatchSections } from "./MatchSections";
import { MatchStatsPanel } from "./MatchStatsPanel";

/* Spec 1450 (owner, 22 December 2026): both teams' saves, shots faced and save rate on a Veo match,
 * wherever goalkeeping is shown. Synthetic: nine of their shots stay in play (5 saves expected), four of
 * ours (2 expected), a goal each. */
afterEach(() => vi.unstubAllGlobals());
const e = (type: string, side: "own" | "opponent", time_s: number): VeoTeamEvent => ({ type, side, time_s, period: 1 });
const events = [...Array.from({ length: 9 }, (_, i) => e("SHOT", "opponent", 100 + i * 100)), ...Array.from({ length: 4 }, (_, i) => e("SHOT", "own", 1050 + i * 100)),
  e("SHOT", "own", 1500), e("GOAL", "own", 1501), e("SHOT", "opponent", 1800), e("GOAL", "opponent", 1801)];
const veo = { id: "v", source: "veo", title: "261115 RJ vs Northgate", age_group: "U11", capture_key: "v", score: { ours: 1, theirs: 1 }, moments: [],
  team_data: { stats: {}, events } } as HudlMatch & { team_data: { stats: Record<string, never>; events: VeoTeamEvent[] } };
const goals = matchGoals(veo, null), keeping = keepingOf(goals), rows = withKeepingRows(teamSplit(veo.team_data), keeping);
const serve = () => {
  const puts: unknown[] = [];
  vi.stubGlobal("fetch", vi.fn(async (_: RequestInfo | URL, init?: RequestInit) => { if (init?.method === "PUT") puts.push(JSON.parse(String(init.body))); return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } }); }));
  return puts;
};
const BOTH = ["Shots saved: RJ 5, Northgate 2", "Shots faced: RJ 6, Northgate 3", "Goals conceded: RJ 1, Northgate 1", "Save rate: RJ 83%, Northgate 67%"];

it("Goals & Keepers shows both teams' goalkeeping and says it is an estimate", async () => {
  serve();
  renderWithProviders(<GoalsPanel match={veo} club={null} ours="RJ" theirs="Northgate" />);
  const card = await screen.findByRole("group", { name: "Goalkeeping, both teams" });
  for (const name of BOTH) expect(within(card).getByRole("img", { name })).toBeInTheDocument();
  expect(card).toHaveTextContent(/estimated from what followed each shot/);
  expect(screen.getByRole("figure", { name: "Saves headline" })).toHaveTextContent("5Estimated");
});

it("does not put the estimate in the owner's own edit box, so saving a name never saves a guess", async () => {
  const puts = serve();
  const user = userEvent.setup();
  renderWithProviders(<GoalsPanel match={veo} club={null} ours="RJ" theirs="Northgate" />);
  await user.click(await screen.findByRole("button", { name: "Edit goals and keepers" }));
  expect(screen.getByRole("textbox", { name: "Keeper 1 saves" })).toHaveValue("");
  await user.type(screen.getByRole("combobox", { name: "Keeper 1 name" }), "Sam Gloves");
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(puts).toMatchObject([{ entry: { keepers: [{ name: "Sam Gloves", saves: null }] } }]);
});

it("Match stats shows the goalkeeping, on target and each half's saves", () => {
  renderWithProviders(<MatchStatsPanel rows={rows} events={[{ side: "ours", kind: "goal", time_s: 1501 }]} halves={[[0, 950], [960, 2000]]} duration={2000} ours="RJ" theirs="Northgate"
    previous={[]} onSeek={() => undefined} source="Veo" saves={goals.saves} keeping={keeping} />);
  const card = screen.getByRole("group", { name: "Goalkeeping, both teams" });
  for (const name of BOTH) expect(within(card).getByRole("img", { name })).toBeInTheDocument();
  expect(screen.getByRole("img", { name: "On target (estimate): RJ 3, Northgate 6" })).toBeInTheDocument();
  expect(within(screen.getByRole("group", { name: "1st half" })).getByRole("img", { name: "Saves: RJ 5, Northgate 0" })).toBeInTheDocument();
  expect(within(screen.getByRole("group", { name: "2nd half" })).getByRole("img", { name: "Saves: RJ 0, Northgate 2" })).toBeInTheDocument();
});

it("the strip under the video carries both keepers' saves", () => {
  serve();
  renderWithProviders(<MatchSections match={veo} club={null} rows={rows} flow={{ minutes: [], halves: [] }} ours="RJ" theirs="Northgate" now={0} onSeek={() => undefined} moments={null} goals={null} />);
  const strip = screen.getByRole("region", { name: "Match summary" });
  expect(strip).toHaveTextContent("3–6On target (estimate)");
  expect(strip).toHaveTextContent("5–2Saves (estimate)");
});

it("the match report draws both teams' goalkeeping", () => {
  const report = matchReport(veo, "RJ", {}, rows, goals);
  const { container } = renderWithProviders(<ReportCard report={report} />);
  const tiles = (side: string) => [...container.querySelectorAll(`[data-keeping-side="${side}"] [data-keeping]`)].map(x => `${x.getAttribute("data-keeping")} ${x.querySelector("text")?.textContent}`);
  expect(tiles("ours")).toEqual(["Shots saved 5", "Goals conceded 1", "Shots faced 6", "Save % 83%"]);
  expect(tiles("theirs")).toEqual(["Shots saved 2", "Goals conceded 1", "Shots faced 3", "Save % 67%"]);
  expect(container).toHaveTextContent("saves estimated from what followed each shot");
});

it("the season report adds both teams' goalkeeping up, saying how many matches it is from", () => {
  const other = { ...veo, id: "w", team_data: { stats: {}, events: [e("GOAL", "opponent", 5)] } } as HudlMatch;
  const report = seasonReport([veo, other], "Veo", "RJ", {}, null, { v: goals, w: matchGoals(other, null) });
  expect(report.keeping).toEqual({ lines: [{ label: "Shots saved", value: "5" }, { label: "Goals conceded", value: "1" }, { label: "Shots faced", value: "6" }, { label: "Save %", value: "83%" }],
    note: "From 1 of 2 matches · includes estimates from what followed each shot" });
  expect(report.theirKeeping?.[0]).toEqual({ label: "Shots saved", value: "2" });
});
