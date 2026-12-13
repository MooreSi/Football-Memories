import { render, screen, within } from "@testing-library/react";
import { createRef } from "react";
import { describe, expect, it } from "vitest";
import type { AnalyticsTag, AnalyticsType } from "./analyticsTags";
import type { HudlTag } from "./hudlTags";
import { LabVideo } from "./LabVideo";
import type { Assignments, Team, VeoTags } from "./labTypes";
import type { Live } from "./LiveAnalytics";
import { WholePitchVideo } from "./WholePitchVideo";
import type { PitchPerson } from "./veoPitch";

/* Spec 980: the call on the video, the club's tag under it, and the graphic of the call. Synthetic:
 * two of our players (tracks 3 and 5) stand in the picture for 20 s; no footage. */
const tag = (type: AnalyticsType, team: Team | null, time_s: number, end_s = time_s, extra: Partial<AnalyticsTag> = {}): AnalyticsTag =>
  ({ id: `analytics-${type}-${team ?? "none"}-${Math.round(time_s * 100)}`, type, team, time_s, end_s, track_id: null, evidence: "", ...extra });
const TAGS = [
  tag("possession", "own", 0, 10, { track_id: 3, carriers: [{ time_s: 0, track_id: 3 }, { time_s: 3, track_id: 5 }] }),
  tag("pass", "own", 2, 3, { track_id: 3, to_track_id: 5, metres: 15 }),
  tag("ball_out_of_play", null, 10, 16), tag("throw", "opponent", 16, 16, { track_id: 5 }),
];
const HUDL: HudlTag[] = [
  { id: "hudl-1", code: "OPP POSSESSION", label: "possession", type: "possession", team: "opponent", time_s: 0, end_s: 8, source_time_s: 100 },
  { id: "hudl-2", code: "OPP THROW", label: "throw", type: "throw", team: "opponent", time_s: 12, end_s: 27, source_time_s: 112 },
];
const TIMES = Array.from({ length: 41 }, (_, i) => i / 2);
const ASSIGNMENTS: Assignments = { image_width: 1920, image_height: 1080, observations: TIMES.flatMap(t => [
  { track_id: 3, time_s: t, team_id: null, role: "unknown", image_box: [0.2, 0.5, 0.25, 0.7] },
  { track_id: 5, time_s: t, team_id: null, role: "unknown", image_box: [0.68, 0.42, 0.71, 0.55] },
]) };

function show(at: number, live: Partial<Live> = {}) {
  return render(<LabVideo src="clip.mp4" videoRef={createRef<HTMLVideoElement>()} at={at} onTime={() => undefined} assignments={ASSIGNMENTS} teams={new Map()} selected={null} onSelect={() => undefined} showBoxes
    live={{ analytics: TAGS, graphics: true, ...live }} />);
}
const pills = () => screen.getByRole("group", { name: "Live analytics" });
const graphic = () => screen.queryByRole("img", { name: /^Analytics graphic/ });

