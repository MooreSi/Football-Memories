import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useParams } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "../test/render";
import { PlayerPage } from "./PlayerPage";

// Spec 1670: a library with only Veo has no Hudl tag to pick a player from, so the details are typed in.
const H = "http://127.0.0.1:8766";
const made = {
  id: 9, display_name: "Sam Example", shirt_number: "7", position: "Midfielder", club_name: "Riverside Juniors", card_style: "gold", photo_url: null,
  is_primary: true, totals: { matches: 0, moments: 0, unwatched: 0, favourites: 0 }, categories: [], teams: [], per_match: [], teammates: [],
  first_match_date: null, latest_match_date: null,
};
const veo = [
  { id: "a", source: "veo", title: "261108 Hill Town vs Northgate", age_group: "U11", available: true },
  { id: "b", source: "veo", title: "261101 Hill Town vs Ash", age_group: "U11", available: true },
];

type Call = { method: string; path: string; body: unknown };
type Reply = { status: number; body: unknown };
const ok = (body: unknown): Reply => ({ status: 200, body });

/** Fetch by method and path; an unstubbed request fails the test loudly. */
function stub(writes: Record<string, Reply> = {}, more: Record<string, unknown> = {}) {
  const reads: Record<string, unknown> = {
    "/api/preferences": { primary_player_id: null }, "/api/players": [], "/api/players/tagged-codes": [],
    "/api/settings/home-teams": { hudl: null, veo: "Riverside Juniors" }, [`${H}/library`]: [], [`${H}/veo/library`]: veo, ...more,
  };
  const calls: Call[] = [];
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input).split("?")[0], method = init?.method ?? "GET";
    calls.push({ method, path, body: typeof init?.body === "string" ? JSON.parse(init.body) : init?.body });
    const reply = method === "GET" ? (path in reads ? ok(reads[path]) : undefined) : writes[`${method} ${path}`];
    return new Response(JSON.stringify(reply?.body ?? { detail: `unstubbed ${method} ${path}` }), { status: reply?.status ?? 599, headers: { "Content-Type": "application/json" } });
  }));
  return calls;
}
const writesOf = (calls: Call[]) => calls.filter((c) => c.method !== "GET").map((c) => `${c.method} ${c.path}`);

function Hub() { return <p>hub {useParams().id}</p>; }
function renderPage() {
  return renderWithProviders(<Routes><Route path="/player" element={<PlayerPage />} /><Route path="/player/:id" element={<Hub />} /></Routes>, "/player");
}
const hideHudl = () => localStorage.setItem("fm.connections.hidden", JSON.stringify(["hudl"]));

// The crop popup paints on a canvas; jsdom has none.
beforeEach(() => {
  vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 800, height: 800, close: vi.fn() })));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => ({
    drawImage: vi.fn(), fillRect: vi.fn(), save: vi.fn(), restore: vi.fn(), translate: vi.fn(), rotate: vi.fn(), scale: vi.fn(), fillStyle: "",
  }) as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (cb: BlobCallback) {
    cb(new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: "image/jpeg" }));
  });
  URL.createObjectURL = vi.fn(() => "blob:preview");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); localStorage.clear(); });

async function choosePhoto() {
  await userEvent.upload(screen.getByLabelText("Choose a photo"), new File([new Uint8Array([0xff, 0xd8, 0xff])], "me.png", { type: "image/png" }));
  await userEvent.click(within(await screen.findByRole("dialog", { name: "Crop photo" })).getByRole("button", { name: "Save photo" }));
}

it("takes the details and a photo by hand, saves them and opens the hub", async () => {
  hideHudl();
  const calls = stub({ "POST /api/players": { status: 201, body: made }, "PUT /api/players/9/photo": ok({ ...made, photo_url: "/api/players/9/photo?v=1" }) });
  renderPage();
  const form = await screen.findByRole("region", { name: "Add your player" });
  // The Veo team is the starting club, and the clubs the library films are offered.
  await waitFor(() => expect(within(form).getByLabelText("Plays for")).toHaveValue("Riverside Juniors"));
  await waitFor(() => expect([...form.querySelectorAll("datalist option")].map((o) => o.getAttribute("value"))).toEqual(["Riverside Juniors", "Hill Town"]));
  const save = within(form).getByRole("button", { name: "Save my player" });
  expect(save).toBeDisabled(); // no name yet
  await userEvent.type(within(form).getByLabelText("Player's name"), "Sam Example");
  await userEvent.type(within(form).getByLabelText("Shirt number"), "7");
  await userEvent.type(within(form).getByLabelText("Position"), "Midfielder");
  await userEvent.click(within(form).getByRole("radio", { name: "Gold" }));
  await choosePhoto();
  expect(await within(form).findByRole("img", { name: "Photo of Sam Example" })).toHaveAttribute("src", "blob:preview");
  await userEvent.click(save);
  expect(await screen.findByText("hub 9")).toBeInTheDocument();
  expect(writesOf(calls)).toEqual(["POST /api/players", "PUT /api/players/9/photo"]);
  expect(calls.find((c) => c.method === "POST")!.body).toEqual({ display_name: "Sam Example", shirt_number: "7", position: "Midfielder", club_name: "Riverside Juniors", card_style: "gold" });
  const sent = (calls.find((c) => c.method === "PUT")!.body as FormData).get("file") as File;
  expect([sent.name, sent.type]).toEqual(["me.jpg", "image/jpeg"]);
});

