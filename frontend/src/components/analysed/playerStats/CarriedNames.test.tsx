import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import type { AnalysedRecord } from "../../../api/analysedMatches";
import { renderWithProviders } from "../../../test/render";
import { TagRoster } from "../../playerTags/TagRoster";
import type { SquadPanel } from "../../videoLab/useSquadNumbers";
import { useMatchNames, NO_NAMES } from "../../../lib/matchPlayerNames";
import type { MatchPlayers } from "../matchPlayers";
import { NamePlayers } from "./NamePlayers";

/* Spec 1780 (owner, 27 December 2026): names carry over to the team's other matches, "but also enable the user to correct a
 * wrong name". Synthetic names only. The stand-in keeps this match and one earlier match the way the gateway does. */
const RUN = "d".repeat(32), RECORD = "e".repeat(32), EARLIER = "261213 NL vs Hill Town";
type Body = { names: Record<string, string>; remove: string[]; was?: Record<string, string> };
const match = { id: "m", record: { id: RECORD, mine: false } as AnalysedRecord };
const tags = new Map([["6", 6], ["8", 8]]);

function serve(earlier: Record<string, string>, title = EARLIER) {
  const here: Record<string, string> = {}, gone = new Set<string>(), sent: Body[] = [];
  const view = () => { const carried = Object.keys(earlier).filter(k => !(k in here) && !gone.has(k));
    return { names: { ...here, ...Object.fromEntries(carried.map(k => [k, earlier[k]])) }, carried: Object.fromEntries(carried.map(k => [k, title])) }; };
  vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
    const url = String(input);
    if (url === "/_portal/api/me") return Response.json({ csrf_token: "c" });
    if (url.endsWith("/player-names") && url.startsWith("/_portal")) {
      if (init?.method !== "PUT") return Response.json(view());
      const body = JSON.parse(init.body as string) as Body, before = view().names; sent.push(body);
      for (const k of body.remove) { delete here[k]; gone.add(k); }
      for (const [k, v] of Object.entries(body.names)) { here[k] = v; gone.delete(k); }
      for (const [k, old] of Object.entries(body.was ?? {})) if (earlier[k] === old) { if (body.names[k]) earlier[k] = body.names[k]; else delete earlier[k]; }
      const elsewhere = [...Object.keys(body.names), ...body.remove].filter(k => before[k] && before[k] !== here[k] && earlier[k] === before[k]).map(k => ({ player: k, was: before[k], matches: [title] }));
      return Response.json({ ...view(), ...(elsewhere.length ? { elsewhere } : {}) });
    }
    return Response.json({ names: {}, used: [], primary_player_id: null });
  }));
  return { sent, earlier };
}
afterEach(() => vi.unstubAllGlobals());

const roster = () => renderWithProviders(<TagRoster match={match} run={RUN} panel={{ tags, spells: new Map([["6", [[0, 60]]], ["8", [[0, 60]]]]), watchMatch: vi.fn() } as unknown as SquadPanel} />);
const done = vi.fn();
function Stats() { const saved = useMatchNames(match).data ?? NO_NAMES;
  return <NamePlayers match={match} found={{ tags, run: RUN } as unknown as MatchPlayers} players={["6", "8"]} saved={saved} onDone={done} />; }
const box = (n: number) => screen.findByRole("combobox", { name: `Name for ${n}, shirt ${n}` });
const retype = async (n: number, text: string) => { const input = await box(n); await userEvent.clear(input); if (text) await userEvent.type(input, text); return input; };
const offer = () => screen.findByRole("group", { name: "Shirt 6 in other matches" });

it.each([["Player Tags", roster], ["Player Stats", () => renderWithProviders(<Stats />)]])("%s says which match a name was carried over from", async (_, open) => {
  serve({ "6": "Sam Example" }); open();
  await waitFor(async () => expect(await box(6)).toHaveValue("Sam Example"));
  expect(screen.getAllByText(/^Carried over from/)).toHaveLength(1);
  expect(screen.getByText("Carried over from NL vs Hill Town, 13 December 2026")).toBeInTheDocument();
  expect(screen.getByText(/shows on this team.s other matches/)).toBeInTheDocument();
});

