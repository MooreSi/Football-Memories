import { defineConfig } from "vite";

// Spec 1890: the counting code of a match's players as one file for the server. `src/server/bundle.test.ts` fails when
// the committed file is older than the source.
export default defineConfig({
  mode: "production",
  define: { "process.env.NODE_ENV": JSON.stringify("production"), "import.meta.env": "{}" },
  logLevel: "error",
  ssr: { noExternal: true },
  build: {
    ssr: "server/run.js",
    outDir: "../backend/app/player_numbers",
    emptyOutDir: false,
    minify: true,
    copyPublicDir: false,
    target: "node22",
    rollupOptions: { output: { entryFileNames: "numbers.mjs", codeSplitting: false } },
  },
});