describe("the call on the video (spec 980)", () => {
  it("says what the app has at the playhead, with the team", () => {
    show(2.5);
    expect(within(pills()).getByLabelText("Analytics now: Our team, Pass")).toHaveTextContent(/App.*Our team.*Pass/);
  });

  it("never calls possession on the video: it is a statistic beside the pitch (spec 1270)", () => {
    show(1);
    expect(within(pills()).getByLabelText("Analytics now: no call")).toHaveTextContent(/No call/);
    expect(screen.queryByText(/Possession/i)).toBeNull();
  });

  it("changes as the playhead moves: a pass, out of play with no team, a throw to the opponent, then nothing", () => {
    const view = show(2.5);
    expect(screen.getByLabelText("Analytics now: Our team, Pass")).toBeInTheDocument();
    view.unmount(); const out = show(12);
    expect(screen.getByLabelText("Analytics now: Ball out of play")).toBeInTheDocument();
    out.unmount(); const thrown = show(17);
    expect(screen.getByLabelText("Analytics now: Opponent, Throw-in")).toBeInTheDocument();
    thrown.unmount(); show(40);
    expect(screen.getByLabelText("Analytics now: no call")).toHaveTextContent(/No call/);
  });

  it("calls nothing and draws nothing before kick-off: the pill says Pre-match (owner rule, 13 December 2026)", () => {
    const view = show(2.5, { kickOff: 5 });
    expect(within(pills()).getByLabelText("Analytics now: Pre-match")).toHaveTextContent(/App.*Pre-match/);
    expect(graphic()).toBeNull();
    expect(screen.queryByText(/Pass/)).toBeNull();
    view.unmount(); show(17, { kickOff: 5 });
    expect(screen.getByLabelText("Analytics now: Opponent, Throw-in")).toBeInTheDocument();
  });

  it("puts Hudl's tag under it only while Hudl has one, in Hudl's team and words", () => {
    const view = show(13, { hudl: HUDL });
    expect(within(pills()).getByLabelText("Hudl tag now: Opponent, Throw")).toHaveTextContent(/Hudl.*Opponent.*Throw/);
    // The app's pill comes first, Hudl's under it.
    expect(within(pills()).getAllByRole("group").map(p => p.getAttribute("aria-label"))[1]).toBe("Hudl tag now: Opponent, Throw");
    view.unmount(); const held = show(1, { hudl: HUDL });
    // Hudl's possession is a statistic too, never shown on the video (owner, 13 Dec 2026).
    expect(screen.queryByLabelText(/^Hudl tag now/)).toBeNull();
    held.unmount(); const none = show(9, { hudl: HUDL });
    expect(screen.queryByLabelText(/^Hudl tag now/)).toBeNull();
    expect(screen.getByLabelText("Analytics now: no call")).toBeInTheDocument();
    none.unmount(); show(17, { hudl: HUDL });
    expect(screen.getByLabelText("Hudl tag now: Opponent, Throw")).toBeInTheDocument();
  });

  it("puts Veo's tag under it on a Veo run", () => {
    const veo: VeoTags = { events: [{ id: "e1", type: "shot", time_s: 5, side: "own" }], highlights: [] };
    const view = show(5.5, { veo });
    expect(screen.getByLabelText("Veo tag now: Our team, Shot")).toBeInTheDocument();
    view.unmount(); show(15, { veo });
    expect(screen.queryByLabelText(/^Veo tag now/)).toBeNull();
  });

  it("shows no pills at all on a run with no analytics and no club tags", () => {
    show(1, { analytics: [] });
    expect(screen.queryByRole("group", { name: "Live analytics" })).toBeNull();
  });
});

describe("the graphic of the call (spec 980)", () => {
  it("draws the pass as an arrow between the two players with a ring under each and its length", () => {
    show(2.6);
    const svg = graphic()!;
    expect(svg).toHaveAccessibleName("Analytics graphic: Our team, Pass");
    expect(svg.querySelectorAll("[data-graphic='arrow']")).toHaveLength(1);
    expect(svg.querySelectorAll("[data-graphic='ring']")).toHaveLength(2);
    expect(svg).toHaveTextContent(/PASS.*15 m/);
  });

  it("draws nothing while only a possession is in force (spec 1270)", () => {
    show(1);
    expect(graphic()).toBeNull();
  });

  it("gives a restart a strap with the team and the call", () => {
    show(17);
    const strap = screen.getByRole("group", { name: "Analytics strap" });
    expect(strap).toHaveTextContent(/Opponent.*Throw-in/);
  });

  it("is not drawn with the switch off, while the pills stay", () => {
    show(2.6, { graphics: false });
    expect(graphic()).toBeNull();
    expect(screen.getByLabelText("Analytics now: Our team, Pass")).toBeInTheDocument();
    // Negative control for the strap too.
    screen.getByLabelText("Analytics now: Our team, Pass");
    expect(screen.queryByRole("group", { name: "Analytics strap" })).toBeNull();
  });

  it("is not drawn when nothing is called", () => {
    show(40);
    expect(graphic()).toBeNull();
    expect(screen.queryByRole("group", { name: "Analytics strap" })).toBeNull();
  });
});

