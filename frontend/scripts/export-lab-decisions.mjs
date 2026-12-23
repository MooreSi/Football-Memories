// Spec 760: export the Video Lab's own team and ball decisions for one completed run, for the
// worker's `lighting-benchmark score`. Read-only: it reads the job folder and writes one new file.
//
//   node scripts/export-lab-decisions.mjs <job folder> <output.json> [--no-labels] [--colour raw|balanced]
//        [--remember <job folder>]...
//
// The job folder is the worker's runtime/jobs/<id> (result/ plus review.json). Uses the same
// functions as the page (src/components/videoLab/decisions.ts), loaded through Vite. Kits
// remembered from other runs apply only when named with --remember (each run's latest saved
// label model, under this run's match title, as the page does); --no-labels ignores
// review.json track labels; --colour balanced asks for the worker's light-balanced shirt colour
// (spec 760 Part B; off in the page because it failed the adoption gate).
import { createHash } from "node:crypto";
import { createReadStream, existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createServer } from "vite";

const [jobArg, outArg, ...flags] = process.argv.slice(2);
const colourAt = flags.indexOf("--colour");
const colour = colourAt >= 0 ? flags[colourAt + 1] : undefined;
const rememberFrom = flags.flatMap((f, i) => (f === "--remember" && flags[i + 1] ? [resolve(flags[i + 1])] : []));
if (!jobArg || !outArg || (colourAt >= 0 && !["raw", "balanced"].includes(colour))) {
  console.error("usage: node scripts/export-lab-decisions.mjs <job folder> <output.json> [--no-labels] [--colour raw|balanced]");
  process.exit(2);
}
const job = resolve(jobArg), result = join(job, "result"), out = resolve(outArg);
if (existsSync(out)) {
  console.error(`${out} already exists; write a new file`);
  process.exit(1);
}
const json = name => (existsSync(join(result, name)) ? JSON.parse(readFileSync(join(result, name), "utf8")) : undefined);
const sha256 = path => new Promise((done, fail) => {
  const hash = createHash("sha256");
  createReadStream(path).on("data", d => hash.update(d)).on("end", () => done(hash.digest("hex"))).on("error", fail);
});

const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
try {
  const { labPredictions } = await server.ssrLoadModule("/src/components/videoLab/decisions.ts");
  const { rememberKits } = await server.ssrLoadModule("/src/components/videoLab/kits.ts");
  const { isPitchTracks, pitchPeople } = await server.ssrLoadModule("/src/components/videoLab/veoPitch.ts");
  const { asReview } = await server.ssrLoadModule("/src/components/videoLab/useLabData.ts");
  const review = existsSync(join(job, "review.json")) ? asReview(JSON.parse(readFileSync(join(job, "review.json"), "utf8"))) : null;
  if (review && flags.includes("--no-labels")) review.track_labels = [];
  const atlas = existsSync(join(result, "pitch_atlas.json")) && existsSync(join(result, "pitch_atlas.jpg"));
  const summary = json("summary.json");
  // A derived run (pitch rebuild, shirt numbers) has no title of its own: it takes its source run's, as on the page.
  const request = dir => (existsSync(join(dir, "request.json")) ? JSON.parse(readFileSync(join(dir, "request.json"), "utf8")) : undefined);
  let title, at = job;
  for (let hops = 0; hops < 5 && at && !title; hops++) { const r = request(at); title = r?.match_title; at = r?.parent_job_id ? join(job, "..", r.parent_job_id) : undefined; }
  const models = rememberFrom.map(dir => {
    const d = join(dir, "label-models");
    const last = existsSync(d) ? readdirSync(d).filter(f => f.endsWith(".json")).sort((a, b) => parseInt(a) - parseInt(b)).pop() : undefined;
    return last ? { title: title ?? "", examples: JSON.parse(readFileSync(join(d, last), "utf8")).examples } : null;
  }).filter(Boolean);
  const remembered = rememberKits(models, title ?? "");
  const files = {
    sourceSha: summary?.source_sha256,
    assignments: json("team_assignments.json"),
    review,
    appearance: json("track_appearance.json"),
    people: flags.includes("--no-people") ? undefined : json("identities.json"),
    pitch: isPitchTracks(json("pitch_tracks.json")) ? pitchPeople(json("pitch_tracks.json")) : undefined,
    pitchSize: json("pitch_tracks.json")?.pitch,
    dense: json("dense_tracks.json"),
    ballChains: flags.includes("--no-chains") ? undefined : json("ball_chains.json"),
    motion: json("camera_motion.json"),
    panorama: json(atlas ? "pitch_atlas.json" : "pitch_panorama.json"),
    colour,
    title,
    remembered,
    detections: existsSync(join(result, "detections.jsonl")) ? readFileSync(join(result, "detections.jsonl"), "utf8") : undefined,
  };
  const predictions = labPredictions(files);
  // The benchmark binds to the exact sample.mp4 the audit was made from.
  predictions.source_sha256 = await sha256(join(result, "sample.mp4"));
  predictions.exported = { job: job.split("/").pop(), track_labels: review?.track_labels?.length ?? 0, remembered_kits: remembered.length };
  writeFileSync(out, JSON.stringify(predictions), { flag: "wx" });
  console.log(JSON.stringify({ observations: predictions.observations.length, ball: predictions.ball.length, kits: predictions.kits, labels: predictions.exported.track_labels, colour: predictions.colour }));
} finally {
  await server.close();
}
