import { describe, expect, it } from "vitest";
import { isPitchTracks, isVeoGeometry, pitchPeople, pitchPaths, linkAt, viewPointsAt, veoSource, teamFromKit, pathMovement, nearSide, type VeoGeometry } from "./veoPitch";

// Pitch metres -> frame fraction: a frame that sees the whole 68 x 46.7 m pitch flat, shifted 10 m along per frame.
const L = 68, W = 46.7;
function ground(shift: number) { return [1 / L, 0, -shift / L, 0, 1 / W, 0, 0, 0, 1]; }
const geometry: VeoGeometry = { version: 1, pitch: { length_m: L, width_m: W }, first_frame: 0, frames: 3, fps: 30, follow: { width: 1920, height: 1080, ground: [ground(0), ground(10), ground(20)] }, view: { width: 4096, height: 1128, pitch_lines: [[[0, 0], [10, 10]]] } };
const FIELDS = ["t", "x_m", "y_m", "view_x", "view_y", "score", "lens", "L", "a", "b", "follow_track"];
const tracks = { version: 1, sample_fps: 3, fields: FIELDS, tracks: [
  { id: 7, kind: "person", samples: [[0, 10, 20, 100, 200, 0.9, 0, 120, 150, 175, 4], [1, 12, 20, 110, 200, 0.9, 0, 120, 150, 175, null], [2, 14, 20, 120, 200, 0.9, 0, 120, 150, 175, null]] },
  { id: 9, kind: "person", samples: [[0, 40, 10, 400, 300, 0.9, 1, 50, 137, 97, null], [1, 41, 10, 410, 300, 0.9, 1, 50, 137, 97, null]] },
  { id: 3, kind: "ball", samples: [[0, 30, 20, 300, 200, 0.6, 0, null, null, null, null]] },
] };

describe("whole-pitch Veo runs in Video Lab (spec 880)", () => {
  it("place a follow-cam point on the pitch with that frame's own homography", () => {
    const source = veoSource(geometry);
    expect(source.exact).toBe(true);
    // frame 1 (t = 1/30 s) is shifted 10 m: the frame's centre is 44 m along, not 34
    const [x, y] = source.project(1 / 30, [0.5, 0.5])!;
    expect(x).toBeCloseTo(44, 6); expect(y).toBeCloseTo(23.35, 6);
    // negative control: frame 0's homography would put it 10 m short
    expect(source.project(0, [0.5, 0.5])![0]).toBeCloseTo(34, 6);
  });

  it("read people (not balls) as paths in metres, and their link to a follow-cam person at that moment", () => {
    expect(isPitchTracks(tracks)).toBe(true);
    expect(isVeoGeometry(geometry)).toBe(true);
    expect(isVeoGeometry({ ...geometry, follow: { width: 1920, height: 1080 } })).toBe(false);
    const people = pitchPeople(tracks);
    expect(people.map(p => p.id)).toEqual([7, 9]);
    expect(pitchPaths(people).get(7)?.map(p => p.x)).toEqual([10, 12, 14]);
    const seven = people[0];
    expect(linkAt(seven, 0.1)).toEqual({ follow: 4, now: true });
    // later the link is not there at that moment, but it is the last known one
    expect(linkAt(seven, 2)).toEqual({ follow: 4, now: false });
    expect(linkAt(people[1], 1)).toEqual({ follow: null, now: false });
  });

  it("give each person's spot in the whole-pitch view, between samples", () => {
    const at = viewPointsAt(pitchPeople(tracks), 0.5);
    expect(at.find(p => p.id === 7)).toEqual({ id: 7, x: 105, y: 200 });
    expect(viewPointsAt(pitchPeople(tracks), 9)).toEqual([]);
  });

  it("guess a team from kit colour only when it is clearly one taught kit", () => {
    const kits = [{ team: "own" as const, role: "player" as const, lab: [120, 150, 175], examples: 5 }, { team: "opponent" as const, role: "player" as const, lab: [50, 137, 97], examples: 5 }];
    expect(teamFromKit([118, 151, 172], kits)?.team).toBe("own");
    expect(teamFromKit([52, 138, 99], kits)?.team).toBe("opponent");
    expect(teamFromKit([85, 143, 136], kits)).toBeUndefined();
    expect(teamFromKit(null, kits)).toBeUndefined();
  });

  it("measure distance and top speed on the pitch, leaving out impossible steps", () => {
    const path = [{ time_s: 0, x: 0, y: 0 }, { time_s: 1, x: 5, y: 0 }, { time_s: 2, x: 10, y: 0 }, { time_s: 2.5, x: 40, y: 0 }, { time_s: 3.5, x: 43, y: 0 }];
    const m = pathMovement(path);
    expect(m.distance_m).toBeCloseTo(13, 6);
    expect(m.top_speed_ms).toBeCloseTo(5, 6);
  });
});

describe("nearSide (spec 2470)", () => {
  const g = (camera_m?: number[]) => ({ version: 1, pitch: { length_m: 68, width_m: 46.59 }, first_frame: 0, frames: 0, fps: 10, follow: { width: 1920, height: 1080, ground: [] }, view: { width: 4096, height: 1024, pitch_lines: [], camera_m } }) as VeoGeometry;
  it("is the touchline the camera stands by: Veo's camera is offset from the centre by camera_m[2] across the pitch", () => {
    // RCW v Leamington's real camera, 27 m back from the centre on the y = 0 side.
    expect(nearSide(g([-0.81, -4.31, -27.21]))).toBe("low");
    expect(nearSide(g([-0.81, -4.31, 27.21]))).toBe("high");
  });
  it("says nothing without Veo's camera", () => {
    expect(nearSide(g(undefined))).toBeUndefined();
    expect(nearSide(g([1, 2]))).toBeUndefined();
  });
});