it("needs no photo", async () => {
  hideHudl();
  const calls = stub({ "POST /api/players": { status: 201, body: made } });
  renderPage();
  const form = await screen.findByRole("region", { name: "Add your player" });
  await userEvent.type(within(form).getByLabelText("Player's name"), "Sam Example");
  await userEvent.click(within(form).getByRole("button", { name: "Save my player" }));
  expect(await screen.findByText("hub 9")).toBeInTheDocument();
  expect(writesOf(calls)).toEqual(["POST /api/players"]);
});

it("replaces the Hudl tag picker and the import hint, which lead nowhere without Hudl", async () => {
  hideHudl();
  stub();
  renderPage();
  await screen.findByRole("region", { name: "Add your player" });
  expect(screen.queryByRole("region", { name: "Choose from video tags" })).toBeNull();
  expect(screen.queryByText(/import a match with a tags file/)).toBeNull();
});

it("keeps My Player as it was where Hudl is shown", async () => {
  stub();
  renderPage();
  expect(await screen.findByRole("region", { name: "Choose from video tags" })).toBeInTheDocument();
  expect(screen.getByText(/import a match with a tags file/)).toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "Add your player" })).toBeNull();
});

it("shows why a save was refused and stays on the form", async () => {
  hideHudl();
  const calls = stub({ "POST /api/players": { status: 409, body: { detail: "another player is already called Sam Example" } } });
  renderPage();
  const form = await screen.findByRole("region", { name: "Add your player" });
  await userEvent.type(within(form).getByLabelText("Player's name"), "sam example");
  await choosePhoto();
  await userEvent.click(within(form).getByRole("button", { name: "Save my player" }));
  expect(await within(form).findByRole("alert")).toHaveTextContent("another player is already called Sam Example");
  expect(screen.queryByText(/^hub/)).toBeNull();
  expect(writesOf(calls)).toEqual(["POST /api/players"]); // no photo sent for a player that was not made
});

it("says when the details were saved but the photo was not, and does not make the player twice on a retry", async () => {
  hideHudl();
  const photo = { status: 413, body: { detail: "that photo is too large" } as unknown };
  const calls = stub({ "POST /api/players": { status: 201, body: made }, "PATCH /api/players/9": ok(made), "PUT /api/players/9/photo": photo });
  renderPage();
  const form = await screen.findByRole("region", { name: "Add your player" });
  await userEvent.type(within(form).getByLabelText("Player's name"), "Sam Example");
  await choosePhoto();
  await userEvent.click(within(form).getByRole("button", { name: "Save my player" }));
  const alert = await within(form).findByRole("alert");
  expect(alert).toHaveTextContent("The details are saved, but the photo was not: that photo is too large");
  expect(within(form).getByRole("link", { name: "Open Sam Example without a photo" })).toHaveAttribute("href", "/player/9");
  photo.status = 200; photo.body = { ...made, photo_url: "/api/players/9/photo?v=1" };
  await userEvent.click(within(form).getByRole("button", { name: "Save my player" }));
  expect(await screen.findByText("hub 9")).toBeInTheDocument();
  expect(writesOf(calls)).toEqual(["POST /api/players", "PUT /api/players/9/photo", "PATCH /api/players/9", "PUT /api/players/9/photo"]);
});

it("lists the players already there first, then offers to add another", async () => {
  hideHudl();
  stub({}, { "/api/players": [{ id: 9, display_name: "Sam Example", shirt_number: "7", position: null, photo_url: null, moments: 0, matches: 0 }] });
  renderPage();
  const form = await screen.findByRole("region", { name: "Add your player" });
  expect(within(form).getByRole("heading", { name: "Add another player" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Choose your player");
  const choose = screen.getByRole("button", { name: "Choose" });
  expect(choose.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
