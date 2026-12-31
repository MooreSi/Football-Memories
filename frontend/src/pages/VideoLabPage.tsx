import { formatClock } from "../lib/format";
import { usePublishedRecords } from "../api/analysedMatches";
import { runTagsSided } from "../lib/veoSides";
import {CalibrationBenchmarkPanel,isCalibrationBenchmark} from "../components/videoLab/CalibrationBenchmark";
import {PanoramaPanel} from "../components/videoLab/PanoramaPanel";
import { DeleteRun } from "../components/videoLab/DeleteRun";
import {isPanorama,panoramaBoundaryAt} from "../components/videoLab/panorama";
import { type ReactNode, type RefObject, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Download, Film, FlaskConical, Pause, Play } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { TrainingTab } from "../components/videoLab/training/TrainingTab";
import { AdvancedTab } from "../components/videoLab/advanced/AdvancedTab";
import { useDetection } from "../components/videoLab/advanced/detection";
import { Button } from "../components/ui/Button";
import { BoundaryPanel } from "../components/videoLab/BoundaryEditor";
import { boundaryAt } from "../components/videoLab/boundary";
import { withoutDoubles } from "../components/videoLab/oneRing";
import { boxesAt, callSceneAt, indexObservations, LabVideo, overlayAt } from "../components/videoLab/LabVideo";
import { AnalysedExport } from "../components/videoLab/AnalysedExport";
import { MomentRail } from "../components/videoLab/MomentRail";
import type { Live } from "../components/videoLab/LiveAnalytics";
import { Inspector, decide } from "../components/videoLab/Inspector";
import { PrepareGrouping, TeamSummary } from "../components/videoLab/TeamSetup";
import { AnalysisRequests } from "../components/videoLab/AnalysisRequests";
import { VeoAnalysisPicker } from "../components/videoLab/VeoAnalysisPicker";
import { AnalysisProgress } from "../components/videoLab/AnalysisProgress";
import { PreAnalysisCheck } from "../components/videoLab/PreAnalysisCheck";
import { LivePlacement, RanPlacement } from "../components/videoLab/RunPlacement";
import { matchTitle, relatedRuns } from "../components/videoLab/relatedRuns";
import { playShare } from "../components/videoLab/playShare";
import { MacStatusLight } from "../components/videoLab/MacStatusLight";
import { LowSpaceWarning } from "../components/settings/MacStorage";
import { VIDEO_LAB_ADMIN } from "../api/videoLabEndpoint";
import { RefineMoments } from "../components/videoLab/RefineMoments";
import { isDense } from "../components/videoLab/playArea";
import { isCameraMotion, outlineAt, type Corners } from "../components/videoLab/pitch";
import { EXTRA_POINTS, fitLandmarks, fixesPitch, inverse, project, PITCH_CORNERS, type Landmark } from "../components/videoLab/landmarks";
import { PitchPanel } from "../components/videoLab/PitchPanel";
import { MissedBallPanel } from "../components/videoLab/MissedBallPanel";
import { PitchLinesPanel, usePitchLines } from "../components/videoLab/PitchLinesPanel";
import { isLineMark } from "../components/videoLab/pitchLines";
import { BoxEditPanel } from "../components/videoLab/BoxEditPanel";
import { useBoxEdit, type BoxEdit } from "../components/videoLab/useBoxEdit";
import { defaultQuads, quadsAt, restated, SIDES } from "../components/videoLab/boxShapes";
import { marksBox } from "../components/videoLab/penaltyBox";
import { formatFromTitle } from "../components/videoLab/goalPitch";
import { DEFAULT_CORNERS, landmarksToSave, markingStart } from "../components/videoLab/markingStart";
import { PitchMap } from "../components/videoLab/PitchMap";
import { ReadShirtNumbers } from "../components/videoLab/ReadShirtNumbers";
import { MatchIdentitiesPanel } from "../components/videoLab/MatchIdentitiesPanel";
import { SquadNumbersPanel } from "../components/videoLab/SquadNumbersPanel";
import { savedShow, shownAs, useSquadNumbers, type MatchNumbers, type PartStart, type SquadPanel, type Watch } from "../components/videoLab/useSquadNumbers";
import type { AnalyticsTag } from "../components/videoLab/analyticsTags";
import { type Kept, useKept } from "../components/playerTags/kept";
import { TagPlayback } from "../components/playerTags/TagPlayback";
import { keepersOnFilm, numbersInPicture, ringsWith, sideOf } from "../components/videoLab/filmPeople";
import { steadyRings } from "../components/videoLab/ringSteady";
import type { Film as FilmReads } from "../components/videoLab/followNumbers";
import { mapNumbers } from "../components/videoLab/mapNumbers";
import type { TagSeen } from "../components/videoLab/squadNumbers";
import { withKeeper } from "../components/videoLab/keeperTag";
import { RefreshColours } from "../components/videoLab/RefreshColours";
import { isShirtCandidates, shirtNumbers } from "../components/videoLab/shirtNumbers";
import { mergeDense } from "../components/videoLab/playArea";
import { buildMoments, filterMoments, type Filter } from "../components/videoLab/moments";
import { publishedSeed, rememberKits, windowKits, type KitPrototype } from "../components/videoLab/kits";
import { withShooters } from "../components/videoLab/shooters";
import { labPeople, ASSUMED_PITCH, automaticPitchSize, usableMarks, automaticBoundariesFor, labAnalytics, labPlay, labBall, labBallWho, labCamera, labKits, labOffPitch, labGoalOutline, labPanorama, labRows, markedGoals, labTimeline } from "../components/videoLab/decisions";
import { BASE, useJobFile, useJobText, useLabBase, useReview, useSavedModels } from "../components/videoLab/useLabData";
import { isBallFill } from "../components/videoLab/ballFill";
import { MatchProfilePanel } from "../components/videoLab/MatchProfile";
import { useBallGuess } from "../components/videoLab/advanced/ballGuess";
import { isMatchMoments, momentsAsAnalytics, strikersOf, withReaderPlay, withoutReaderAttempts } from "../components/videoLab/matchMoments";
import { isPeopleDoc } from "../components/videoLab/identityLayer";
import { isBallChains } from "../components/videoLab/ballChains";
import { DROP_FIXED, playedChains, veoGaps } from "../components/videoLab/ballFixed";
import { readWhole, viewBall, wholeCheck, wholeSightings, withWhole } from "../components/videoLab/ballWhole";
import { steady } from "../components/videoLab/steady";
import { cameraEye } from "../components/videoLab/refereeLooks";
import { ringCarry } from "../components/videoLab/ringCarry";
import { isPitchTracks, isVeoGeometry, labAt, linkAt, nearSide, pitchPaths, pitchPeople, teamFromKit, veoSource } from "../components/videoLab/veoPitch";
import { officialsView, type PitchSeen } from "../components/videoLab/officials";
import { WholePitchVideo } from "../components/videoLab/WholePitchVideo";
import { boxesInView, markedPitch, pitchLinesInView, placePeople, veoAtlas, veoBird, veoCamera, veoGoalStart } from "../components/videoLab/veoAtlas";
import { VeoPitchReview } from "../components/videoLab/VeoPitchReview";
import { pitchSource } from "../components/videoLab/livePitch";
import { groundOutline } from "../components/videoLab/levelGround";
import type { VeoPitchView } from "../components/videoLab/PitchMap";
import type { VeoCheck } from "../components/videoLab/preAnalysis";
import { isAppearance, isAssignments, type Suggestion, type VeoTags } from "../components/videoLab/labTypes";
import { useHudlRun, type LabSample } from "../components/videoLab/useHudlRun";
import { useRunKickOff } from "../components/videoLab/runKickOff";
import { afterGoals, clubRestarts } from "../components/videoLab/goalRestart";
import { confirmedGoals, settledGoals } from "../components/videoLab/goalSettled";
import { oneGoalEach } from "../components/videoLab/oneGoal";
import { afterThrowIns, clubThrowIns } from "../components/videoLab/throwRestart";
import { afterSetPieces, clubSetPieces } from "../components/videoLab/setPieceRestart";
import { fromKickOff } from "../lib/broadcast";
import { libraryVersion, matchKits, useLibraryVersionSave, type LibraryVersion, type SaveState as LibrarySaveState } from "../components/analysed/libraryVersion";
import { partSide } from "../components/analysed/matchSides";
import { PublishMatch } from "../components/videoLab/PublishMatch";
import { PartsRefresh, type PartPublished } from "../components/analysed/PartsRefresh";
import { settingsOf, viewKey, type MatchSettings } from "../components/analysed/matchSettings";

type Sample = LabSample;
type Summary = { source_offset_s?: number; veo_calibration?: VeoCheck; camera_tracking?: { panorama?: { status?: string; reason?: string }; atlas?: { status?: string; reason?: string } }; source_sha256?: string; sampled_frames: number; person_detections: number; ball_detections: number; unique_tracklets: number; ball_observation_coverage: number; football_events_confirmed: number; elapsed_s?: number; quality?: string };
type Job = { id: string; match_title?: string; sample_id?: string; created_at?: string; state: string; progress: number; summary?: Summary; artifacts?: string[]; error?: string; mode?: string; parent_job_id?: string; execution?: string; reid_backend?: string; camera_compute?: string };
const LEAD = 3, AFTER = 4;
/** Revision 2: what the Lab says about the library's final version of a published match's window. */
const LIBRARY_STATE: Record<string, string> = {
  idle: "Library version: waiting for this part to load…", saving: "Library version: updating with your changes…",
  saved: "Library version: updated with what you see here.", current: "Library version: up to date with what you see here.",
  error: "Library version: could not be saved. Your labels are kept; reload to try again.",
};
async function get<T,>(path: string): Promise<T> {
  const response = await fetch(BASE + path, { credentials: "same-origin", cache: "no-store" });
  if (response.status === 409) {
    // Spec 780: an archived run on an away MacBook share says so instead of "unavailable".
    const detail = await response.json().then((b: { detail?: unknown }) => b?.detail, () => undefined);
    if (typeof detail === "string" && detail) throw new Error(detail);
  }
  // Owner, 10 Dec 2026: a refusal is about access (signed out, no grant), not a missing worker.
  if (response.status === 401 || response.status === 403) throw new Error("Video Lab refused this request. Sign in again, then reload the page.");
  if (!response.ok) throw new Error("Local video analysis is unavailable. Please retry when the worker is connected.");
  return response.json() as Promise<T>;
}
const isVeo = (v: unknown): v is VeoTags => !!v && Array.isArray((v as VeoTags).events) && Array.isArray((v as VeoTags).highlights);
const isList = (v: unknown): v is Suggestion[] => Array.isArray(v);
/** When a run was made, in local time ("28 Nov 2026, 08:04"); owner request 28 November 2026. */
const madeAt = (iso?: string) => {
  const at = iso ? new Date(iso) : null;
  return at && !Number.isNaN(at.getTime()) ? at.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
};
/** Owner, 29 Nov 2026: whether a finished Veo run saw the whole pitch (spec 880) or only the follow-cam.
 *  Nothing for Hudl (no whole pitch offered), unfinished runs or a run's follow-on steps. */
const runView = (j: Job) => j.state !== "complete" || j.mode || !j.sample_id?.startsWith("veo-") ? null
  : j.artifacts?.includes("veo_geometry.json") && j.artifacts.includes("pitch_tracks.json") ? "whole pitch" : "follow-cam only";
