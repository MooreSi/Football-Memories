import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AnalyticsSummary } from "./AnalyticsSummary";
import { MomentRail } from "./MomentRail";
import { Inspector } from "./Inspector";
import { buildMoments } from "./moments";
import type { AnalyticsTag } from "./analyticsTags";
import type { HudlTag } from "./hudlTags";
import type { Review } from "./labTypes";

const tag = (type: AnalyticsTag["type"], team: AnalyticsTag["team"], time_s: number, end_s = time_s): AnalyticsTag =>
  ({ id: `analytics-${type}-${team ?? "none"}-${time_s * 100}`, type, team, time_s, end_s, track_id: null, evidence: "from the pitch" });
const TAGS = [
  tag("possession", "own", 0, 30), tag("possession", "opponent", 30, 40),
  tag("pass", "own", 2), tag("pass", "own", 5), tag("pass", "opponent", 32),
  tag("attacking_third_entry", "own", 10), tag("throw", "opponent", 45), tag("ball_out_of_play", null, 40, 45),
];
/** Spec 1270: possession is summed beside the pitch, never a moment. */
const MOMENT_TAGS = TAGS.filter(t => t.type !== "possession");
const review: Review = { revision: 1, source_sha256: "a".repeat(64), events: [], identities: [], reviewed_intervals: [], review_complete: false, track_labels: [], group_labels: [], rejected_suggestions: [] };

