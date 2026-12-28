// Spec 940: the lab's match ball for one completed run, at every sighting (not only the sampled
// moments), with each ball chain's reading. Read-only: it reads the job folder and writes one new file.
//
//   node scripts/lab-ball-path.mjs <job folder> <output.json> [--no-chains] [--no-labels] [--no-carry] [--no-whole] [--no-gaps]
//
// --no-carry: the ball only where it was seen (spec 1080's "Ball stays with its player" off).
// --no-whole: a whole-pitch Veo run read without its whole-pitch balls (spec 1250 off).
// --no-gaps: without the real sightings that fill the path's gaps (spec 1300 off).
// --hide, --restarts: spec 1300 trials (off in the Lab).
// --fixed: spec 1520 trial, things that never move are not the ball (off in the Lab).
//
// Output: { ball: [{time_s, x, y}] in picture pixels, chains: [reading...] }; on a whole-pitch run
// with spec 1250 on, also whole: [whole-pitch sightings taken into follow-cam gaps].
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createServer } from "vite";

const [jobArg, outArg, ...flags] = process.argv.slice(2);
if (!jobArg || !outArg) { console.error("usage: node scripts/lab-ball-path.mjs <job folder> <output.json> [--no-chains] [--no-labels] [--no-carry]"); process.exit(2); }
const job = resolve(jobArg), result = join(job, "result"), out = resolve(outArg);
if (existsSync(out)) { console.error(`${out} already exists; write a new file`); process.exit(1); }
const json = name => (existsSync(join(result, name)) ? JSON.parse(readFileSync(join(result, name), "utf8")) : undefined);
const server = await createServer({ server: { middlewareMode: true, ws: false }, appType: "custom", logLevel: "error" });
try {
  const { labTeams, labBall, labBallWho } = await server.ssrLoadModule("/src/components/videoLab/decisions.ts");
  const { isPitchTracks, isVeoGeometry, pitchPeople } = await server.ssrLoadModule("/src/components/videoLab/veoPitch.ts");
  const { readWhole, wholeCheck, wholeSightings, toPitch } = await server.ssrLoadModule("/src/components/videoLab/ballWhole.ts");
  const { asReview } = await server.ssrLoadModule("/src/components/videoLab/useLabData.ts");
  const review = existsSync(join(job, "review.json")) ? asReview(JSON.parse(readFileSync(join(job, "review.json"), "utf8"))) : null;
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
  // As the page: a whole-pitch run's ball keeps no camera-steadied placement (VideoLabPage ballCamera).
  const geometry = json("veo_geometry.json"), tracks = json("pitch_tracks.json");
  const wholePitch = isVeoGeometry(geometry) && isPitchTracks(tracks), ballCamera = wholePitch ? undefined : camera;
  const who = labBallWho(f.assignments.observations, timeline, offPitch, ballCamera, review, automaticBoundaries);
  // Spec 1250: a whole-pitch Veo run checks the chains against the whole pitch, as the page does.
  const whole = wholePitch && !flags.includes("--no-whole") ? readWhole(tracks) : null;
  // Spec 1300 trials: --hide (a hidden played ball), --restarts (Veo's restarts pin the ball).
  const tags = json("veo_tags.json")?.events ?? [];
  const chain = { ...(flags.includes("--hide") ? { hide: true } : {}),
    ...(flags.includes("--restarts") ? { restarts: tags.filter(e => ["kick_off", "corner", "goal_kick", "throw_in"].includes(e.type)).map(e => ({ time_s: e.time_s, kind: e.type })),
      ...(wholePitch ? { restartGround: toPitch(geometry), restartSize: geometry.pitch } : {}) } : {}) };
  if (flags.includes("--fixed") && wholePitch && f.ballChains) {
    const { dropFixed, veoDirection } = await server.ssrLoadModule("/src/components/videoLab/ballFixed.ts");
    const direction = veoDirection(geometry);
    if (direction) f.ballChains = dropFixed(f.ballChains, direction);
  }
  const { veoGaps } = await server.ssrLoadModule("/src/components/videoLab/ballFixed.ts");
  const gapsOf = wholePitch && !flags.includes("--no-gaps") ? { gaps: veoGaps(f.ballChains, geometry) } : {};
  const ball = labBall(f.dense, f.detections, f.assignments, ballCamera, f.ballChains, who, readings, { carry: !flags.includes("--no-carry"), chain, ...gapsOf, ...(whole ? { whole: wholeCheck(geometry, whole) } : {}) });
  const gaps = whole ? wholeSightings(ball, geometry, whole) : null;
  writeFileSync(out, JSON.stringify({ ball: ball.map(b => ({ time_s: b.time_s, x: b.x * w, y: b.y * h, r: b.r * w, ...(b.carried ? { carried: true } : {}), ...(b.held ? { held: true } : {}) })), chains: readings, ...(gaps ? { whole: gaps } : {}) }), { flag: "wx" });
  console.log(JSON.stringify({ ball: ball.length, chains: readings.length, chosen: readings.filter(r => r.chosen).length, ...(gaps ? { whole: gaps.length } : {}) }));
} finally {
  await server.close();
}