const runLabel = (j: Job) => `${j.id.slice(0, 8)} · ${j.state}${j.mode === "team-enrichment" && j.parent_job_id ? ` · jersey tagging of ${j.parent_job_id.slice(0, 8)}` : j.mode === "review-preparation" && j.parent_job_id ? ` · player grouping of ${j.parent_job_id.slice(0, 8)}` : j.mode === "moment-refinement" && j.parent_job_id ? ` · refined moments of ${j.parent_job_id.slice(0, 8)}` : j.mode === "camera-tracking" && j.parent_job_id ? ` · pitch tracking of ${j.parent_job_id.slice(0, 8)}` : j.mode === "shirt-numbers" && j.parent_job_id ? ` · shirt numbers of ${j.parent_job_id.slice(0, 8)}` : j.mode === "match-identities" ? " · players across the match" : ""}`;

/** App spec 1280: the workspace as a read-only viewer of a published match. The page gives the
 *  moments rail (the whole match), asks for a moment (`seek`, run time; `n` repeats a request), hears
 *  the run time and the end of the video, and gives the kick-off in run time (the match is not in
 *  the viewer's own Veo library). Nothing that edits or queues a run is shown. */
export type Viewer = { rail: ReactNode; seek: { t: number; n: number } | null; onTime?: (t: number) => void; onEnded?: () => void; kickOff: number | null;
  /** Revision 2 (owner, 14 Dec 2026): the library's final version of a whole match. Only the follow-cam
   *  with the Lab's graphics on the players (no pills, no view switch, nothing else): it plays the whole
   *  match video `src`, in which this run's run time 0 is at `shift`; the page draws its own score bug.
   *  `graphics` off (owner, 22 Dec 2026) draws nothing on the picture: no players, ball or call graphic. */
  bare?: { src: string; shift: number; graphics: boolean;
    /** Spec 1600: who a whole-pitch track of this run is, for the numbers on our players. */
    tagAt?: (job: string, track: number, t: number) => TagSeen | null; oursAt?: (job: string, track: number, t: number) => boolean;
    /** Spec 1750: our shirts read on the people of this run's match video. */
    filmAt?: (job: string) => FilmReads | undefined;
    /** Our players by the app's own number: says whether any shirt was read, for shirt numbers on the picture. */ tags?: Map<string, number> };
  /** Owner request 14 December 2026: only this run's 2D pitch, under another page's player (Veo's own
   *  match video), at run time `at`; `videoRef` is that player, in which this run's run time 0 is at
   *  `shift`, so the markers move with its frames. */
  pitch?: { at: number; videoRef: RefObject<HTMLVideoElement | null>; shift: number;
    /** Spec 1750: the match's numbered players, for their numbers on the map. */
    players?: { tagAt: (job: string, track: number, t: number) => TagSeen | null; oursAt: (job: string, track: number, t: number) => boolean; filmAt?: (job: string) => FilmReads | undefined; tags?: Map<string, number> } } };
/** App spec 1280 (revision 2): this run is a window of a published whole match. Its kits are the
 *  window's own two kits with ours as the record says (checked against Veo's sides), not kits
 *  remembered from other matches, then the kits the match's other windows taught (`taught`: the
 *  referee and keepers you labelled there, 14 Dec 2026); and the Lab keeps the window's library
 *  version up to date, with the kits its own labels taught. */
export type Published = { ownKitIndex: 0 | 1 | null; taught?: KitPrototype[] };
export type LabJob = Job;
/** App spec 1720 (Player Tags): the workspace cut down to the video, the numbered players and the 2D pitch, for somebody
 *  putting a library match's players right (given with `viewer`, so nothing else is edited or queued). The numbers are
 *  the match's own (`squad`, null while they load or when it has none), `side` is the page's column beside the video,
 *  and `named` the name the person gave a player. */
export type Tagger = { squad: MatchNumbers | null; side: (panel: SquadPanel | null) => ReactNode; named?: (player: string) => string | undefined;
  /** Spec 1850: the match plays as one game over its runs. `kept` is what carries from one to the next, `analytics` the
   *  whole match's, `bar` the match's own playback bar at this run's time, `step` moves by seconds and `moment` to the
   *  match's next or last analytic, both from this run's time and into another run where that is where it is. */
  kept: Kept; analytics: AnalyticsTag[]; /** Where this run starts in the match. */ from: number; bar: (at: number, playing: boolean, onPlay: () => void) => ReactNode;
  step: (at: number, by: number, play: boolean) => void; moment: (at: number, dir: 1 | -1) => void };

/** sample: the run's row in the sample catalogue (undefined while it loads, null when it has none). */
/** background (spec 1290): load the run hidden, only to bring a published part's library version up
 *  to date; nothing is drawn and no keys are taken. onLibraryState hears the library version's state. */
