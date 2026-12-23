import { afterEach, expect, it, vi } from "vitest";
import { asReview, reviewBody } from "./useLabData";

afterEach(() => vi.restoreAllMocks());

it("sends numbered players only once there are some (older gateways refuse the key)", () => {
  expect(reviewBody(asReview({}))).not.toHaveProperty("squad");
  const squad = { marks: [{ job_id: "a".repeat(32), track: 2, time_s: 199, player: "8" }], subs: [], tags: [{ player: "8", tag: 3 }] };
  expect(reviewBody(asReview({ squad }))).toMatchObject({ squad });
  // An undone answer is sent too, or it would come back.
  expect(reviewBody(asReview({ squad: { marks: [], subs: [], tags: [{ player: "8", tag: 3 }] } }))).toHaveProperty("squad.marks", []);
  // What an untouched run comes back with from the gateway.
  expect(reviewBody(asReview({ squad: null }))).not.toHaveProperty("squad");
});
