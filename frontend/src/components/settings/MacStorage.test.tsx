import { screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import { LowSpaceWarning, MacStorage } from "./MacStorage";
vi.mock("../../api/hostedFlag", () => ({ HOSTED: true }));

const GB = 1024 ** 3;
const REPORT = {
  checked_at: 1_800_000_000, films_bytes: 97 * GB, runs: 26, runs_bytes: 36 * GB, published_bytes: 18 * GB,
  archived_runs: 35, archived_bytes: 140 * GB, freed_bytes: 12 * GB, waiting: null,
  mini: { free_bytes: 140 * GB, total_bytes: 926 * GB, low: false },
  macbook: { free_bytes: 72 * GB, total_bytes: 460 * GB, low: false },
};
const answers = (body: unknown, status = 200) => vi.stubGlobal("fetch", vi.fn(async () => Response.json(body, { status })));
afterEach(() => vi.unstubAllGlobals());

it("shows the free space of both Macs and what has been removed", async () => {
  answers(REPORT);
  renderWithProviders(<MacStorage />);
  const mini = await screen.findByRole("group", { name: "Mac mini" });
  expect(within(mini).getByText("140.0 GB free")).toBeInTheDocument();
  expect(within(screen.getByRole("group", { name: "MacBook Pro" })).getByText("72.0 GB free")).toBeInTheDocument();
  expect(screen.getByText("12.0 GB")).toBeInTheDocument();
  expect(screen.getByText(/never removed/)).toBeInTheDocument();
  expect(screen.queryByRole("alert")).toBeNull();
});

it("warns when a Mac is low on space and says which", async () => {
  answers({ ...REPORT, mini: { ...REPORT.mini, free_bytes: 9 * GB, low: true } });
  renderWithProviders(<MacStorage />);
  expect(await screen.findByRole("alert")).toHaveTextContent("The Mac mini has 9.0 GB free");
});

it("says why finished runs are not moving", async () => {
  answers({ ...REPORT, macbook: null, waiting: "away" });
  renderWithProviders(<MacStorage />);
  expect(await screen.findByText("Not connected")).toBeInTheDocument();
  expect(screen.getByText(/move when the MacBook is connected/)).toBeInTheDocument();
});

it("says when nothing has been measured, or the gateway is older than this", async () => {
  answers({ checked_at: null });
  const first = renderWithProviders(<MacStorage />);
  expect(await screen.findByText(/not been measured/)).toBeInTheDocument();
  first.unmount();
  answers({}, 404);
  renderWithProviders(<MacStorage />);
  expect(await screen.findByText("Storage could not be read.")).toBeInTheDocument();
});

it("shows the short warning only when a Mac is low", async () => {
  answers(REPORT);
  const fine = renderWithProviders(<LowSpaceWarning admin />);
  await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
  expect(screen.queryByRole("alert")).toBeNull();
  fine.unmount();
  answers({ ...REPORT, macbook: { ...REPORT.macbook, free_bytes: 5 * GB, low: true } });
  renderWithProviders(<LowSpaceWarning admin />);
  expect(await screen.findByRole("alert")).toHaveTextContent("The MacBook Pro has 5.0 GB free");
});

it("asks nothing for anybody but the admin", () => {
  answers(REPORT);
  renderWithProviders(<LowSpaceWarning admin={false} />);
  expect(fetch).not.toHaveBeenCalled();
});
