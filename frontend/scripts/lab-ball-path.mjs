// Spec 940: the lab's match ball for one completed run, at every sighting (not only the sampled
// moments), with each ball chain's reading. Read-only: it reads the job folder and writes one new file.
//
//   node scripts/lab-ball-path.mjs <job folder> <output.json> [--no-chains] [--no-labels] [--no-carry]
//
// --no-carry: the ball only where it was seen (spec 1080's "Ball stays with its player" off).
//
// Output: { ball: [{time_s, x, y}] in picture pixels, chains: [reading...] }.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createServer } from "vite";

const [jobArg, outArg, ...flags] = process.argv.slice(2);
if (!jobArg || !outArg) { console.error("usage: node scripts/lab-ball-path.mjs <job folder> <output.json> [--no-chains] [--no-labels] [--no-carry]"); process.exit(2); }
const job = resolve(jobArg), result = join(job, "result"), out = resolve(outArg);
if (existsSync(out)) { console.error(`${out} already exists; write a new file`); process.exit(1); }
const json = name => (existsSync(join(result, name)) ? JSON.parse(readFileSync(join(result, name), "utf8")) : undefined);
const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
try {
  const { labTeams, labBall, labBallWho } = await server.ssrLoadModule("/src/components/videoLab/decisions.ts");
  const { isPitchTracks, pitchPeople } = await server.ssrLoadModule("/src/components/videoLab/veoPitch.ts");
  const review = existsSync(join(job, "review.json")) ? JSON.parse(readFileSync(join(job, "review.json"), "utf8")) : null;
  if (review && flags.includes("--no-labels")) review.track_labels = [];
  const request = existsSync(join(job, "request.json")) ? JSON.parse(readFileSync(join(job, "request.json"), "utf8")) : undefined;
  const atlas = existsSync(join(result, "pitch_atlas.json")) && existsSync(join(result, "pitch_atlas.jpg"));
  const f = {
    sourceSha: json("summary.json")?.source_sha256, assignments: json("team_assignments.json"), review, appearance: json("track_appearance.json"),
    people: json("identities.json"), pitch: isPitchTracks(json("pitch_tracks.json")) ? pitchPeople(json("pitch_tracks.json")) : undefined, pitchSize: json("pitch_tracks.json")?.pitch,
    dense: json("dense_tracks.json"), motion: json("camera_motion.json"), panorama: json(atlas ? "pitch_atlas.json" : "pitch_panorama.json"), title: request?.match_title, remembered: [],
    detections: existsSync(join(result, "detections.jsonl")) ? readFileSync(join(result, "detections.jsonl"), "utf8") : undefined,
    ballChains: flags.includes("--no-chains") ? undefined : json("ball_chains.json"),
  };
  const { camera, timeline, offPitch, automaticBoundaries } = labTeams(f);
  const w = f.assignments.image_width, h = f.assignments.image_height;
  const readings = [];
  const who = labBallWho(f.assignments.observations, timeline, offPitch, camera, review, automaticBoundaries);
  const ball = labBall(f.dense, f.detections, f.assignments, camera, f.ballChains, who, readings, { carry: !flags.includes("--no-carry") });
  writeFileSync(out, JSON.stringify({ ball: ball.map(b => ({ time_s: b.time_s, x: b.x * w, y: b.y * h, r: b.r * w, ...(b.carried ? { carried: true } : {}), ...(b.held ? { held: true } : {}) })), chains: readings }), { flag: "wx" });
  console.log(JSON.stringify({ ball: ball.length, chains: readings.length, chosen: readings.filter(r => r.chosen).length }));
} finally {
  await server.close();
}