export function Workspace({ job, others, sample, onQueued, viewer, published, background = false, onLibraryState, onSettings, start, onStarted, onOpenPart, tagger }: { job: Job; others: Job[]; sample: Sample | null | undefined; onQueued: (id: string) => void; viewer?: Viewer; published?: Published; tagger?: Tagger;
  background?: boolean; onLibraryState?: (state: LibrarySaveState) => void;
  /** Spec 1290: a published part's match-wide settings (pitch size, names, whole-pitch outline) as they stand. */
  onSettings?: (part: string, settings: MatchSettings) => void;
  /** Spec 1470: where to open (another part asked for a moment or a question here), and how to open another part. */
  start?: PartStart | null; onStarted?: () => void; onOpenPart?: (job: string, start: PartStart) => void }) {
  const viewOnly = !!viewer;
  const bare = viewer?.bare;
  const base = useLabBase();
  const video = useRef<HTMLVideoElement>(null);
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [filter, setFilter] = useState<Filter>({ source: null, team: null, type: null });
  const [cursor, setCursor] = useState<number | null>(null);
  const [auto, setAuto] = useState(true);
  const kept = tagger?.kept;
  const [graphics, setGraphics] = useKept(kept, "graphics", true); // spec 980: draw the call on the video
  const [track, setTrack] = useState<number | null>(null);
  const [boxes, setBoxes] = useKept(kept, "boxes", true);
  const [everyone, setEveryone] = useKept(kept, "everyone", false);
  const [boundaryEditing,setBoundaryEditing]=useState<Corners|null>(null);
  const [boundarySelected,setBoundarySelected]=useState(0);
  const [marking, setMarking] = useState<Corners | null>(null);
  const [cornerIndices, setCornerIndices] = useState([0,1,2,3]);
  const [markLandmarks, setMarkLandmarks] = useState<Landmark[]>([]);
  // Where the handles started, so an off-screen halfway end you never moved is not saved as a reference.
  const [markStart, setMarkStart] = useState<Landmark[]>([]);
  const [showOutline, setShowOutline] = useState(true);
  const artifacts = job.artifacts ?? [];
  const has = (name: string) => artifacts.includes(name);
  const veoFile = useJobFile(job.id, "veo_tags.json", has("veo_tags.json"), isVeo), records = usePublishedRecords().data;
  // Spec 1420: where Veo had the two teams reversed for the match, its events here are put right first.
  const veoTags = useMemo(() => runTagsSided(veoFile.data, records, job.id), [veoFile.data, records, job.id]);
  const suggestions = useJobFile(job.id, "event_suggestions.json", has("event_suggestions.json"), isList);
  const assignments = useJobFile(job.id, "team_assignments.json", has("team_assignments.json"), isAssignments);
  const appearance = useJobFile(job.id, "track_appearance.json", has("track_appearance.json"), isAppearance);
  const dense = useJobFile(job.id, "dense_tracks.json", has("dense_tracks.json"), isDense);
  const shirtReads = useJobFile(job.id, "jersey_candidates.json", has("jersey_candidates.json"), isShirtCandidates);
  const motion = useJobFile(job.id, "camera_motion.json", has("camera_motion.json"), isCameraMotion);
  // App spec 900: a whole-pitch run's match moments model (unconfirmed suggestions trained on Veo's events).
  const matchMoments = useJobFile(job.id, "match_moments.json", has("match_moments.json"), isMatchMoments);
  // App spec 880: a whole-pitch Veo run (Veo's calibration, everyone on the pitch, the whole-pitch view).
  const geometry = useJobFile(job.id, "veo_geometry.json", has("veo_geometry.json"), isVeoGeometry);
  const pitchTracks = useJobFile(job.id, "pitch_tracks.json", has("pitch_tracks.json"), isPitchTracks);
  // Spec 930: the worker's people (tracklets cut and joined into one person each), for this footage only.
  const peopleFile = useJobFile(job.id, "identities.json", has("identities.json"), isPeopleDoc);
  const people = useMemo(() => pitchTracks.data ? pitchPeople(pitchTracks.data) : [], [pitchTracks.data]);
  // Spec 1610: for the numbers and the whole-pitch markers only; teams and stats read `people` as tracked.
  const steadyPeople = useMemo(() => steady(people, assignments.data?.observations), [people, assignments.data]);
  const { tagAt: libraryTag, oursAt: libraryOurs, filmAt: libraryFilm, tags: libraryTags } = bare ?? viewer?.pitch?.players ?? {};
  const numbersInFilm = useMemo(() => libraryTag && libraryOurs ? numbersInPicture(steadyPeople, (track, t) => libraryTag(job.id, track, t), (track, t) => libraryOurs(job.id, track, t), libraryFilm?.(job.id)) : null, [steadyPeople, libraryTag, libraryOurs, libraryFilm, job.id]);
  const looks = useMemo(() => labPeople(peopleFile.data, job.summary?.source_sha256), [peopleFile.data, job.summary?.source_sha256]);
  const persons = useMemo(() => labPeople(peopleFile.data, job.summary?.source_sha256, people), [peopleFile.data, job.summary?.source_sha256, people]);
  const wholePitch = has("veo_geometry.json") && has("pitch_tracks.json");
  const [videoView, setVideoView] = useKept<"follow" | "whole">(kept, "view", "follow");
  const resumeAt = useRef<{ t: number; play: boolean } | null>(null);
  const holdAt = useRef<number | null>(null); // played up to this moment, then stopped there
  const [moves, setMoves] = useState(0);
  const calibrationBenchmark=useJobFile(job.id,"pitch_calibration_benchmark.json",has("pitch_calibration_benchmark.json"),isCalibrationBenchmark);
  const atlas=has("pitch_atlas.json")&&has("pitch_atlas.jpg");
  const panorama=useJobFile(job.id,atlas?"pitch_atlas.json":"pitch_panorama.json",atlas||(has("pitch_panorama.json")&&has("pitch_panorama.jpg")),isPanorama);
  const { review, update, state, error } = useReview(job.id);
  // Views the registration left unsolved (often the opening seconds) borrow the nearest solved pose, carried with the camera motion.
  const title = matchTitle(job, others);
  // The automatic outline: painted lines, or the two goals when those hold the play better (decisions.ts).
  // Spec 1060: goal contacts you ticked as checked in the whole-pitch review are the goals it is built from.
  const pitchData = useMemo(() => labPanorama(panorama.data, assignments.data?.observations, title, review?.pitch_size, markedGoals(panorama.data, review?.pitch_panorama)), [panorama.data, assignments.data, title, review?.pitch_size, review?.pitch_panorama]);
  const outlineFromGoals = useCallback((posts: Corners) => labGoalOutline(panorama.data, assignments.data?.observations, title, review?.pitch_size, posts), [panorama.data, assignments.data, title, review?.pitch_size]);
  // App spec 910: a whole-pitch Veo run's atlas is Veo's whole-pitch view, posed by Veo's camera path, so
  // every calibration tool works on it with nothing rebuilt from the follow-cam.
  const sourceSha = job.summary?.source_sha256, panoramaSha = job.summary?.veo_calibration?.panorama_sha256;
  const veoData = useMemo(() => wholePitch && geometry.data && sourceSha && panoramaSha ? veoAtlas(geometry.data, sourceSha, panoramaSha) ?? undefined : undefined, [wholePitch, geometry.data, sourceSha, panoramaSha]);
  const veoGround = useMemo(() => geometry.data && veoData ? veoBird(geometry.data) : null, [geometry.data, veoData]);
  const veoGoals = useMemo(() => geometry.data && veoData ? veoGoalStart(geometry.data, veoData) : null, [geometry.data, veoData]);
  const camera = useMemo(() => veoData && geometry.data && sourceSha ? veoCamera(geometry.data, veoData, review, sourceSha) : labCamera(motion.data, pitchData, review, sourceSha), [veoData, geometry.data, motion.data,pitchData,review?.pitch_panorama,review?.pitch_keyframes,sourceSha]);
  // The camera rebuild tools stay away from whole-pitch runs; Veo's own calibration tools replace them.
  const tools = !wholePitch || !!veoData;
  // Every saved mark (the panel lists them all) and the ones that place the pitch (decisions.usableMarks).
  const savedMarks = useMemo(() => review?.pitch_keyframes ?? [], [review?.pitch_keyframes]);
  const marks = useMemo(() => usableMarks(camera, review), [camera, review?.pitch_keyframes]);
  // The pitch size in use (the live map's assumption until you set one): it sizes the penalty boxes.
  // Spec 1480: a Veo run's is Veo's own; elsewhere the outline's own size, then the age group's, before the assumption.
  const ringMove = useMemo(() => ringCarry(geometry.data ?? undefined, camera), [geometry.data, camera]);
  const pitchSize = useMemo(() => review?.pitch_size ?? automaticPitchSize(motion.data, camera) ?? (veoData ? geometry.data?.pitch : undefined) ?? pitchData?.pitch_outline?.size ?? formatFromTitle(title)?.size ?? ASSUMED_PITCH,
    [review?.pitch_size, motion.data, camera, veoData, geometry.data, pitchData, title]);
  // The penalty boxes you shaped, on the pitch as it is placed now.
  const boxShapes = useMemo(() => restated(camera, marks, review?.box_shapes ?? []), [camera, marks, review?.box_shapes]);
  // Shirt numbers: your corrections, else the worker's reading of each tracked stretch.
  const numbers = useMemo(() => shirtNumbers(shirtReads.data, review?.shirt_numbers), [shirtReads.data, review?.shirt_numbers]);
  const boundaries=useMemo(()=>review?.pitch_boundaries ?? [],[review?.pitch_boundaries]);
  const automaticBoundaries=useMemo(()=>automaticBoundariesFor(motion.data,job.summary?.source_sha256),[motion.data,job.summary?.source_sha256]);
  const currentBoundary=camera ? boundaryAt(camera,boundaries,automaticBoundaries,at):null;
  // A whole-clip refinement (it carries balls) adds the ball only (see labRows).
  const peopleDense = dense.data?.balls ? undefined : dense.data;
  const allRows = useMemo(() => mergeDense(assignments.data?.observations ?? [], peopleDense), [assignments.data, peopleDense]);
  // Spec 760: the team and ball decisions live in decisions.ts, so a benchmark exporter scores exactly what this page shows.
  const teamInputs = useMemo(() => ({ assignments: assignments.data, dense: dense.data, appearance: appearance.data, review, camera, automaticBoundaries, remembered: [], people: persons, pitch: people, pitchSize: pitchTracks.data?.pitch ?? geometry.data?.pitch, looks, eye: cameraEye(geometry.data) }), [assignments.data, dense.data, appearance.data, review, camera, automaticBoundaries, persons, looks, people, pitchTracks.data, geometry.data]);
  const offPitch = useMemo(() => labOffPitch(teamInputs), [camera, marks, boundaries, automaticBoundaries, assignments.data]);
  // Spec 660: shirt colours learned from your labels decide teams moment by moment; the appearance
  // model settles only what colour cannot (dark kits). Kits you taught in related runs are reused.
  // Runs of the same match first (a full match is many windows), and derived runs take their source run's title.
  const saved = useSavedModels(relatedRuns(title, others.filter(o => o.id !== job.id && o.state === "complete")));
  const remembered = useMemo(() => rememberKits(saved.data ?? [], title ?? ""), [saved.data, title]);
  // With whole-clip refinement the denser rows (about ten a second, with shirt colours) replace the sampled ones.
  const rows = useMemo(() => labRows(assignments.data, dense.data), [assignments.data, dense.data]);
  // Spec 1290: a published part's side follows the team kits you taught, here first (learnKits keeps
  // a label's kit whatever the seed), then in the match's other parts; the record's is the last resort.
  const labelled = useMemo(() => published ? labKits(rows, review, [], undefined, persons) : [], [published ? 1 : 0, rows, review?.track_labels, review?.label_moments, persons]);
  const ownKitIndex = published ? partSide(matchMoments.data?.kits_ab, labelled, published.taught ?? [], published.ownKitIndex) : undefined;
  const fromWindow = useMemo(() => published ? windowKits(rows ?? [], matchMoments.data?.kits_ab, ownKitIndex) : [], [published ? 1 : 0, rows, matchMoments.data, ownKitIndex]);
  const taughtElsewhere = published?.taught;
  const kitSeed = useMemo(() => published ? publishedSeed(fromWindow, taughtElsewhere ?? [], remembered) : remembered, [published ? 1 : 0, fromWindow, taughtElsewhere, remembered]);
  const kits = useMemo(() => labKits(rows, review, kitSeed, undefined, persons), [rows, review?.track_labels, kitSeed, persons]);
  const timeline = useMemo(() => labTimeline(teamInputs, rows, kits, offPitch), [appearance.data, rows, kits, review?.track_labels, review?.group_labels, offPitch, camera, marks, boundaries, automaticBoundaries, persons, looks, people, pitchTracks.data, geometry.data]);
  const teams = timeline.tracks;
  // Specs 1260 and 1410: the keepers and the referee found on the pitch, the same ones the video shows.
  const officials = useMemo(() => timeline.officials ? officialsView(timeline.officials) : undefined, [timeline]);
  // A pitch track's team: its follow-cam person's decision at that moment, else the one it was last
  // linked to, else the kit colour you taught (both shown fainter), else none. A keeper or the
  // referee found by position shows as that unless you labelled the person.
  const veoView = useMemo<VeoPitchView | undefined>(() => {
    if (!geometry.data || !pitchTracks.data) return undefined;
    // Your confirmed corners or pitch marks place everyone (at the size you choose); else Veo's calibration.
    const veoSize = geometry.data.pitch, corrected = !!(veoData && camera && markedPitch(camera, veoSize, 0));
    const size = corrected ? review?.pitch_size ?? veoSize : veoSize;
    const byId = new Map(people.map(p => [p.id, p]));
    const followOf = (id: number, t: number) => { const p = byId.get(id); return p ? linkAt(p, t).follow : null; };
    const seenAt = (p: (typeof people)[number], t: number): PitchSeen => {
      const link = linkAt(p, t);
      if (link.follow !== null) {
        const info = timeline.at(link.follow, t) ?? teams.get(link.follow);
        if (info?.team || info?.role) return { info, basis: link.now ? "follow" : "earlier" };
      }
      const kit = teamFromKit(labAt(p, t), kits);
      return kit ? { info: { team: kit.team, role: kit.role, source: "kit", confidence: 0.5 }, basis: "kit" } : { basis: null };
    };
    const infoAt = (id: number, t: number): ReturnType<VeoPitchView["infoAt"]> => {
      const p = byId.get(id);
      if (!p) return { basis: null };
      const seen = seenAt(p, t);
      return officials ? officials(id, t, seen) : seen;
    };
    const pitchOf = (follow: number, t: number) => { for (const p of people) { const link = linkAt(p, t); if (link.now && link.follow === follow) return p.id; } return null; };
    const source = (veoData && camera && pitchSource(camera, marks, size)) || veoSource(geometry.data);
    return { source, paths: veoData ? placePeople(people, geometry.data, camera, size) : pitchPaths(people), size, corrected, veoSize, infoAt, followOf, pitchOf };
  }, [geometry.data, pitchTracks.data, people, timeline, teams, kits, officials, veoData, camera, marks, review?.pitch_size]);
  // The whole-pitch view draws your corrected pitch and accepted boundary; Veo's lines until you correct it.
  const viewLines = useMemo(() => {
    const m = veoData && camera && veoView?.corrected ? markedPitch(camera, veoView.size, at) : null;
    return m && veoData ? pitchLinesInView(veoData, m, veoView!.size) : undefined;
  }, [veoData, camera, veoView, at]);
  const viewBoxes = useMemo(() => veoData && camera ? boxesInView(camera, quadsAt(defaultQuads(pitchSize, marksBox(marks)), boxShapes, at), at) : [], [veoData, camera, marks, pitchSize, boxShapes, at]);
  const viewMarks = useMemo(() => {
    const accepted = veoData && camera?.panorama?.review;
    if (!veoData || !accepted) return { boundary: null, halfway: null };
    const px = (p: [number, number]) => [p[0] * veoData.width, p[1] * veoData.height];
    const ends = accepted.halfway;
    return { boundary: groundOutline(veoData, accepted.points).map(px), halfway: ends?.length === 2 ? [...groundOutline(veoData, ends).slice(0, 16), ends[1]].map(px) : null };
  }, [veoData, camera]);
  // Switching between the follow-cam and the whole-pitch view keeps the moment.
  const switchView = (next: "follow" | "whole") => { if (next === videoView) return; resumeAt.current = { t: video.current?.currentTime ?? at, play: false }; setVideoView(next); };
  const watch = useCallback<Watch>((t, { play = false, hold, whole = false } = {}) => {
    resumeAt.current = { t, play }; holdAt.current = hold ?? null; setCursor(null);
    if (whole) setVideoView("whole");
    setMoves(n => n + 1);
  }, []);
  // The whole-pitch view is drawn once its files are in, so a move asked for before that waits for it.
  const wholeReady = !!geometry.data && !!veoView;
  useEffect(() => {
    const player = video.current;
    if (!player || resumeAt.current === null) return;
    if (videoView === "whole" && !wholeReady) return;
    const go = () => { const to = resumeAt.current; if (to === null) return; resumeAt.current = null; if (!to.play && !player.paused) player.pause(); player.currentTime = to.t; setAt(to.t); if (to.play) void player.play()?.catch(() => undefined); };
    if (player.readyState >= 1) go(); else player.addEventListener("loadedmetadata", go, { once: true });
    return () => player.removeEventListener("loadedmetadata", go);
  }, [videoView, wholeReady, moves]);
  useEffect(() => {
    if (holdAt.current === null || at < holdAt.current) return;
    const t = holdAt.current; holdAt.current = null;
    if (video.current) { video.current.pause(); video.current.currentTime = t; setAt(t); }
  }, [at]);
  // Spec 1470: our players' numbers, on this player whichever part of the match is open.
  const squad = useSquadNumbers({ job, others, own: { review, update, error }, off: (viewOnly && !tagger) || background || !wholePitch, people: steadyPeople, watch, onOpenPart: onOpenPart ?? onQueued, ...(tagger ? { match: tagger.squad, kept } : {}) });
  // Spec 1750: the players' numbers on the 2D map, the ones the video shows (a library page's, else the Lab's own).
  // Spec 1860: a ring is ours under everybody a shirt of ours was read on, and no other number goes on somebody in the other kit.
  // Spec 1900: and our goalkeeper's under him, though his shirt looks like theirs or the link to the pitch is lost.
  const shownFilm = libraryTag ? libraryFilm?.(job.id) : squad.film, squadTag = squad.tagHere;
  const keeperAt = useMemo(() => keepersOnFilm(steadyPeople, (track, t) => libraryTag ? libraryTag(job.id, track, t) : squadTag?.(track, t) ?? null, shownFilm, timeline.at), [steadyPeople, libraryTag, squadTag, shownFilm, timeline, job.id]);
  const ringAt = useMemo(() => steadyRings(ringsWith(timeline.at, shownFilm, keeperAt, timeline.plain), shownFilm, steadyPeople, pitchTracks.data?.pitch), [timeline, shownFilm, keeperAt, steadyPeople, pitchTracks.data]); // no flashes, specs 2220, 2230 and 2380
  const ringSide = useCallback((t: number) => (follow: number) => sideOf(ringAt(follow, t) ?? teams.get(follow), offPitch.has(follow)), [ringAt, teams, offPitch]);
  const numbersOnFilm = useMemo(() => numbersInFilm && ((t: number) => numbersInFilm(t, ringSide(t), keeperAt)), [numbersInFilm, ringSide, keeperAt]);
  const libraryShow = shownAs(savedShow(), libraryTags?.keys()), labShow = squad.panel?.show, tagOnPitch = squad.tagOf, tagsOnFollow = squad.tagsOnFollow;
  const libraryMap = useMemo(() => libraryTag && libraryShow !== "off" ? { shirts: libraryShow === "shirts", at: mapNumbers(steadyPeople, (track, t) => libraryTag(job.id, track, t), numbersOnFilm) } : undefined, [libraryTag, libraryShow, steadyPeople, numbersOnFilm, job.id]);
  const labMap = useMemo(() => tagOnPitch && labShow ? { shirts: labShow === "shirts", at: mapNumbers(steadyPeople, tagOnPitch, tagsOnFollow && (t => tagsOnFollow(t, ringSide(t), keeperAt).tags)) } : undefined, [tagOnPitch, tagsOnFollow, labShow, steadyPeople, ringSide, keeperAt]);
  useEffect(() => {
    if (!start) return;
    if (start.t !== null) watch(start.t, { play: start.play, whole: !start.sameView });
    if (start.answering) squad.startAnswering();
    arriving.current = !start.sameView && (start.answering || start.t !== null);
    onStarted?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start]);
  // Another part's page starts at its top: once its film is in, bring the player back into sight.
  const arriving = useRef(false), results = useRef<HTMLElement>(null);
  useEffect(() => { if (arriving.current && wholeReady) { arriving.current = false; results.current?.scrollIntoView?.({ block: "start" }); } }, [wholeReady, start]);
  const denseHasBalls = !!dense.data?.balls?.length;
  // Spec 940: the worker's ball chains; the match ball is chosen from them by who is beside it and where the pitch is.
  const ballChains = useJobFile(job.id, "ball_chains.json", has("ball_chains.json"), isBallChains);
  // Spec 1130: the worker's guessed ball in gaps; drawn only with the Advanced switch on.
  const showGuess = useBallGuess().show;
  const ballFill = useJobFile(job.id, "ball_fill.json", has("ball_fill.json") && showGuess, isBallFill);
  const detections = useJobText(job.id, "detections.jsonl", has("detections.jsonl") && (!has("dense_tracks.json") || dense.isFetched) && !denseHasBalls && (!has("ball_chains.json") || ballChains.isError));
  // A whole-pitch run's ball keeps its spec 880 path (no camera-steadied tracking was asked for there).
  const ballCamera = wholePitch ? undefined : camera;
  const ballWho = useMemo(() => labBallWho(assignments.data?.observations, timeline, offPitch, ballCamera, review, automaticBoundaries), [assignments.data, timeline, offPitch, ballCamera, review?.pitch_keyframes, review?.pitch_boundaries, review?.pitch_size, automaticBoundaries]);
  // Spec 1080 (Advanced tab): an unseen ball stays with the player who has it, unless turned off.
  const carry = useDetection().settings.ball_follows_player;
  // Spec 1250: on a whole-pitch run each chain sighting is checked against the whole pitch's balls,
  // and the whole pitch fills the follow-cam's gaps where one ball could have got there.
  const whole = useMemo(() => wholePitch && geometry.data && pitchTracks.data ? readWhole(pitchTracks.data) : null, [wholePitch, geometry.data, pitchTracks.data]);
  const check = useMemo(() => whole && geometry.data ? wholeCheck(geometry.data, whole) : undefined, [whole, geometry.data]);
  // Spec 1520: signs, cones and spares that never move are not the match ball (switched off for now).
  const chains = useMemo(() => playedChains(ballChains.data, wholePitch ? geometry.data : undefined, DROP_FIXED), [ballChains.data, wholePitch, geometry.data]);
  // Spec 1300: real sightings fill the path's gaps, with Veo's own geometry where the run has it.
  const gaps = useMemo(() => wholePitch && geometry.data ? veoGaps(chains, geometry.data) : undefined, [wholePitch, geometry.data, chains]);
  const ball = useMemo(() => labBall(dense.data, detections.data, assignments.data, ballCamera, chains, ballWho, undefined, { carry, ...(check ? { whole: check } : {}), ...(gaps ? { gaps } : {}) }), [dense.data, detections.data, assignments.data, ballCamera, chains, ballWho, carry, check, gaps]);
  const wholeBall = useMemo(() => whole && geometry.data ? { sfps: whole.sfps, sightings: wholeSightings(ball, geometry.data, whole) } : null, [whole, geometry.data, ball]);
  // Drawn only: the 2D pitch and both videos show the whole-pitch sightings; the pitch reader's tags keep the follow-cam ball.
  const shownBall = useMemo(() => wholeBall ? withWhole(ball, wholeBall.sightings) : ball, [ball, wholeBall]);
  const viewBallAt = useMemo(() => geometry.data && wholePitch ? viewBall(ball, wholeBall, geometry.data, whole) : null, [geometry.data, wholePitch, ball, wholeBall, whole]);
  const [showBall, setShowBall] = useKept(kept, "ball", true);
  const [missed, setMissed] = useState(false); // spec 970: the Mark missed balls panel
  // Pitch analytics tags: Hudl-style tags read off the live 2D pitch, beside (never instead of) Hudl's and Veo's.
  // A whole-pitch run with a match moments model gives its moments for events (teams by the kit you
  // taught), and the reader, placed by Veo's calibration, still gives the passes and who is on the ball.
  const ownKit = useMemo(() => kits.find(k => k.team === "own" && k.role === "player")?.lab, [kits]);
  const opponentKit = useMemo(() => kits.find(k => k.team === "opponent" && k.role === "player")?.lab, [kits]);
  // Owner rule 13 December 2026: analytics start at kick-off; nothing from the warm-up is called,
  // drawn or listed (the pill says "Pre-match"). Kick-off unknown: nothing is held back.
  const ownKickOff = useRunKickOff(job, sample);
  const kickOff = viewer ? viewer.kickOff : ownKickOff;
  // App spec 1280: the viewer's page follows the run time and asks for moments.
  const onViewerTime = viewer?.onTime;
  useEffect(() => { onViewerTime?.(at); }, [at, onViewerTime]);
  // The match video plays every part in turn: into another part, the same playhead is another run time.
  // Playing, each frame says it; after a jump while paused nothing would, and the old part's time drew the wrong rings.
  const bareShift = bare?.shift;
  useLayoutEffect(() => { if (bareShift !== undefined && video.current) setAt(video.current.currentTime - bareShift); }, [bareShift]);
  const pitchOnly = viewer?.pitch;
  useEffect(() => { if (pitchOnly) setAt(pitchOnly.at); }, [pitchOnly?.at]);
  const seekRequest = viewer?.seek;
  useEffect(() => {
    const player = video.current;
    if (!player || !seekRequest) return;
    const shift = viewer?.bare?.shift ?? 0;
    const go = () => { player.currentTime = Math.max(0, seekRequest.t + shift); setAt(player.currentTime - shift); void player.play()?.catch(() => undefined); };
    if (player.readyState >= 1) go(); else player.addEventListener("loadedmetadata", go, { once: true });
    return () => player.removeEventListener("loadedmetadata", go);
  }, [seekRequest?.n, seekRequest?.t]);
  const readAnalytics = useMemo(() => {
    const frame = { w: assignments.data?.image_width ?? 1920, h: assignments.data?.image_height ?? 1080 };
    const inputs = wholePitch
      ? (veoView ? { rows: allRows, camera: undefined, source: veoView.source, marks, size: veoView.size, ball, frame, timeline, shapes: boxShapes, nearSide: geometry.data ? nearSide(geometry.data) : undefined } : null)
      : { rows: allRows, camera, marks, size: review?.pitch_size, ball, frame, timeline, shapes: boxShapes };
    const play = inputs && labPlay(inputs), reader = inputs ? labAnalytics(inputs, play) : [];
    // Spec 1630: the model names no shooter, so the last of ours on the ball is.
    return matchMoments.data ? withoutReaderAttempts(withReaderPlay(withShooters(momentsAsAnalytics(matchMoments.data, ownKit, opponentKit), play, { chains, rows: allRows, frame }, strikersOf(matchMoments.data)), reader)) : reader;
  }, [matchMoments.data, ownKit, opponentKit, chains, allRows, camera, marks, review?.pitch_size, ball, assignments.data, timeline, wholePitch, veoView, boxShapes, geometry.data]);
  // A run made from a Hudl match: the club's own Hudl tags for these minutes, beside the app's (never edited here).
  const hudl = useHudlRun(job, sample);
  // Owner, 14 December 2026: after a goal the next call is the kick-off (goalRestart.ts), placed by
  // the club's goal and kick-off tags where there are any.
  // Spec 2540: where the app's own model read the run, Veo's tags decide nothing; they only confirm a goal.
  const veoDecides = matchMoments.data ? undefined : veoTags;
  const restarts = useMemo(() => clubRestarts(hudl?.tags, veoDecides), [hudl?.tags, veoDecides]);
  const crossCheck = useMemo(() => hudl?.tags?.length || veoDecides ? null : clubRestarts(null, veoTags), [hudl?.tags, veoDecides, veoTags]);
  // The same from the ball going out to a throw-in (throwRestart.ts).
  const throwIns = useMemo(() => clubThrowIns(hudl?.tags, veoDecides), [hudl?.tags, veoDecides]);
  // And to a goal kick or corner (setPieceRestart.ts).
  const setPieces = useMemo(() => clubSetPieces(hudl?.tags, veoDecides), [hudl?.tags, veoDecides]);
  const analytics = useMemo(() => fromKickOff(afterSetPieces(afterThrowIns(afterGoals(confirmedGoals(settledGoals(oneGoalEach(readAnalytics, restarts ?? crossCheck), restarts, setPieces), crossCheck, t => t), restarts), throwIns), setPieces), kickOff),
    [readAnalytics, restarts, crossCheck, throwIns, setPieces, kickOff]);
  // Spec 980: the call on the video and, with the switch on, its graphic. Zones go through the pitch
  // placement the pitch reader used: on a whole-pitch run Veo's (or your corrected) placement, in its metres.
  const liveSource = useMemo(() => wholePitch ? veoView?.source ?? null : camera && (marks.length || camera.panorama || camera.proposal) ? pitchSource(camera, marks, pitchSize) : null, [wholePitch, veoView, camera, marks, pitchSize]);
  const live: Live = { analytics, hudl: hudl?.tags, veo: veoTags, graphics, source: liveSource, size: wholePitch && veoView ? veoView.size : pitchSize, kickOff };
  const moments = useMemo(() => buildMoments({ veo: veoTags, suggestions: suggestions.data, review, teams, analytics, hudl: hudl?.tags }), [veoTags, suggestions.data, review, teams, analytics, hudl?.tags]);
  const visible = useMemo(() => filterMoments(moments, filter), [moments, filter]);
  const current = cursor !== null ? visible[cursor] ?? null : visible.find(m => Math.abs(m.time - at) <= LEAD) ?? null;
  const playAt = useCallback((index: number) => {
    const moment = visible[index], player = video.current;
    if (!moment || !player) return;
    holdAt.current = null; player.currentTime = Math.max(0, moment.time - LEAD); setAt(player.currentTime); setCursor(index);
    void player.play()?.catch(() => undefined);
  }, [visible]);
  useEffect(() => { setCursor(null); }, [filter]);
  useEffect(() => {
    if (!auto || !playing || cursor === null || !visible[cursor] || at <= visible[cursor].time + AFTER) return;
    if (cursor + 1 < visible.length) playAt(cursor + 1); else video.current?.pause();
  }, [at, auto, playing, cursor, visible, playAt]);
  useEffect(() => {
    if (bare || pitchOnly || background) return; // the library page has its own keys; a hidden part takes none
    function key(e: KeyboardEvent) {
      if (e.target instanceof HTMLElement && ["INPUT", "SELECT", "TEXTAREA", "BUTTON"].includes(e.target.tagName) && e.key === " ") return;
      if (e.target instanceof HTMLElement && ["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)) return;
      const step = (d: number) => playAt(Math.min(visible.length - 1, Math.max(0, (cursor ?? (d > 0 ? -1 : visible.length)) + d)));
      if (e.key === " ") { e.preventDefault(); if (video.current?.paused) void video.current.play()?.catch(() => undefined); else video.current?.pause(); }
      else if (tagger) { if (e.key === "n" || e.key === "p") tagger.moment(video.current?.currentTime ?? 0, e.key === "n" ? 1 : -1); }
      else if (e.key === "n") step(1);
      else if (e.key === "p") step(-1);
      else if (current && current.source !== "veo" && current.source !== "analytics" && current.source !== "hudl" && ["1", "2", "r"].includes(e.key)) update(r => decide(r, current, e.key === "1" ? "own" : e.key === "2" ? "opponent" : "reject"));
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [visible, cursor, current, playAt, update, !!bare, !!pitchOnly, background]);
  // The pitch as five lines dragged on the paused video (pitchLines.ts); saved as a pitch mark at that moment.
  // A whole-pitch Veo run too (owner, 7 December 2026): its lines are placed through Veo's camera path.
  const lines = usePitchLines({ camera, enabled: tools, video, at, review, update, size: pitchSize, onOpen: () => { setMarking(null); setBoundaryEditing(null); boxEdit.cancel(); }, onSeek: setAt });
  // Spec 1480: each penalty box fitted on its own, on any run whose pitch is placed.
  const boxEdit: BoxEdit = useBoxEdit({ camera, marks, shapes: boxShapes, size: pitchSize, video, at, review, update, onOpen: () => { setMarking(null); setBoundaryEditing(null); lines.cancel(); }, onSeek: setAt });
  const summary = job.summary;
  // Pre-analysis: does the outline in use hold the players? Judged on the level ground, never by atlas rows.
  const atlasData = atlas && pitchData?.source_sha256 === summary?.source_sha256 ? pitchData : undefined;
  const outlineAccepted = !!camera?.panorama && review?.pitch_panorama?.accepted === true && review.pitch_panorama.panorama_id === atlasData?.panorama_id;
  const acceptedPoints = outlineAccepted ? review?.pitch_panorama?.points : undefined;
  const play = useMemo(() => atlasData && assignments.data ? playShare(atlasData, acceptedPoints ?? atlasData.suggested_boundary, assignments.data.observations) : null, [atlasData, assignments.data, acceptedPoints]);
  // The clean sample sits under the clickable overlay; annotated.mp4 has boxes burned in.
  const clip = has("sample.mp4") ? "sample.mp4" : has("annotated.mp4") ? "annotated.mp4" : null;
  const canEditLines = !!(lines.ground && review && videoView === "follow" && clip && !lines.state);
  const canAdjustBoxes = !!(boxEdit.offered && review && videoView === "follow" && clip && !boxEdit.open);
  // The analysed video export paints the same frame as the player, with its current toggles.
  const overlayIndex = useMemo(() => indexObservations(mergeDense(assignments.data?.observations ?? [], peopleDense), ringMove), [assignments.data, peopleDense, ringMove]);
  // Spec 2330: on the match page one player has one ring; the Lab keeps every outline to click on.
  const watched = useMemo(() => bare && assignments.data && numbersOnFilm ? { ...assignments.data, observations: withoutDoubles(mergeDense(assignments.data.observations, peopleDense), (follow, t) => offPitch.has(follow) ? undefined : ringAt(follow, t), numbersOnFilm) } : null,
    [!bare, assignments.data, peopleDense, offPitch, ringAt, numbersOnFilm]);
  const watchedIndex = useMemo(() => watched ? indexObservations(watched.observations, ringMove) : overlayIndex, [watched, overlayIndex, ringMove]);
  const frameAt = (time: number) => overlayAt({ w: assignments.data?.image_width ?? 1920, h: assignments.data?.image_height ?? 1080, index: overlayIndex, teams, teamAt: ringAt, selected: null,
    showBoxes: boxes && !!assignments.data, everyone, ball, showBall, camera, marks, boundaries, automaticBoundaries, size: pitchSize, shapes: boxShapes }, time);
  // Spec 1070: the call pills, the strap and the graphic, as the player asks for them.
  const callAt = (time: number) => callSceneAt(live, { index: overlayIndex, ball, w: assignments.data?.image_width ?? 1920, h: assignments.data?.image_height ?? 1080 }, time);
  const withoutOutline = (time: number) => { const frame = frameAt(time); return showOutline ? frame : { ...frame, outline: null, halfway: null, boxes: [] }; };
  // Revision 2: a published window's library version follows what the Lab shows, once its files are in.
  const settled = [assignments, matchMoments, pitchTracks, geometry, ballChains, detections, dense, peopleFile, appearance].every(q => q.fetchStatus === "idle");
  // The kits this window's own labels taught (learnKits passes the seed's kits through unchanged).
  const taughtHere = useMemo(() => kits.filter(k => !kitSeed.includes(k)), [kits, kitSeed]);
  const version = useMemo(() => published && !viewOnly && summary?.source_sha256 && review ? libraryVersion(analytics, summary.source_sha256, review.revision ?? 0, taughtHere) : null,
    [published ? 1 : 0, viewOnly, summary?.source_sha256, review, analytics, taughtHere]);
  const libraryState = useLibraryVersionSave(job.id, version, settled && state !== "saving");
  const libraryListener = useRef(onLibraryState);
  libraryListener.current = onLibraryState;
  useEffect(() => { libraryListener.current?.(libraryState); }, [libraryState]);
  const settingsListener = useRef(onSettings);
  settingsListener.current = onSettings;
  const wholeView = viewKey(geometry.data?.view);
  useEffect(() => {
    if (review && published && !viewOnly && !background) settingsListener.current?.(job.id, settingsOf(review, wholeView));
  }, [!!review, review?.pitch_size, review?.match_names, review?.pitch_panorama, wholeView, published ? 1 : 0, viewOnly, background, job.id]);
  if (background) return null;
  if (pitchOnly) return veoView || (camera && (marks.length > 0 || !!camera.panorama || !!camera.proposal))
    ? <PitchMap veo={veoView} rows={allRows} camera={camera ?? null} marks={marks} size={review?.pitch_size ?? null} automaticSize={automaticPitchSize(motion.data, camera)} at={at} teams={teams} teamAt={timeline.at} selected={track} onSelect={id => setTrack(id)} videoRef={pitchOnly.videoRef} shift={pitchOnly.shift} ball={showBall ? shownBall : undefined} frame={{ w: assignments.data?.image_width ?? 1920, h: assignments.data?.image_height ?? 1080 }} everyone={everyone} numbers={numbers} players={libraryMap ?? labMap} shapes={boxShapes} />
    : <p className="panel p-3 text-sm text-fg-muted">This part of the match has no 2D pitch: it was analysed without a pitch placement.</p>;
  const libraryNumbers = numbersOnFilm && bare?.graphics && libraryShow !== "off" ? { shirts: libraryShow === "shirts", at: (now: number) => ({ asked: null, tags: withKeeper(numbersOnFilm(now), boxesAt(watchedIndex, now).map(o => o.track_id), follow => ringAt(follow, now)) }) } : undefined;
  if (bare) return clip ? <div onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={viewer?.onEnded}>
    <LabVideo src={bare.src} shift={bare.shift} callouts={false} videoRef={video} at={at} onTime={setAt} assignments={watched ?? assignments.data} teams={teams} teamAt={ringAt} ball={ball} showBall={showBall && bare.graphics} fill={ballFill.data} showGuess={showGuess} whole={wholeBall ?? undefined} selected={null} onSelect={() => undefined} showBoxes={boxes && bare.graphics} dense={watched ? undefined : peopleDense} carry={ringMove} everyone={everyone} camera={camera} marks={marks} size={pitchSize} showOutline={false} boundaries={boundaries} automaticBoundaries={automaticBoundaries} live={{ ...live, graphics: bare.graphics }} numbers={libraryNumbers} />
  </div> : null;
  return <>
    <div className={`grid min-w-0 items-start gap-4 ${tagger ? "xl:grid-cols-[minmax(0,1fr)_360px]" : viewOnly ? "lg:grid-cols-[280px_minmax(0,1fr)]" : "lg:grid-cols-[250px_minmax(0,1fr)_330px]"}`}>
      {viewer ? viewer.rail : <MomentRail moments={moments} visible={visible} filter={filter} setFilter={setFilter} cursor={cursor} onPlay={playAt} hudl={hudl} />}
      <section ref={results} className="min-w-0 scroll-mt-32 space-y-3" aria-label="Analysis results">
        {published && !viewOnly && <p role="status" aria-label="Library version" className={`text-xs ${libraryState === "error" ? "text-warn" : "text-fg-muted"}`}>
          {LIBRARY_STATE[libraryState]}</p>}
        {has("panorama_view.mp4") && clip && geometry.data && <div role="group" aria-label="Video view" className="flex flex-wrap items-center gap-1">
          {([["follow", "Follow-cam"], ["whole", "Whole pitch"]] as const).map(([v, label]) => <button key={v} type="button" aria-pressed={videoView === v} onClick={() => { boxEdit.cancel(); switchView(v); }}
            className={`min-h-9 rounded-md border px-3 text-sm ${videoView === v ? "border-accent bg-accent/15 text-fg" : "border-line text-fg-muted hover:text-fg"}`}>{label}</button>)}
          <span className="text-xs text-fg-muted">{videoView === "whole" ? "Veo's fixed whole-pitch camera, the same moment. Click a marker to select that player." : tagger ? "Veo's follow-cam. Click one of ours to say who they are." : "Veo's follow-cam: label and review here."}</span></div>}
        {tagger && !wholePitch && <p role="status" className="panel p-3 text-sm text-fg-muted">{job.sample_id?.startsWith("veo-") ? "This stretch of the match was analysed without Veo's whole pitch, so its players are not numbered and there is nothing to tag here. The admin can analyse it again with the whole pitch."
          : "Hudl footage has no whole-pitch view, so the app has not numbered this match's players and there is nothing to tag here. The video and the pitch map still play."}</p>}
        {!tagger && runView(job) === "follow-cam only" && <p className="text-xs text-fg-muted"><span className="font-semibold text-fg">Follow-cam only.</span> This window was analysed without Veo's whole pitch. To see it here, analyse the window again with Whole pitch (Veo panorama) ticked.</p>}
        {videoView === "whole" && geometry.data && veoView && has("panorama_view.mp4")
          ? <div onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={viewer?.onEnded}><WholePitchVideo controls={!tagger} src={`${base}/jobs/${job.id}/files/panorama_view.mp4`} videoRef={video} at={at} onTime={setAt} view={geometry.data.view} lines={[...(viewLines ?? geometry.data.view.pitch_lines), ...viewBoxes]} boundary={viewMarks.boundary} halfway={viewMarks.halfway} people={steadyPeople} infoAt={veoView.infoAt} followOf={veoView.followOf} selected={track} onSelect={id => { setTrack(id); video.current?.pause(); }} live={live} ballAt={showBall && viewBallAt ? viewBallAt : undefined} numbers={squad.tagOf && squad.panel ? { tagOf: squad.tagOf, shirts: squad.panel.show === "shirts", asked: squad.panel.asking?.track ?? null, zoom: squad.panel.zoom !== null, onPick: (id, t) => { video.current?.pause(); squad.pick(id, t); } } : undefined} /></div>
          : clip
          ? <div onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={viewer?.onEnded}><LabVideo controls={!tagger} src={`${base}/jobs/${job.id}/files/${clip}`} videoRef={video} at={at} onTime={setAt} assignments={assignments.data} teams={teams} teamAt={ringAt} ball={ball} showBall={showBall} fill={ballFill.data} showGuess={showGuess} whole={wholeBall ?? undefined} selected={track} onSelect={id => { setTrack(id); video.current?.pause(); squad.pickOnFollow(id, video.current?.currentTime ?? at); }} numbers={tagsOnFollow && squad.panel ? { at: t => tagsOnFollow(t, ringSide(t), keeperAt), shirts: squad.panel.show === "shirts" } : undefined} showBoxes={boxes} dense={peopleDense} carry={ringMove} everyone={everyone} camera={camera} marks={marks} size={pitchSize} showOutline={showOutline} marking={marking} onMarking={setMarking} markLandmarks={markLandmarks} onMarkLandmarks={setMarkLandmarks} boundaries={boundaries} automaticBoundaries={automaticBoundaries} boundaryEditing={boundaryEditing} onBoundaryEditing={setBoundaryEditing} boundarySelected={boundarySelected} onBoundarySelect={setBoundarySelected} lines={lines.ground && lines.state ? { ground: lines.ground, state: lines.state, onChange: lines.setState, box: lines.box } : null} shapes={boxShapes} boxEdit={boxEdit.open ? boxEdit : null} live={live} /></div>
          : <div className="flex aspect-video items-center justify-center rounded-xl bg-black/40 text-fg-muted">This run has no video.</div>}
        {tagger?.bar(at, playing, () => { if (video.current?.paused) void video.current.play()?.catch(() => undefined); else video.current?.pause(); })}
        {squad.panel && <SquadNumbersPanel n={squad.panel} playing={playing} followCam={videoView === "follow"} onWholePitch={() => switchView("whole")} tagger={tagger && { named: tagger.named }} />}
        {squad.failed && <p role="alert" className="panel p-3 text-sm text-warn">The numbered players could not be loaded.</p>}
        {!viewOnly && <PitchLinesPanel lines={lines} shaped={SIDES.filter(side => boxShapes.some(s => s.quads[side]))} />}
        {!viewOnly && review && videoView === "follow" && clip && <BoxEditPanel edit={boxEdit} />}
        {!viewOnly && review && currentBoundary && !boxEdit.placed && !marking && <p role="status" className="panel p-3 text-sm text-fg-muted">No penalty boxes are drawn{boxEdit.offered ? " at this moment" : ""}: the edge of the pitch is known here, but not where its goal lines are. {canEditLines ? "Set the pitch with Edit pitch on video" : "Set the pitch with Mark pitch here below"} and both boxes appear, to check and adjust.</p>}
        {/* A run whose registered camera poses rock against its measured motion (registrationSteady): an
            outline set on the whole-pitch picture cannot sit on the paint, so say where to set the pitch. */}
        {/* Spec 1150: a Hudl run's pitch fitted to the painted 11v11 lines, until you place it yourself. */}
        {!viewOnly && camera?.automatic && <p role="status" className="panel flex flex-wrap items-center gap-2 p-3 text-sm">
          <span>The pitch is placed automatically from the painted lines{automaticGame(motion.data?.pitch_calibration?.game?.name)} ({motion.data?.pitch_calibration?.trusted ?? camera.automaticMarks?.length ?? 0} of {motion.data?.pitch_calibration?.frames ?? "?"} moments fitted; the camera's motion carries it between them). Check it on the video. If it is off, {canEditLines ? "drag the lines onto the paint with Edit pitch on video and save" : "use Mark pitch here below"}: your pitch then replaces it.</span>
          {canEditLines && <Button onClick={lines.start}>Edit pitch on video</Button>}</p>}
        {!viewOnly && camera?.unsteady && !camera.automatic && canEditLines && !(review?.pitch_keyframes ?? []).some(isLineMark) && <p role="status" className="panel flex flex-wrap items-center gap-2 p-3 text-sm">
          <span>The camera's position in this video could not be fitted to the whole-pitch picture, so a pitch set there will not sit on the painted lines. Set the pitch on the video instead: pause where the lines are clear, drag them onto the paint and save. If it drifts later in the clip, save it again there.</span>
          <Button onClick={lines.start}>Edit pitch on video</Button></p>}
        <div role="group" className="panel flex flex-wrap items-center gap-2 p-2" aria-label="Moment playback">
          {tagger ? <>
            <Button aria-label="Previous moment" disabled={!tagger.analytics.length} onClick={() => tagger.moment(video.current?.currentTime ?? at, -1)}><ChevronLeft size={16} aria-hidden />Previous</Button>
            <Button aria-label="Next moment" disabled={!tagger.analytics.length} onClick={() => tagger.moment(video.current?.currentTime ?? at, 1)}>Next<ChevronRight size={16} aria-hidden /></Button>
            <span className="mr-auto text-sm tabular-nums text-fg-muted">{tagger.analytics.length} moments</span></> : <>
          <Button aria-label="Previous moment" disabled={!visible.length} onClick={() => playAt(Math.max(0, (cursor ?? 1) - 1))}><ChevronLeft size={16} aria-hidden />Previous</Button>
          <Button aria-label={playing ? "Pause" : "Play"} onClick={() => { if (video.current?.paused) void video.current.play()?.catch(() => undefined); else video.current?.pause(); }}>{playing ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}</Button>
          <Button aria-label="Next moment" disabled={!visible.length} onClick={() => playAt(Math.min(visible.length - 1, (cursor ?? -1) + 1))}>Next<ChevronRight size={16} aria-hidden /></Button>
          <span className="text-sm tabular-nums text-fg-muted">{cursor !== null ? `${cursor + 1} of ${visible.length}` : `${visible.length} moments`}</span>
          <label className="ml-auto flex items-center gap-2 text-sm"><input type="checkbox" checked={auto} onChange={e => setAuto(e.target.checked)} />Play through the list</label></>}
          {analytics.length > 0 && <button type="button" role="switch" aria-checked={graphics} onClick={() => setGraphics(on => !on)} className="flex items-center gap-2 text-sm" title="Draw the analytic being called on the video: pass arrows, restart takers, zones and straps">
            <span aria-hidden className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${graphics ? "bg-accent" : "bg-white/15"}`}><span className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${graphics ? "translate-x-4" : ""}`} /></span>Analytics graphics</button>}
          {has("team_assignments.json") && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={boxes} onChange={e => setBoxes(e.target.checked)} />Show people</label>}
          {ball.length > 0 && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showBall} onChange={e => setShowBall(e.target.checked)} />Show ball</label>}
          {!viewOnly && ball.length > 0 && has("sample.mp4") && <Button aria-pressed={missed} onClick={() => setMissed(open => !open)} title="Cut frames at moments the lab found no ball, to draw the ball on them for the detector">Mark missed balls</Button>}
          {has("team_assignments.json") && <label className="flex items-center gap-2 text-sm" title="Include spectators and people on other pitches"><input type="checkbox" checked={everyone} onChange={e => setEveryone(e.target.checked)} />Show everyone</label>}
          {tagger && <TagPlayback video={video} view={videoView} kept={kept} onStep={by => tagger.step(video.current?.currentTime ?? at, by, video.current?.paused === false)} />}
          {!tagger && has("sample.mp4") && <AnalysedExport src={`${base}/jobs/${job.id}/files/sample.mp4`} title={job.match_title ?? "Video Lab"} frameAt={withoutOutline} callAt={callAt} whole={videoView === "whole"} />}
          {!viewOnly && canEditLines && <Button onClick={lines.start} title="Drag the touchlines, goal lines and halfway line onto the painted lines on the paused frame">Edit pitch on video</Button>}
          {!viewOnly && canAdjustBoxes && <Button onClick={boxEdit.start} title="Fit each penalty box to its painted lines or cones on the paused frame, a corner at a time">Adjust penalty boxes</Button>}
        </div>
        {!viewOnly && missed && <MissedBallPanel jobId={job.id} ball={ball} onClose={() => setMissed(false)} />}
        {/* Live 2D pitch beside the video: from the automatic outline as soon as a run is analysed, exact once the pitch is marked. */}
        {(veoView || (camera && (marks.length > 0 || !!camera.panorama || !!camera.proposal))) && !marking && <PitchMap veo={veoView} rows={allRows} camera={camera ?? null} marks={marks} size={review?.pitch_size ?? null} automaticSize={automaticPitchSize(motion.data, camera)} at={at} teams={teams} teamAt={timeline.at} selected={track} onSelect={id => setTrack(id)} videoRef={video} ball={showBall ? shownBall : undefined} frame={{ w: assignments.data?.image_width ?? 1920, h: assignments.data?.image_height ?? 1080 }} everyone={everyone} numbers={numbers} players={labMap} analytics={tagger?.analytics ?? analytics} wholeMatch={!!tagger} matchFrom={tagger?.from} hudl={tagger ? undefined : hudl} shapes={boxShapes} onSize={tagger ? undefined : size => update(r => ({ ...r, pitch_size: size }))} />}
        {!tagger && summary && <RanPlacement summary={summary} />}
        {!tagger && summary && <MatchProfilePanel summary={summary} />}
        {!tagger && !tools && <p className="panel p-3 text-sm text-fg-muted">This run uses Veo's own pitch calibration.</p>}
        {!viewOnly && summary && <PreAnalysisCheck veo={summary.veo_calibration} summary={summary} atlas={atlasData} accepted={outlineAccepted} play={play} groups={appearance.data?.groups.length ?? 0} trackLabels={review?.track_labels ?? []} groupLabels={review?.group_labels ?? []} rememberedKits={remembered} />}
        {!viewOnly && veoData && summary?.source_sha256 && review && <VeoPitchReview key={job.id} jobId={job.id} sourceHash={summary.source_sha256} data={veoData} ground={veoGround} goals={veoGoals} video={`${BASE}/jobs/${job.id}/files/panorama_view.mp4`} at={at} review={review.pitch_panorama} onAccept={value=>update(r=>({...r,pitch_panorama:value}))} onQueued={onQueued}/>}
        {!viewOnly && !wholePitch && summary?.source_sha256 && review && <PanoramaPanel key={job.id} jobId={job.id} sourceHash={summary.source_sha256} data={pitchData} review={review.pitch_panorama} unavailable={summary.camera_tracking?.panorama?.status==="unavailable"?summary.camera_tracking.panorama.reason??"no reason recorded":undefined} atlasUnavailable={summary.camera_tracking?.atlas?.status==="unavailable"?summary.camera_tracking.atlas.reason??"no reason recorded":undefined} onAccept={value=>update(r=>({...r,pitch_panorama:value}))} onQueued={onQueued} fromGoals={outlineFromGoals}/>}
        {!viewOnly && tools && summary?.source_sha256 && <CalibrationBenchmarkPanel jobId={job.id} sourceHash={summary.source_sha256} data={calibrationBenchmark.data}/>}
        {tools && camera?.panorama && !panoramaBoundaryAt(camera.panorama,at) && <p role="status" className="text-sm text-warn">No usable pitch projection in this view. The panorama remains accepted for other registered moments.</p>}
        {!viewOnly && tools && camera && review && !camera.panorama && <BoundaryPanel editing={boundaryEditing} selected={boundarySelected} setSelected={setBoundarySelected} onChange={setBoundaryEditing} marks={boundaries} manual={!!boundaryAt(camera,boundaries,[],at)} automatic={!!currentBoundary}
          onStart={()=>{video.current?.pause();setMarking(null);lines.cancel();boxEdit.cancel();setBoundarySelected(0);const time=video.current?.currentTime ?? at;setBoundaryEditing(boundaryAt(camera,boundaries,automaticBoundaries,time) ?? outlineAt(camera,marks,time) ?? DEFAULT_CORNERS);}}
          onSave={()=>{const time=Math.round((video.current?.currentTime ?? at)*1000)/1000;update(r=>({...r,pitch_boundaries:[...(r.pitch_boundaries ?? []).filter(k=>Math.abs(k.time_s-time)>=0.001),{time_s:time,points:boundaryEditing!}].sort((a,b)=>a.time_s-b.time_s)}));setBoundaryEditing(null);}}
          onCancel={()=>setBoundaryEditing(null)} onDelete={time=>update(r=>({...r,pitch_boundaries:(r.pitch_boundaries ?? []).filter(k=>k.time_s!==time)}))}
          onSeek={time=>{if(video.current){video.current.pause();video.current.currentTime=time;setAt(time);}}} />}
        {!viewOnly && tools && has("team_assignments.json") && summary?.source_sha256 && <PitchPanel jobId={job.id} sourceHash={summary.source_sha256} hasCamera={has("camera_motion.json") || !!veoData} veo={!!veoData} marks={savedMarks} at={at} marking={!!marking} onQueued={onQueued}
          cornerIndices={cornerIndices} onCornerIndices={setCornerIndices} canSave={!!(marking && fitLandmarks([...marking.flatMap((image,i)=>cornerIndices.includes(i)?[{image,pitch:PITCH_CORNERS[i]}]:[]),...markLandmarks]) && fixesPitch([...cornerIndices.map(i=>PITCH_CORNERS[i]),...landmarksToSave(markLandmarks, markStart, cornerIndices.length, cornerIndices.map(i=>PITCH_CORNERS[i])).map(l=>l.pitch)]))} landmarks={markLandmarks} onAddPoint={name => { const point=EXTRA_POINTS.find(p=>p.name===name); const h=marking && fitLandmarks(marking.map((image,i)=>({image,pitch:PITCH_CORNERS[i]}))); if(point && h) setMarkLandmarks(points=>[...points,{...point,image:project(inverse(h),point.pitch)}]); }}
          onStart={() => { setBoundaryEditing(null); lines.cancel(); boxEdit.cancel(); video.current?.pause(); const start=markingStart(camera, savedMarks, video.current?.currentTime ?? at, pitchSize); setCornerIndices(start.cornerIndices); setMarkLandmarks(start.landmarks); setMarkStart(start.landmarks); setMarking(start.corners); }}
          onSave={() => { const time = Math.round((video.current?.currentTime ?? at) * 1000) / 1000, corners = marking!, saved = landmarksToSave(markLandmarks, markStart, cornerIndices.length, cornerIndices.map(i=>PITCH_CORNERS[i])); update(r => ({ ...r, pitch_keyframes: [...(r.pitch_keyframes ?? []).filter(k => Math.abs(k.time_s - time) >= 0.001), { time_s: time, corners, ...(saved.length || cornerIndices.length!==4?{landmarks:saved}:{}), ...(cornerIndices.length!==4?{fit_corner_indices:cornerIndices}:{}) }].sort((a, b) => a.time_s - b.time_s) })); setMarking(null); }}
          onCancel={() => setMarking(null)} onDelete={time => update(r => ({ ...r, pitch_keyframes: (r.pitch_keyframes ?? []).filter(k => k.time_s !== time) }))}
          onSeek={time => { if (video.current) { video.current.pause(); video.current.currentTime = time; setAt(time); } }} showOutline={showOutline} setShowOutline={setShowOutline} onVideo={!!(camera?.panorama || camera?.proposal || camera?.markers)} />}
        {!viewOnly && has("team_assignments.json") && has("detections.jsonl") && has("sample.mp4") && summary?.source_sha256 && <RefreshColours jobId={job.id} sourceHash={summary.source_sha256} kits={kits} onQueued={onQueued} />}
        {!viewOnly && has("team_assignments.json") && has("detections.jsonl") && summary?.source_sha256 && (camera || wholePitch) && <ReadShirtNumbers jobId={job.id} sourceHash={summary.source_sha256} again={has("jersey_candidates.json")} onQueued={onQueued} />}
        {/* App spec 1220: players across every whole-pitch window of the match. */}
        {!viewOnly && (wholePitch || has("match_identities.json")) && <MatchIdentitiesPanel job={job} others={others} onQueued={onQueued} review={review} update={update} />}
        {!viewOnly && has("team_assignments.json") && !has("dense_tracks.json") && moments.length > 0 && summary?.source_sha256 && <RefineMoments jobId={job.id} sourceHash={summary.source_sha256} onQueued={onQueued} />}
        {viewOnly ? null : appearance.data && review ? <Link to={{ search: `?tab=training&run=${job.id}` }} className="inline-block text-sm text-accent underline">Label people one by one in Training</Link>
          : !has("track_appearance.json") && summary?.source_sha256 && <PrepareGrouping jobId={job.id} sourceHash={summary.source_sha256} onQueued={onQueued} />}
        {!viewOnly && appearance.data && !appearance.data.tracks.some(t=>t.views?.length) && summary?.source_sha256 && <PrepareGrouping upgrade jobId={job.id} sourceHash={summary.source_sha256} onQueued={onQueued} />}
        {!viewOnly && appearance.data && appearance.data.tracks.some(t=>t.views?.length) && !has("identities.json") && summary?.source_sha256 && <PrepareGrouping people jobId={job.id} sourceHash={summary.source_sha256} onQueued={onQueued} />}
        {!viewOnly && appearance.data && has("identities.json") && !has("ball_chains.json") && summary?.source_sha256 && <PrepareGrouping ball jobId={job.id} sourceHash={summary.source_sha256} onQueued={onQueued} />}
        {!tagger && <TeamSummary moments={moments} hudl={!!hudl} />}
        {!tagger && summary && <details className="panel p-4"><summary className="cursor-pointer font-semibold">What these results mean</summary>
          <p className="mt-2 text-sm leading-relaxed text-fg-muted">No confirmed football events are produced automatically. Model suggestions and estimated teams wait for your approval. Tracked people are short stretches, not named players, and may include referees and spectators. Ball proximity does not establish possession.</p>
          <dl className="mt-3 grid grid-cols-4 gap-3 text-sm">{[["Sampled frames", summary.sampled_frames], ["Person detections", summary.person_detections], ["Ball detections", summary.ball_detections], ["Short tracklets", summary.unique_tracklets]].map(([label, value]) => <div key={label}><dt className="text-xs text-fg-muted">{label}</dt><dd className="font-semibold">{Number(value).toLocaleString()}</dd></div>)}</dl>
          <p className="mt-2 text-sm">Ball observed in {(summary.ball_observation_coverage * 100).toFixed(1)}% of sampled frames.</p></details>}
        {!viewOnly && <details className="panel p-4"><summary className="cursor-pointer font-semibold">Download results</summary><div className="mt-3 flex flex-wrap gap-2">
          {artifacts.map(name => <a key={name} className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-1.5 text-sm hover:border-accent" href={`${BASE}/jobs/${job.id}/files/${name}`} download><Download size={14} aria-hidden />{name === "annotated.mp4" ? "Download raw detections (annotated.mp4)" : `Download ${name}`}</a>)}</div></details>}
      </section>
      {tagger && <aside className="min-w-0 space-y-3" aria-label="Players and moments to check">{tagger.side(squad.panel)}</aside>}
      {!viewOnly && <Inspector jobId={job.id} review={review} update={update} state={state} error={error} moment={current} track={track} teams={teams} teamAt={timeline.at} appearance={appearance.data} at={at} numbers={numbers} />}
    </div>
  </>;
}

const TABS = [["analysis", "Analysis"], ["training", "Training"], ["advanced", "Advanced"]] as const;
type Tab = typeof TABS[number][0];
const tabOf = (value: string | null): Tab => TABS.find(([id]) => id === value)?.[0] ?? "analysis";

/** Spec 790: Analysis (runs and their review) and Training (ball crops and the ball model);
 * spec 1080: Advanced (the detection options). */
function LabTabs({ tab, onTab }: { tab: string; onTab: (tab: string) => void }) {
  return <div role="tablist" aria-label="Video Lab" className="flex flex-wrap border-b border-line"
    onKeyDown={e => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const i = TABS.findIndex(([id]) => id === tab), step = e.key === "ArrowRight" ? 1 : TABS.length - 1;
      onTab(TABS[(i + step) % TABS.length][0]);
    } }}>
    {TABS.map(([id, label]) => <button key={id} type="button" role="tab" id={`video-lab-tab-${id}`} aria-selected={tab === id} aria-controls="video-lab-panel" tabIndex={tab === id ? 0 : -1}
      onClick={() => onTab(id)} className={`-mb-px min-h-11 border-b-2 px-4 text-sm font-semibold ${tab === id ? "border-accent text-fg" : "border-transparent text-fg-muted hover:text-fg"}`}>{label}</button>)}
  </div>;
}

/** Which part of the full-size pitch the worker took the game to use (spec 1150). */
function automaticGame(name: string | undefined): string {
  const where: Record<string, string> = { near_half: "the half of the full pitch nearest the camera", far_half: "the far half of the full pitch", between_boxes: "the full pitch between its penalty boxes", full: "the whole full-size pitch" };
  return name && where[name] ? `, with the game on ${where[name]}` : "";
}

export default function VideoLabPage() {
  const [params, setParams] = useSearchParams();
  const tab = tabOf(params.get("tab"));
  const pickTab = (next: string) => setParams(p => { const out = new URLSearchParams(p); if (next !== "analysis") out.set("tab", next); else out.delete("tab"); return out; }, { replace: true });
  // Spec 890: both tabs share the run you are on, so Set up teams opens on the run you were watching.
  // A link can name it (`?run=`); it is never written back to the link, because two quick search-param
  // updates (a tab click and a run choice) are each built from the same render and the second undoes the first.
  const linked = params.get("run");
  const [run, setRun] = useState<string | null>(linked);
  useEffect(() => { if (linked) setRun(linked); }, [linked]);
  return <div className="mx-auto w-full max-w-[1800px] space-y-4 pb-10">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="mb-1 flex items-center gap-2 text-xs uppercase tracking-widest text-accent"><FlaskConical size={16} aria-hidden />Private preview · local processing</p><h1 className="text-2xl font-semibold">Video analysis lab</h1>
        <p className="mt-1 text-sm text-fg-muted">{tab === "training" ? "Teach the lab who people are and what the match ball looks like." : tab === "advanced" ? "Choose which detectors and ball rules the lab uses." : "Watch tagged moments, approve or correct them, and tell the lab which team each player is on."}</p></div>
      <div className="flex flex-wrap items-center gap-2 self-start"><MacStatusLight /><Link to="/video-lab/labels" className="rounded-lg border border-white/15 px-3 py-2 text-sm text-slate-200 hover:bg-white/5">Label frames for the detector</Link></div>
    </header>
    <LowSpaceWarning admin={VIDEO_LAB_ADMIN} />
    <LabTabs tab={tab} onTab={pickTab} />
    <div role="tabpanel" id="video-lab-panel" aria-labelledby={`video-lab-tab-${tab}`} className="space-y-4">
      {tab === "training" ? <TrainingTab selectedRun={run} onSelectRun={setRun} /> : tab === "advanced" ? <AdvancedTab /> : <AnalysisTab run={run} onRun={setRun} />}
    </div>
  </div>;
}

function AnalysisTab({ run, onRun }: { run: string | null; onRun: (id: string) => void }) {
  const cache = useQueryClient();
  const [selected, setSelected] = useState<string | null>(run);
  // A run named in the link is checked once against the list: a deleted one falls back to the newest.
  const [checked, setChecked] = useState(false);
  const samples = useQuery({ queryKey: ["video-lab-samples"], queryFn: () => get<Sample[]>("/samples"), retry: false });
  const jobs = useQuery({ queryKey: ["video-lab-jobs"], queryFn: () => get<Job[]>("/jobs"), retry: false,
    // A whole match starts its next window when this list shows the last one finished; a hidden tab
    // must keep checking or the match stops after one window (12 Dec 2026).
    refetchInterval: q => q.state.data?.some(j => ["queued", "running"].includes(j.state)) ? 2000 : false, refetchIntervalInBackground: true });
  const job = useQuery({ queryKey: ["video-lab-job", selected], queryFn: () => get<Job>(`/jobs/${selected}`), enabled: !!selected, retry: false,
    refetchInterval: q => ["queued", "running"].includes(q.state.data?.state ?? "") ? 2000 : false });
  useEffect(() => {
    if (!jobs.data) return;
    if (!checked) { setChecked(true); if (selected && !jobs.data.some(j => j.id === selected)) { setSelected(jobs.data[0]?.id ?? null); return; } }
    if (!selected && jobs.data.length) setSelected(jobs.data[0].id);
  }, [jobs.data, selected, checked]);
  useEffect(() => { if (selected && selected !== run) onRun(selected); }, [selected]); // the Training tab follows the run you pick
  const queued = useCallback((id: string) => { setSelected(id); void cache.invalidateQueries({ queryKey: ["video-lab-jobs"] }); void cache.invalidateQueries({queryKey:["video-lab-samples"]}); },[cache]);
  const selectedRun = jobs.data?.find(j => j.id === selected);
  // App spec 1280 (revision 2): a match in the library is edited here, a part (window) at a time;
  // what is saved here is the library's final version, so nothing has to be analysed again.
  const records = usePublishedRecords();
  const libraryMatches = (records.data ?? []).filter(r => r.windows.some(w => jobs.data?.some(j => j.id === w.job_id)));
  const inLibrary = new Set(libraryMatches.flatMap(r => r.windows.map(w => w.job_id)));
  const record = libraryMatches.find(r => r.windows.some(w => w.job_id === selected));
  const part = record?.windows.find(w => w.job_id === selected);
  // The kits the match's other windows taught, read fresh whenever you move to another part.
  const versions = useQuery({ queryKey: ["video-lab-library-versions", record?.id, selected], enabled: !!record, retry: false,
    queryFn: () => Promise.all((record?.windows ?? []).map(async w => {
      const got = await fetch(`${BASE}/jobs/${w.job_id}/library-analytics`, { credentials: "same-origin", cache: "no-store" });
      return got.ok ? await got.json() as LibraryVersion : null;
    })) });
  const taughtKey = part && versions.data ? JSON.stringify(matchKits(versions.data, part.job_id)) : null;
  // Spec 1290: a save in the open part, or a part brought up to date in the background, reads the versions again.
  const refetchVersions = useCallback(() => { void versions.refetch(); }, [versions.refetch]);
  const [openSettings, setOpenSettings] = useState<{ part: string; settings: MatchSettings } | null>(null);
  const settingsSeen = useCallback((part: string, settings: MatchSettings) => setOpenSettings({ part, settings }), []);
  const openSaved = useCallback((s: LibrarySaveState) => { if (s === "saved") refetchVersions(); }, [refetchVersions]);
  const published = useMemo(() => part ? { ownKitIndex: part.own_kit_index, taught: taughtKey ? JSON.parse(taughtKey) as KitPrototype[] : [] } : undefined, [part?.job_id, part?.own_kit_index, taughtKey]);
  const deleted = useCallback((ids: string[]) => {
    const left = (jobs.data ?? []).filter(j => !ids.includes(j.id));
    cache.setQueryData(["video-lab-jobs"], left);
    ids.forEach(id => cache.removeQueries({ queryKey: ["video-lab-job", id] }));
    setSelected(left[0]?.id ?? null);
    void cache.invalidateQueries({ queryKey: ["video-lab-jobs"] });
  }, [cache, jobs.data]);
  // Spec 1470: a question or a moment in another part of the match opens that part here, in the same player.
  const [start, setStart] = useState<{ job: string; at: PartStart } | null>(null);
  const openPart = useCallback((id: string, at: PartStart) => { setStart({ job: id, at }); setSelected(id); }, []);
  const active = job.data;
  const running = active && ["queued", "running"].includes(active.state);
  const error = samples.error || jobs.error || job.error;
  // A part worked out in the background as the open Lab would, for the library's version of it.
  const renderPart = (id: string, partPublished: PartPublished, onState: (state: LibrarySaveState) => void) => { const run = jobs.data?.find(j => j.id === id); return run ? <Workspace job={run} others={jobs.data ?? []}
    sample={samples.data ? samples.data.find(s => s.id === run.sample_id) ?? null : undefined} onQueued={() => undefined} published={partPublished} background onLibraryState={onState} /> : null; };
  return <>
    <AnalysisRequests />
    {jobs.data && samples.data && <PublishMatch jobs={jobs.data} samples={samples.data} renderPart={renderPart} />}
    <VeoAnalysisPicker busy={!!running || !!jobs.data?.some(j=>["queued","running"].includes(j.state))} onQueued={queued} />
    {error && <p role="alert" className="panel p-4 text-warn">{error.message}</p>}
    {!!jobs.data?.length && <nav className="panel space-y-2 p-3" aria-label="Previous runs"><label className="block text-sm">Analysis run<select className="mt-1 block w-full rounded-lg border border-line bg-ink-900 p-2" value={selected ?? ""} onChange={e=>setSelected(e.target.value)}>
        {libraryMatches.length > 0 && <optgroup label="Matches in the library">{libraryMatches.map(r => <option key={r.id} value={r.windows.some(w => w.job_id === selected) ? selected ?? "" : r.windows[0].job_id}>{r.title} · {r.label} · whole match, {r.windows.length} parts</option>)}</optgroup>}
        <optgroup label="Analysis runs">{jobs.data.filter(j => !inLibrary.has(j.id)).map(j=>{const sample=samples.data?.find(s=>s.id===j.sample_id);const name=j.match_title || sample?.label || j.sample_id || "Uncatalogued run";const made=madeAt(j.created_at),view=runView(j);return <option key={j.id} value={j.id}>{name}{made?` · ${made}`:""}{sample?.duration_s?` · ${Math.round(sample.duration_s/60)} min`:""}{view?` · ${view}`:""} · {runLabel(j)}</option>;})}</optgroup></select></label>
      {record && <div role="group" aria-label="Parts of the match" className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="mr-1 text-fg-muted">Part</span>
        {record.windows.map((w, i) => <button key={w.job_id} type="button" aria-pressed={w.job_id === selected} onClick={() => setSelected(w.job_id)}
          className={`rounded-full border px-2.5 py-1 tabular-nums ${w.job_id === selected ? "border-accent bg-accent/15 text-fg" : "border-line text-fg-muted hover:bg-white/5"}`}>{i + 1} · {formatClock(w.offset_s)}–{formatClock(w.offset_s + w.duration_s)}</button>)}
        <span className="text-fg-subtle">Changes you save here (players, teams, boundary, analytics) become the library's version of the match.</span>
      </div>}
      {record && part && versions.data && <PartsRefresh record={record} selected={part.job_id} versions={versions.data} onSaved={refetchVersions}
        settings={openSettings?.part === part.job_id ? openSettings.settings : undefined}
        panoramaOf={id => jobs.data?.find(j => j.id === id)?.summary?.veo_calibration?.panorama_sha256 ?? null}
        canLoad={id => !!jobs.data?.some(j => j.id === id && j.state === "complete")}
        renderPart={renderPart} />}
      {jobs.data.filter(j=>!j.sample_id).map(j=><button key={j.id} className="mr-2 text-xs text-fg-muted" onClick={()=>setSelected(j.id)}>{runLabel(j)}</button>)}
      {selectedRun && <DeleteRun run={selectedRun} runs={jobs.data} name={selectedRun.match_title || samples.data?.find(s=>s.id===selectedRun.sample_id)?.label || `run ${selectedRun.id.slice(0, 8)}`} onDeleted={deleted} />}
    </nav>}
    {active && active.state !== "complete" && <div role="status" className="panel space-y-2 p-4"><p className="text-sm capitalize">{active.state} · {Math.round((active.progress || 0) * 100)}%</p><AnalysisProgress label="Analysis progress" fraction={active.progress || 0} />{active.state === "running" && <LivePlacement job={active} />}{active.error && <p className="text-sm text-warn">{active.error}</p>}
      <div className="flex aspect-[32/9] flex-col items-center justify-center gap-3 rounded-xl bg-black/40 text-fg-muted"><Film size={32} aria-hidden /><p>{running ? "Analysing… you can keep this page open." : "This run did not finish."}</p></div></div>}
    {active?.state === "complete" && <Workspace key={active.id} job={active} others={jobs.data ?? []} sample={samples.data ? samples.data.find(s => s.id === active.sample_id) ?? null : undefined} onQueued={queued}
      start={start?.job === active.id ? start.at : null} onStarted={() => setStart(null)} onOpenPart={openPart}
      published={part && active.id === part.job_id && versions.isFetched ? published : undefined} onLibraryState={part && active.id === part.job_id ? openSaved : undefined}
      onSettings={part && active.id === part.job_id ? settingsSeen : undefined} />}
  </>;
}