describe("AnalyticsSummary", () => {
  it("says when the tags come from the match moments model rather than the pitch (spec 900)", () => {
    const model: AnalyticsTag[] = [{ id: "moment-shot-0-1250", type: "shot", team: "own", time_s: 12.5, end_s: 12.5, track_id: null, evidence: "Match moments model, 80%" }];
    render(<AnalyticsSummary tags={model} />);
    expect(screen.getByText(/match moments model, trained on Veo's own match events/i)).toBeInTheDocument();
    expect(screen.queryByText(/estimated from tracked positions/i)).toBeNull();
    expect(within(screen.getByRole("table", { name: "Pitch analytics by team" })).getByRole("row", { name: /^Shots/ })).toBeInTheDocument();
  });

  it("counts each team's tags from the 2D pitch and its share of possession", () => {
    render(<AnalyticsSummary tags={TAGS} />);
    const table = screen.getByRole("table", { name: "Pitch analytics by team" });
    const row = (label: string) => within(table).getByRole("row", { name: new RegExp(`^${label}`) });
    expect(within(row("Possession %")).getAllByRole("cell").map(c => c.textContent)).toEqual(["75", "25"]);
    expect(screen.getByText(/stays with a team until the other team takes control/)).toBeInTheDocument();
    expect(within(row("Passes")).getAllByRole("cell").map(c => c.textContent)).toEqual(["2", "1"]);
    expect(within(row("Attacking third entries")).getAllByRole("cell").map(c => c.textContent)).toEqual(["1", "0"]);
    expect(within(row("Throw-ins")).getAllByRole("cell").map(c => c.textContent)).toEqual(["0", "1"]);
    expect(within(table).queryByRole("row", { name: /^Corners/ })).toBeNull();
    expect(screen.getByText(/estimated from tracked positions/i)).toBeInTheDocument();
    expect(screen.getByText(/not Hudl or Veo tags/i)).toBeInTheDocument();
  });
  it("says so when the pitch gives no tags", () => {
    render(<AnalyticsSummary tags={[]} />);
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByText(/no pitch analytics tags yet/i)).toBeInTheDocument();
  });
});

describe("analytics tags in the moment list and inspector", () => {
  const moments = buildMoments({ review, teams: new Map(), analytics: TAGS });
  it("are listed under their own source, Pitch analytics", () => {
    render(<MomentRail moments={moments} visible={moments} filter={{ source: null, team: null, type: null }} setFilter={() => undefined} cursor={null} onPlay={() => undefined} />);
    const chip = screen.getByRole("button", { name: /^Pitch analytics/ });
    expect(chip).toHaveTextContent(String(MOMENT_TAGS.length));
    expect(screen.getAllByText("Analytics").length).toBe(MOMENT_TAGS.length);
  });
  it("are shown as estimates with their evidence and cannot be approved", () => {
    const pass = moments.find(m => m.type === "pass")!;
    render(<Inspector jobId="j" review={review} update={() => undefined} state="idle" error="" moment={pass} track={null} teams={new Map()} at={0} />);
    const card = screen.getByRole("region", { name: "Current moment" });
    expect(within(card).getByText(/Pitch analytics tag/)).toBeInTheDocument();
    expect(within(card).getByText(/from the pitch/)).toBeInTheDocument();
    expect(within(card).queryByRole("button", { name: /Approve/ })).toBeNull();
  });
});

describe("Hudl's tags beside the app's (a run made from a Hudl match)", () => {
  const h = (id: string, type: HudlTag["type"], team: HudlTag["team"], time_s: number, end_s = time_s, label = (type ?? "pressing").replaceAll("_", " ")): HudlTag =>
    ({ id: `hudl-${id}`, code: label.toUpperCase(), label, type, team, time_s, end_s, source_time_s: time_s + 100 });
  const HUDL = [
    h("1", "possession", "own", 0, 20), h("2", "possession", "opponent", 20, 40),
    h("3", "throw", "opponent", 44, 59), h("4", "throw", "own", 60, 75), h("5", "corner", "own", 80, 95),
    h("6", "ball_out_of_play", null, 40, 44), h("7", "ball_out_of_play", null, 76, 80), h("8", null, null, 30, 50),
  ];
  it("puts Hudl's count and the app's side by side for each team", () => {
    render(<AnalyticsSummary tags={TAGS} hudl={{ tags: HUDL, note: null }} />);
    const table = screen.getByRole("table", { name: "Hudl tags and pitch analytics by team" });
    expect(within(table).getAllByRole("columnheader").map(c => c.textContent)).toEqual(["Tag", "Our team", "Opponent", "Hudl", "App", "Hudl", "App"]);
    const row = (label: string) => within(within(table).getByRole("row", { name: new RegExp(`^${label}`) })).getAllByRole("cell").map(c => c.textContent);
    expect(row("Possession %")).toEqual(["50", "75", "50", "25"]);
    expect(row("Throw-ins")).toEqual(["1", "0", "1", "1"]);
    // Hudl tagged a corner the app missed, and the app read passes Hudl does not tag: both rows stay.
    expect(row("Corners")).toEqual(["1", "0", "0", "0"]);
    expect(row("Passes")).toEqual(["0", "2", "0", "1"]);
    expect(within(table).queryByRole("row", { name: /^Goal kicks/ })).toBeNull();
    expect(screen.getByText(/Ball out of play: Hudl 2, app 1/)).toBeInTheDocument();
    expect(screen.getByText(/Hudl's columns are the club's own tags/i)).toBeInTheDocument();
  });
  it("still shows Hudl's counts when the pitch gives no tags", () => {
    render(<AnalyticsSummary tags={[]} hudl={{ tags: HUDL, note: null }} />);
    const table = screen.getByRole("table", { name: "Hudl tags and pitch analytics by team" });
    expect(within(within(table).getByRole("row", { name: /^Throw-ins/ })).getAllByRole("cell").map(c => c.textContent)).toEqual(["1", "0", "1", "0"]);
  });
  it("says why when Hudl's tags could not be read, and keeps the app's table", () => {
    render(<AnalyticsSummary tags={TAGS} hudl={{ tags: null, note: "Hudl's tags are not available: the Hudl helper is not answering on this computer." }} />);
    expect(screen.getByRole("table", { name: "Pitch analytics by team" })).toBeInTheDocument();
    expect(screen.getByText(/the Hudl helper is not answering/)).toBeInTheDocument();
  });
});

describe("Hudl tags in the moment list and inspector", () => {
  const hudl: HudlTag[] = [
    { id: "hudl-1", code: "OPPOSITION THROW", label: "throw", type: "throw", team: "opponent", time_s: 44, end_s: 59, source_time_s: 144 },
    { id: "hudl-2", code: "PRESSING", label: "pressing", type: null, team: null, time_s: 50, end_s: 70, source_time_s: 150 },
  ];
  const moments = buildMoments({ review, teams: new Map(), analytics: TAGS, hudl });
  const rail = (extra: Partial<Parameters<typeof MomentRail>[0]> = {}) => render(<MomentRail moments={moments} visible={moments} filter={{ source: null, team: null, type: null }} setFilter={() => undefined} cursor={null} onPlay={() => undefined} {...extra} />);
  it("are listed under their own source, Hudl tags, in place of the empty Veo row", () => {
    rail({ hudl: { tags: hudl, note: null } });
    expect(screen.getByRole("button", { name: /^Hudl tags/ })).toHaveTextContent("2");
    expect(screen.getByRole("button", { name: /^Pitch analytics/ })).toHaveTextContent(String(MOMENT_TAGS.length));
    expect(screen.queryByRole("button", { name: /^Veo tags/ })).toBeNull();
    expect(screen.getAllByText("Hudl").length).toBe(2);
  });
  it("say why when Hudl's tags could not be read", () => {
    rail({ moments: moments.filter(m => m.source !== "hudl"), visible: [], hudl: { tags: null, note: "Hudl's tags are not available: the Hudl helper is not answering on this computer." } });
    expect(screen.getByRole("button", { name: /^Hudl tags/ })).toHaveTextContent("0");
    expect(screen.getByText(/the Hudl helper is not answering/)).toBeInTheDocument();
  });
  it("a run that is not from Hudl keeps the Veo row and has no Hudl row", () => {
    rail({ moments: moments.filter(m => m.source !== "hudl") });
    expect(screen.getByRole("button", { name: /^Veo tags/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Hudl tags/ })).toBeNull();
  });
  it("are shown as Hudl recorded them and cannot be approved or rejected", () => {
    const throwIn = moments.find(m => m.id === "hudl-1")!;
    render(<Inspector jobId="j" review={review} update={() => undefined} state="idle" error="" moment={throwIn} track={null} teams={new Map()} at={0} />);
    const card = screen.getByRole("region", { name: "Current moment" });
    expect(within(card).getByText(/^Hudl tag ·/)).toBeInTheDocument();
    expect(within(card).getByText(/OPPOSITION THROW/)).toBeInTheDocument();
    expect(within(card).getByText(/as the club tagged them in Hudl/i)).toBeInTheDocument();
    expect(within(card).queryByRole("button", { name: /Approve/ })).toBeNull();
    expect(within(card).queryByRole("button", { name: /Reject/ })).toBeNull();
  });
});