describe("the whole-pitch view (spec 980)", () => {
  const view = { width: 2000, height: 600, pitch_lines: [] } as unknown as Parameters<typeof WholePitchVideo>[0]["view"];
  const whole = (at: number, graphics = true) => render(<WholePitchVideo src="view.mp4" videoRef={createRef<HTMLVideoElement>()} at={at} onTime={() => undefined} view={view} people={[]}
    infoAt={() => ({ basis: null })} followOf={() => null} selected={null} onSelect={() => undefined}
    live={{ analytics: [tag("goal", "own", 30)], veo: { events: [{ id: "g", type: "goal", time_s: 31, side: "own" }], highlights: [] }, graphics }} />);

  it("shows the call, Veo's tag under it and the strap", () => {
    whole(31);
    expect(screen.getByLabelText("Analytics now: Our team, Goal")).toBeInTheDocument();
    expect(screen.getByLabelText("Veo tag now: Our team, Goal")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Analytics strap" })).toHaveTextContent(/Our team.*Goal/);
  });

  it("keeps the pills off the short, wide picture: in a bar above it, the strap at its top clear of the video's controls", () => {
    whole(31);
    const picture = screen.getByRole("img", { name: /^Whole pitch:/ }).parentElement!;
    expect(picture.querySelector("video")).not.toBeNull();
    // The bar is beside the picture in the player, not over it.
    const pills = screen.getByRole("group", { name: "Live analytics" });
    expect(picture.contains(pills)).toBe(false);
    expect(pills.className).not.toMatch(/\babsolute\b/);
    expect(pills.parentElement).toBe(picture.parentElement);
    expect(pills.compareDocumentPosition(picture) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The strap stays on the picture, at its top.
    const strap = screen.getByRole("group", { name: "Analytics strap" });
    expect(picture.contains(strap)).toBe(true);
    expect(strap).toHaveAttribute("data-place", "top");
  });

  it("rings the players and draws the pass arrow on the whole pitch, through each marker's follow-cam player", () => {
    // Pitch people 10 and 11 are the follow-cam's tracks 3 and 5, 40 m apart across the view.
    const person = (id: number, vx: number): PitchPerson => ({ id, samples: [0, 1, 2, 3, 4, 5].map(t => ({ t, x: 0, y: 0, vx, vy: 400, follow: null, lab: null })) });
    const follow: Record<number, number> = { 10: 3, 11: 5 };
    const pass = (graphics: boolean) => render(<WholePitchVideo src="view.mp4" videoRef={createRef<HTMLVideoElement>()} at={2.5} onTime={() => undefined} view={view}
      people={[person(10, 600), person(11, 1400)]} infoAt={() => ({ basis: null })} followOf={id => follow[id] ?? null} selected={null} onSelect={() => undefined}
      live={{ analytics: TAGS, graphics }} />);
    const { container, unmount } = pass(true);
    expect(container.querySelector('[data-graphic="arrow"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-graphic="ring"]').length).toBe(2);
    // The layer takes the picture's own shape (about 3.6 to 1), not the follow-cam's 16:9.
    const layer = screen.getByRole("img", { name: /^Analytics graphic/ });
    expect(layer).not.toHaveClass("aspect-video");
    expect(layer).toHaveClass("inset-0", "h-full");
    unmount();
    const off = pass(false).container;
    expect(off.querySelector("[data-graphic]")).toBeNull();
  });

  it("drops the strap with the switch off", () => {
    whole(31, false);
    expect(screen.getByLabelText("Analytics now: Our team, Goal")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Analytics strap" })).toBeNull();
  });
});
