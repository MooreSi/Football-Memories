import { useEffect } from "react";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setHostedPermissions } from "../../api/hostedPermissions";
import { renderWithProviders } from "../../test/render";
import { PublishMatch } from "./PublishMatch";
import { BASE } from "./useLabData";
import type { SaveState } from "../analysed/libraryVersion";

// Spec 2000: a whole match analysed in the Lab is checked and put in the library. Synthetic data only.
vi.mock("../../api/hostedFlag", () => ({ HOSTED: true }));
const [P1, P2] = ["1".repeat(32), "2".repeat(32)], ARTIFACTS = ["match_moments.json", "pitch_tracks.json", "veo_geometry.json"];
const jobs = [P1, P2].map(id => ({ id, sample_id: `veo-${id}`, state: "complete", artifacts: ARTIFACTS }));
const samples = [P1, P2].map((id, i) => ({ id: `veo-${id}`, veo_match_id: "veo-1", source_offset_s: 588 * i + 0.01, duration_s: 599.97 }));
const match = { id: "veo-1", source: "veo", title: "261228 Riverside vs Newtown", age_group: "U11", team: "Riverside", available: true, duration_s: 1188, halves: [] };
const moments = { version: 1, label_origin: "model", model_sha256: null, kits_ab: [[150, 178], [120, 90]], own_ref_ab: null, moments: [] };
const version = { source_sha256: "a", review_revision: 0, tags: [], possession: { own: 300, opponent: 200 }, saved_at: "2027-01-01T00:00:00+00:00" };
let role: string, saved: Set<string>, records: unknown[], usual: string, posts: { url: string; body: Record<string, unknown> }[], refused: string | null;
const record = (swap: boolean) => ({ id: "e".repeat(32), title: match.title, label: "Trial", veo_match_id: "veo-1", created_at: "", kit_runs: [], mine: true,
  windows: [P1, P2].map((job_id, i) => ({ job_id, offset_s: 588 * i, duration_s: 600, own_kit_index: swap ? 1 : 0 })), match: { team: "Riverside", age_group: "U11", halves: [], score: null } });

beforeEach(() => {
  setHostedPermissions({ hudl: false, veo: true });
  role = "admin"; saved = new Set(); records = []; usual = "same"; posts = []; refused = null;
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input), json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status });
    if (url.endsWith("/_portal/api/me")) return json({ role, csrf_token: "t0" });
    if (url.endsWith("/_portal/api/connections")) return json({ wording: "", hudl: { confirmed_at: null }, veo: { confirmed_at: "2026-12-01" } });
    if (url.endsWith("/helper/veo/library")) return json([match]);
    if (url.endsWith("/analysed-matches")) return json(records);
    if (init?.method === "POST") {
      const body = JSON.parse(String(init.body)); posts.push({ url: url.replace(BASE, ""), body });
      if (url.endsWith("/publish/check")) return json({ record: record(body.swap), usual_kit: body.swap ? "same" : usual, seen_by: ["Demo Family"], teams: ["Riverside"],
        parts: [P1, P2].map((job_id, i) => ({ job_id, offset_s: 588 * i, duration_s: 600, own_kit_index: body.swap ? 1 : 0, votes: [20, 0], how: "moments" })) });
      if (refused) return json({ detail: refused }, 409);
      records = [record(body.swap)];
      return json({ id: "e".repeat(32), title: match.title }, 201);
    }
    if (url.endsWith("/match_moments.json")) return json(moments);
    const job = /jobs\/([0-9]+)\/library-analytics/.exec(url)?.[1];
    if (job) return saved.has(job) ? json(version) : json({ detail: "none" }, 404);
    return json({ detail: `unstubbed ${url}` }, 599);
  }));
});
afterEach(() => { vi.unstubAllGlobals(); });

function Part({ job, onState }: { job: string; onState: (s: SaveState) => void }) {
  useEffect(() => { const t = setTimeout(() => { saved.add(job); onState("saved"); }, 5); return () => clearTimeout(t); }, []);
  return null;
}
const show = (some = jobs) => renderWithProviders(<PublishMatch jobs={some} samples={samples} renderPart={(job, _, onState) => <Part job={job} onState={onState} />} />);
const published = () => posts.filter(p => p.url === "/publish");
const open = async () => fireEvent.click(await screen.findByRole("button", { name: /Check/ }));

it("works out every part, shows the checks and puts the match in the library on the press only", async () => {
  show();
  await open();
  const button = await screen.findByRole("button", { name: "Put it in the library" });
  await waitFor(() => expect(button).toBeEnabled());
  expect([...saved].sort()).toEqual([P1, P2]);
  expect(screen.getByText(/Demo Family/)).toBeInTheDocument(); // who will see it, before the press
  expect(published()).toEqual([]);
  fireEvent.click(button);
  expect(await screen.findByText(/is in the library/)).toBeInTheDocument();
  expect(published().map(p => p.body)).toEqual([{ match_id: "veo-1", windows: [{ start_s: 0, duration_s: 600 }, { start_s: 588, duration_s: 600 }], swap: false }]);
});
it("turns the teams round, checks again and publishes them that way", async () => {
  usual = "other";
  show();
  await open();
  fireEvent.click(await screen.findByRole("button", { name: "Swap the teams" }));
  await waitFor(() => expect(posts.at(-1)!.body.swap).toBe(true));
  const button = await screen.findByRole("button", { name: "Put it in the library" });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  await waitFor(() => expect(published().map(p => p.body.swap)).toEqual([true]));
});
it("says what the server refused", async () => {
  refused = "Not every part of the match is analysed.";
  show();
  await open();
  const button = await screen.findByRole("button", { name: "Put it in the library" });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  expect(await screen.findByRole("alert")).toHaveTextContent(refused);
});
it.each([
  ["a match with a part still to analyse", () => show([jobs[0]])],
  ["a match already in the library", () => { records = [record(false)]; return show(); }],
  ["anybody but the admin", () => { role = "user"; return show(); }],
])("offers nothing for %s", async (_, render) => {
  const { container } = render();
  // The match has been read, so an empty card is a decision and not a page still loading.
  await waitFor(() => expect(vi.mocked(fetch).mock.calls.map(c => String(c[0])).some(u => u.endsWith("/helper/veo/library"))).toBe(true));
  await new Promise(r => setTimeout(r, 60));
  expect(container).toBeEmptyDOMElement();
});
