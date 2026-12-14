import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { stubFetch } from "../../test/render";
import { PartsRefresh, type PartPublished } from "./PartsRefresh";
import type { AnalysedRecord } from "../../api/analysedMatches";
import type { LibraryVersion, SaveState } from "./libraryVersion";
import type { MatchMoments } from "../videoLab/matchMoments";
import { BASE } from "../videoLab/useLabData";
import type { PanoramaReview } from "../videoLab/panorama";

/* Spec 1290: with a part of a library match open in the Lab, the other parts whose library version
 * used the wrong side are worked out again hidden, one at a time, and saved; nothing is analysed. */

afterEach(() => { vi.unstubAllGlobals(); });
const id = (c: string) => c.repeat(32);
const [P1, P2, P3] = [id("1"), id("2"), id("3")];
const record: AnalysedRecord = { id: id("e"), title: "Easington", label: "Trial", veo_match_id: "veo-1", created_at: "", kit_runs: [], match: {}, mine: true,
  windows: [{ job_id: P1, offset_s: 0, duration_s: 600, own_kit_index: 1 }, { job_id: P2, offset_s: 588, duration_s: 600, own_kit_index: 0 }, { job_id: P3, offset_s: 1176, duration_s: 600, own_kit_index: 0 }] };
const RED_YELLOW = [[165.2, 154.5], [122.2, 159.3]];
const file = (kits: number[][]): MatchMoments => ({ version: 1, label_origin: "model", model_sha256: null, kits_ab: kits, own_ref_ab: null,
  moments: [{ type: "SHOT", side: "own", time_s: 5, source_time_s: 5, score: 0.9, rule: null, label_origin: "model", confirmed: false }] });
const shot = (team: "own" | "opponent") => ({ id: "moment-shot-0-500", type: "shot" as const, team, time_s: 5, end_s: 5, track_id: null, evidence: "" });
// Part 1: the owner's labels (our players in yellow). Part 2 was saved with the record's red; part 3 already with yellow.
const versions: LibraryVersion[] = [
  { source_sha256: "a", review_revision: 8, job_id: P1, tags: [shot("own")], kits: [{ team: "own", role: "player", lab: [201, 129, 191], examples: 49 }, { team: "opponent", role: "player", lab: [132, 193, 158], examples: 270 }] },
  { source_sha256: "b", review_revision: 0, job_id: P2, tags: [shot("own")] },
  { source_sha256: "c", review_revision: 0, job_id: P3, tags: [shot("opponent")] },
];
const routes = { [`${BASE}/jobs/${P1}/files/match_moments.json`]: file([[139.7, 177.1], [188.7, 149.2]]),
  [`${BASE}/jobs/${P2}/files/match_moments.json`]: file(RED_YELLOW),
  [`${BASE}/jobs/${P3}/files/match_moments.json`]: file(RED_YELLOW) };

/** Stands in for the hidden Workspace: records what it was given and reports a save. */
function Part({ job, published, onState, seen }: { job: string; published: PartPublished; onState: (s: SaveState) => void; seen: { job: string; published: PartPublished }[] }) {
  useEffect(() => { seen.push({ job, published }); onState("saving"); const t = setTimeout(() => onState("saved"), 5); return () => clearTimeout(t); }, []);
  return null;
}

function setup() {
  stubFetch(routes);
  const seen: { job: string; published: PartPublished }[] = [];
  const onSaved = vi.fn();
  render(<QueryClientProvider client={new QueryClient()}>
    <PartsRefresh record={record} selected={P1} versions={versions} onSaved={onSaved}
      renderPart={(job, published, onState) => <Part job={job} published={published} onState={onState} seen={seen} />} />
  </QueryClientProvider>);
  return { seen, onSaved };
}

it("works out again only the part saved with the side your labels no longer give, with the kits taught elsewhere", async () => {
  const { seen, onSaved } = setup();
  await waitFor(() => expect(screen.getByRole("status", { name: "Other parts in the library" }).textContent).toContain("up to date in the library (1 updated"));
  expect(seen.map(s => s.job)).toEqual([P2]);
  expect(seen[0].published.ownKitIndex).toBe(0);
  expect(seen[0].published.taught.map(k => `${k.team} ${k.role}`)).toEqual(["own player", "opponent player"]);
  expect(onSaved).toHaveBeenCalledTimes(1);
});