it("does not name a match this account cannot open", async () => {
  serve({ "6": "Sam Example" }, ""); roster();
  expect(await screen.findByText("Carried over from another match")).toBeInTheDocument();
});

it("puts a misspelt name right in the other match too, when told to", async () => {
  const { sent, earlier } = serve({ "6": "Sam Exmaple" }); roster();
  await waitFor(async () => expect(await box(6)).toHaveValue("Sam Exmaple"));
  await retype(6, "Sam Example"); await userEvent.tab();
  const asked = within(await offer());
  expect(asked.getByText(/Sam Exmaple/)).toHaveTextContent("NL vs Hill Town, 13 December 2026");
  expect(earlier).toEqual({ "6": "Sam Exmaple" });
  await userEvent.click(asked.getByRole("button", { name: "Change it there too" }));
  await waitFor(() => expect(screen.queryByRole("group", { name: "Shirt 6 in other matches" })).toBeNull());
  expect(sent[1]).toEqual({ names: { "6": "Sam Example" }, remove: [], was: { "6": "Sam Exmaple" } });
  expect(earlier).toEqual({ "6": "Sam Example" });
  // The name is this match's own now.
  expect(screen.queryByText(/^Carried over from/)).toBeNull();
});

it("leaves the other match alone when the shirt was somebody else's there", async () => {
  const { sent, earlier } = serve({ "6": "Sam Example" }); roster();
  await waitFor(async () => expect(await box(6)).toHaveValue("Sam Example"));
  await retype(6, "Pat Demo"); await userEvent.tab();
  await userEvent.click(within(await offer()).getByRole("button", { name: "Only this match" }));
  expect(screen.queryByRole("group", { name: "Shirt 6 in other matches" })).toBeNull();
  expect(sent).toHaveLength(1);
  expect(earlier).toEqual({ "6": "Sam Example" });
});

it("takes a carried name off this match when its box is emptied, and offers the same there", async () => {
  const { sent, earlier } = serve({ "6": "Sam Example" }); roster();
  await waitFor(async () => expect(await box(6)).toHaveValue("Sam Example"));
  await retype(6, ""); await userEvent.tab();
  await userEvent.click(within(await offer()).getByRole("button", { name: "Take it off there too" }));
  await waitFor(() => expect(earlier).toEqual({}));
  expect(sent[1]).toEqual({ names: {}, remove: ["6"], was: { "6": "Sam Example" } });
});

it("asks nothing when a shirt is given its first name", async () => {
  const { sent } = serve({ "6": "Sam Example" }); roster();
  await retype(8, "Kit Sample"); await userEvent.tab();
  expect(await screen.findByText("Name saved.")).toBeInTheDocument();
  expect(sent).toEqual([{ names: { "8": "Kit Sample" }, remove: [] }]);
  expect(screen.queryByRole("group", { name: /in other matches/ })).toBeNull();
});

it("keeps Player Stats' form open for the question, and closes it once answered", async () => {
  done.mockClear();
  const { earlier } = serve({ "6": "Sam Exmaple" }); renderWithProviders(<Stats />);
  await waitFor(async () => expect(await box(6)).toHaveValue("Sam Exmaple"));
  await retype(6, "Sam Example");
  await userEvent.click(screen.getByRole("button", { name: "Save names" }));
  const asked = within(await offer());
  expect(done).not.toHaveBeenCalled();
  await userEvent.click(asked.getByRole("button", { name: "Change it there too" }));
  await waitFor(() => expect(done).toHaveBeenCalledTimes(1));
  expect(earlier).toEqual({ "6": "Sam Example" });
});
