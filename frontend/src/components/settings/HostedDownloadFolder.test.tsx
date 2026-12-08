import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders, stubFetch } from "../../test/render";
import { HostedDownloadFolder } from "./HostedDownloadFolder";

/** Spec 1170 (owner request 2026-12-08): the admin's hosted library saves downloads to the
 *  owner's network share. The gateway mounts that one folder; the page offers it or the
 *  library's own storage, and lists the files where downloads now go. */

vi.mock("../../api/hostedFlag", () => ({ HOSTED: true }));
afterEach(() => vi.unstubAllGlobals());

const helper = `${window.location.origin}/helper`;
const permitted = { hudl: { confirmed_at: "2026-11-19T10:00:00Z" }, veo: { confirmed_at: null }, wording: "" };
const share = { folder: "/data/share", label: "/Volumes/SMB_Share/Football", available: true, in_use: false };
const inLibrary = {
  folder: "/data/inbox", default_folder: "/data/inbox", is_default: true, free_bytes: 50 * 2 ** 30,
  saved_unavailable: false, share,
  files: [{ name: "RCW vs SBITC Eagles 2026-11-09.mp4", size: 2 * 2 ** 30, modified: 1762780000 }],
};
const onShare = {
  ...inLibrary, folder: "/data/share", is_default: false, share: { ...share, in_use: true },
  files: [{ name: "Norton Lindsay vs. SBITC Eagles 2026-11-09.mp4", size: 3 * 2 ** 30, modified: 1762790000 }],
};
const posted = (path: string) =>
  vi.mocked(fetch).mock.calls.filter((c) => String(c[0]).endsWith(path)).map((c) => JSON.parse(String(c[1]?.body)));

it("lets the admin move new downloads to the network share and lists the files there", async () => {
  stubFetch({ "/_portal/api/connections": permitted, [`${helper}/downloads`]: inLibrary, [`${helper}/downloads/folder`]: onShare });
  renderWithProviders(<HostedDownloadFolder />);
  const region = await screen.findByRole("region", { name: "Downloaded files" });
  expect(await within(region).findByText("Library storage")).toBeInTheDocument();
  expect(within(region).getByText("RCW vs SBITC Eagles 2026-11-09.mp4")).toBeInTheDocument();
  await userEvent.setup().click(within(region).getByRole("button", { name: /Save to network share/ }));
  expect(posted("/downloads/folder")).toEqual([{ action: "share" }]);
  expect(await within(region).findByText("/Volumes/SMB_Share/Football")).toBeInTheDocument();
  expect(within(region).getByText("Norton Lindsay vs. SBITC Eagles 2026-11-09.mp4")).toBeInTheDocument();
  expect(within(region).getByRole("button", { name: /Use library storage/ })).toBeInTheDocument();
  expect(within(region).queryByRole("button", { name: /Change folder/ })).toBeNull();
});

it("goes back to library storage", async () => {
  stubFetch({ "/_portal/api/connections": permitted, [`${helper}/downloads`]: onShare, [`${helper}/downloads/folder`]: inLibrary });
  renderWithProviders(<HostedDownloadFolder />);
  await userEvent.setup().click(await screen.findByRole("button", { name: /Use library storage/ }));
  expect(posted("/downloads/folder")).toEqual([{ action: "reset" }]);
  expect(await screen.findByRole("button", { name: /Save to network share/ })).toBeInTheDocument();
});

it("says when the share is not reachable and offers no switch to it", async () => {
  const down = { ...inLibrary, saved_unavailable: true, share: { ...share, available: false } };
  stubFetch({ "/_portal/api/connections": permitted, [`${helper}/downloads`]: down });
  renderWithProviders(<HostedDownloadFolder />);
  expect(await screen.findByRole("alert")).toHaveTextContent(/network share is not reachable/);
  expect(screen.getByRole("button", { name: /Save to network share/ })).toBeDisabled();
});

it("shows nothing in a library without a network share", async () => {
  stubFetch({ "/_portal/api/connections": permitted, [`${helper}/downloads`]: { ...inLibrary, share: null } });
  const { container } = renderWithProviders(<HostedDownloadFolder />);
  await vi.waitFor(() => expect(vi.mocked(fetch).mock.calls.some((c) => String(c[0]).endsWith("/helper/downloads"))).toBe(true));
  expect(container).toBeEmptyDOMElement();
});
