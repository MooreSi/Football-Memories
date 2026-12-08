import { expect, it } from "vitest";
import { territory } from "./territory";

// Owner request 2026-12-08: where a Hudl match was played, from the third-entry tags. Each
// entry names the side with the ball and the third it is in from that side's view, so
// "OPPOSITION ATTACKING THIRD ENTRY" puts the ball in our third. Synthetic data only.
const m = (category: string, time_s: number) => ({ id: `${category}-${time_s}`, category, time_s, duration_s: 2 });
// Enough pairing for codeSides to know RIVERSIDE FC is our prefix.
const sided = [m("RIVERSIDE FC POSSESSION", 0), m("OPPOSITION POSSESSION", 0)];

it("adds up the time the ball spends in each third until the next entry", () => {
  const moments = [...sided,
    m("RIVERSIDE FC DEFENSIVE THIRD ENTRY", 0),   // our third, 10 s
    m("RIVERSIDE FC MIDFIELD THIRD ENTRY", 10),   // middle, 10 s
    m("RIVERSIDE FC ATTACKING THIRD ENTRY", 20),  // their third, 20 s
    m("OPPOSITION DEFENSIVE THIRD ENTRY", 30),    // still their third
    m("OPPOSITION MIDFIELD THIRD ENTRY", 40),     // middle, 10 s
    m("OPPOSITION ATTACKING THIRD ENTRY", 50),    // our third, 10 s
    m("RIVERSIDE FC MIDFIELD THIRD ENTRY", 60),   // last entry: nothing after it to measure
  ];
  expect(territory(moments, "Riverside")).toEqual({ ours: 20, middle: 20, theirs: 20, oursPct: 33, middlePct: 34, theirsPct: 33 });
});

it("caps a long gap between entries at 30 seconds and stops at the end of a half", () => {
  const moments = [...sided,
    m("RIVERSIDE FC ATTACKING THIRD ENTRY", 0),   // 100 s gap, counted as 30
    m("OPPOSITION ATTACKING THIRD ENTRY", 100),   // half ends 5 s later
    m("END HALF", 105),
    m("RIVERSIDE FC MIDFIELD THIRD ENTRY", 400),  // 15 s
    m("OPPOSITION ATTACKING THIRD ENTRY", 415),
  ];
  expect(territory(moments, "Riverside")).toEqual({ ours: 5, middle: 15, theirs: 30, oursPct: 10, middlePct: 30, theirsPct: 60 });
});

it("percentages always add up to 100", () => {
  const moments = [...sided,
    m("RIVERSIDE FC DEFENSIVE THIRD ENTRY", 0), m("RIVERSIDE FC MIDFIELD THIRD ENTRY", 1),
    m("RIVERSIDE FC ATTACKING THIRD ENTRY", 2), m("OPPOSITION MIDFIELD THIRD ENTRY", 3),
  ];
  const t = territory(moments, "Riverside");
  expect(t && t.oursPct + t.middlePct + t.theirsPct).toBe(100);
});

it("is null when the match has no sided third entries", () => {
  expect(territory([...sided, m("RIVERSIDE FC CORNER", 5), m("BIB MIDFIELD THIRD ENTRY", 6), m("BIB ATTACKING THIRD ENTRY", 9)], "Riverside")).toBeNull();
});