it("works out every other part again on request, one at a time", async () => {
  const { seen } = setup();
  await waitFor(() => expect(seen.map(s => s.job)).toEqual([P2]));
  await waitFor(() => expect(screen.getByRole("button", { name: /Update every part/ })).toBeEnabled());
  await userEvent.click(screen.getByRole("button", { name: /Update every part/ }));
  await waitFor(() => expect(seen.map(s => s.job)).toEqual([P2, P2, P3]));
  await waitFor(() => expect(screen.getByRole("status", { name: "Other parts in the library" }).textContent).toContain("2 updated"));
});

it("carries a pitch size and whole-pitch outline changed in the open part into the other parts, then brings them up to date", async () => {
  const VIEW = { width: 4096, height: 1072, projection: "equirectangular", camera_m: [2.36, -4.64, -26.29], theta0: -1.56, phi0: 0.03, focal: 1310 };
  const stored = { revision: 3, source_sha256: "s".repeat(64), events: [], identities: [], reviewed_intervals: [], review_complete: false, track_labels: [{ track_id: 5, team: "own", role: "player" }] };
  const puts: { url: string; body: Record<string, unknown> }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const json = (v: unknown) => new Response(JSON.stringify(v), { status: 200, headers: { "Content-Type": "application/json" } });
    if (url.endsWith("/_portal/api/me")) return json({ csrf_token: "t" });
    if (init?.method === "PUT") { const body = JSON.parse(String(init.body)); puts.push({ url, body }); return json({ ...body, revision: body.revision + 1 }); }
    if (url.endsWith("/review")) return json(stored);
    if (url.endsWith("/veo_geometry.json")) return json({ view: url.includes(P3) ? { ...VIEW, theta0: -1.2 } : VIEW });
    if (url in routes) return json(routes[url]);
    return new Response("{}", { status: 404 });
  }));
  const seen: { job: string; published: PartPublished }[] = [];
  const outline: PanoramaReview = { panorama_id: "a".repeat(64), points: [[0.1, 0.6], [0.9, 0.6], [0.8, 0.3], [0.2, 0.3]], halfway: null, accepted: true };
  const settings = (o: typeof outline | null, size: { length_m: number; width_m: number } | null) => ({ pitch_size: size, match_names: [], outline: o, view: JSON.stringify([VIEW.width, VIEW.height, VIEW.projection, VIEW.camera_m, VIEW.theta0, VIEW.phi0, VIEW.focal]) });
  const tree = (s: ReturnType<typeof settings>) => <QueryClientProvider client={client}>
    <PartsRefresh record={record} selected={P1} versions={versions.map(v => ({ ...v, tags: v.job_id === P2 ? [shot("opponent")] : v.tags }))} onSaved={() => undefined} settings={s}
      panoramaOf={id => id[0].repeat(64)} renderPart={(job, published, onState) => <Part job={job} published={published} onState={onState} seen={seen} />} />
  </QueryClientProvider>;
  const client = new QueryClient();
  const view = render(tree(settings(null, null)));
  await waitFor(() => expect(screen.getByRole("button", { name: /Update every part/ })).toBeEnabled());
  expect(puts).toEqual([]);
  view.rerender(tree(settings(outline, { length_m: 60, width_m: 40 })));
  await waitFor(() => expect(screen.getByRole("status", { name: "Carried to the other parts" }).textContent)
    .toBe("The pitch size and the whole-pitch outline carried to part 2, 3. The outline was not carried to part 3: Veo's whole-pitch view is not the same there."));
  expect(puts.map(p => [/jobs\/([0-9a-f]{32})\/review/.exec(p.url)?.[1], p.body.pitch_size, (p.body.pitch_panorama as { panorama_id?: string } | undefined)?.panorama_id ?? null, p.body.track_labels]))
    .toEqual([[P2, { length_m: 60, width_m: 40 }, "2".repeat(64), stored.track_labels], [P3, { length_m: 60, width_m: 40 }, null, stored.track_labels]]);
  await waitFor(() => expect(seen.map(s => s.job)).toEqual([P2, P3]));
});
