import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import type { AnalysedRecord } from "../../../api/analysedMatches";
import { NO_NAMES, useMatchNames } from "../../../lib/matchPlayerNames";
import { renderWithProviders } from "../../../test/render";
import { TagRoster } from "../../playerTags/TagRoster";
import type { SquadPanel } from "../../videoLab/useSquadNumbers";
import type { MatchPlayers } from "../matchPlayers";
import { NamePlayers } from "./NamePlayers";

/* Spec 1830 (owner, 27 December 2026): who somebody is goes by the shirt and by what they look like. The gateway compares; the
 * panels say what it found. Synthetic names only. */
const RUN = "d".repeat(32), RECORD = "e".repeat(32), EARLIER = "261213 NL vs Hill Town";
const match = { id: "m", record: { id: RECORD, mine: false } as AnalysedRecord }, tags = new Map([["6", 6], ["8", 8]]);
type Body = { names: Record<string, string>; remove: string[] };

function serve(first: Record<string, unknown>) {
  const sent: Body[] = []; let view = first;
  vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
    const url = String(input);
    if (url === "/_portal/api/me") return Response.json({ csrf_token: "c" });
    if (!url.startsWith("/_portal")) return Response.json({ names: {}, used: [] });
    if (init?.method === "PUT") { const body = JSON.parse(init.body as string) as Body; sent.push(body); view = { names: body.names }; }
    return Response.json(view);
  }));
  return sent;
}
afterEach(() => vi.unstubAllGlobals());
const roster = () => renderWithProviders(<TagRoster match={match} run={RUN} panel={{ tags, spells: new Map([["6", [[0, 60]]], ["8", [[0, 60]]]]), watchMatch: vi.fn() } as unknown as SquadPanel} />);
function Stats() { const saved = useMatchNames(match).data ?? NO_NAMES;
  return <NamePlayers match={match} found={{ tags, run: RUN } as unknown as MatchPlayers} players={["6", "8"]} saved={saved} onDone={vi.fn()} />; }
const stats = () => renderWithProviders(<Stats />);
const both: [string, () => unknown][] = [["Player Tags", roster], ["Player Stats", stats]];
const doubted = { names: {}, doubted: { "6": { name: "Sam Example", from: EARLIER } } };
const asked = () => screen.findByRole("group", { name: "Is shirt 6 Sam Example?" });

it.each(both)("%s says whether a carried name goes by the shirt and looks, or by the shirt only", async (_, open) => {
  serve({ names: { "6": "Sam Example", "8": "Jo Test" }, carried: { "6": EARLIER, "8": EARLIER }, alike: ["6"] }); open();
  expect(await screen.findByText("Carried over from NL vs Hill Town, 13 December 2026. Same shirt, and looks the same")).toBeInTheDocument();
  expect(screen.getByText("Carried over from NL vs Hill Town, 13 December 2026")).toBeInTheDocument();
});

it.each(both)("%s asks about a name held back, and fills nothing in", async (_, open) => {
  const sent = serve(doubted); open();
  expect(await asked()).toHaveTextContent("Shirt 6 was Sam Example in NL vs Hill Town, 13 December 2026, but this player looks different.");
  expect(screen.getByRole("combobox", { name: "Name for 6, shirt 6" })).toHaveValue("");
  expect(sent).toEqual([]);
});

it.each(both)("%s takes the held-back name at a click", async (_, open) => {
  const sent = serve(doubted); open();
  await userEvent.click(within(await asked()).getByRole("button", { name: "It is Sam Example" }));
  await waitFor(() => expect(screen.queryByRole("group", { name: /^Is shirt 6/ })).toBeNull());
  expect(sent).toEqual([{ names: { "6": "Sam Example" }, remove: [] }]);
  await waitFor(() => expect(screen.getByRole("combobox", { name: "Name for 6, shirt 6" })).toHaveValue("Sam Example"));
});

it("does not ask again once told it is somebody else", async () => {
  const sent = serve(doubted); roster();
  await userEvent.click(within(await asked()).getByRole("button", { name: "Somebody else" }));
  await waitFor(() => expect(screen.queryByRole("group", { name: /^Is shirt 6/ })).toBeNull());
  expect(sent).toEqual([{ names: {}, remove: ["6"] }]);
});

it("does not name a match this account cannot open", async () => {
  serve({ names: {}, doubted: { "6": { name: "Sam Example", from: "" } } }); roster();
  expect(await asked()).toHaveTextContent("Shirt 6 was Sam Example in another match, but this player looks different.");
});

it("passes over an answer it does not understand", async () => {
  serve({ names: { "8": "Jo Test" }, alike: "6", doubted: { "6": "Sam Example" } }); roster();
  await waitFor(() => expect(screen.getByRole("combobox", { name: "Name for 8, shirt 8" })).toHaveValue("Jo Test"));
  expect(screen.queryByRole("group", { name: /^Is shirt/ })).toBeNull();
});
