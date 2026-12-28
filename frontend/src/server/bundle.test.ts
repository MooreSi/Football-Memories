// @vitest-environment node
import { build } from "vite";
import { afterEach, expect, it, vi } from "vitest";
import config from "../../vite.numbers.config";
import committed from "../../../backend/app/player_numbers/numbers.mjs?raw";

// Spec 1890: the server counts with a built copy of this code. An old copy would show My Player other numbers than the match page.
afterEach(() => vi.unstubAllEnvs());
it("the server's copy of the counting code is built from this source", async () => {
  vi.stubEnv("NODE_ENV", "production"); // as `vite build` runs; packages pick other files under a test
  const made = await build({ ...config, configFile: false, build: { ...config.build, write: false } });
  const [chunk] = (Array.isArray(made) ? made[0] : made as { output: { code?: string }[] }).output as { code?: string }[];
  expect(chunk.code?.length).toBeGreaterThan(10_000);
  expect(chunk.code === committed, "Run `npm run build:numbers` in frontend/ and commit backend/app/player_numbers/numbers.mjs. On the MacBook, also sync ../backend/app/player_numbers.").toBe(true);
}, 60_000);
