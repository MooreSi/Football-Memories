import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Download, SlidersHorizontal, Sparkles } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { hudlBlocked, hudlRequest, useHudlLibrary, useHudlStatus, hudlAgeGroups } from "../api/hudl";
import { useHelperEnabled } from "../api/hostedPermissions";
import { useVeoLibrary, useVeoStatus, veoRequest } from "../api/veo";
import { TeamBadge } from "../components/TeamBadge";
import { Button } from "../components/ui/Button";
import { fixtureLabel } from "../lib/hudlFixture";
import {
  CARD_SECONDS, type CardSpec, type Crests, H, STATS_SECONDS, THEME_GROUPS, THEMES, type ThemeId, TRANSITIONS, type TransitionStyle, W,
  blobToBase64, crestBugImage, drawCard, matchCard, recordCard, statsCard, stingerCard,
} from "../lib/reelCards";
import { isTrialId, trialLink, type TrialMatch, useTrialMatches } from "../api/analysedMatches";
import { ReelTeamNames } from "../components/reels/ReelTeamNames";
import { TransitionPicker, TransitionPreview } from "../components/reels/ReelTransitions";
import { calledIn, type TeamNames, useTitleTeams } from "../lib/reelTeams";
import { trialFootage } from "../lib/trialFootage";
import { trialStats } from "../lib/trialStats";
import { useReelCrests } from "../lib/useReelCrests";
import { PlayerReelPicker } from "../components/reels/PlayerReelPicker";
import { ReelSourcePicker } from "../components/reels/ReelSourcePicker";
import { EMPTY_SOURCE, type ReelSource } from "../lib/reelSource";
import { hudlTeamStats } from "../lib/hudlTeamStats";
import { matchScore, useScoreCorrections } from "../lib/matchScore";
import { matchGoals } from "../lib/goals";
import { keepingOf, withKeepingRows } from "../lib/keeping";
import { type VeoTeamData, teamSplit } from "../lib/veoTeamSplit";
import { timeLeft } from "../lib/taggedPlayback";
import { useHomeClub } from "../lib/useHomeClub";
import { useVeoCardClubOf } from "../lib/useVeoClub";
import { FILL_CLASS } from "../components/match/statsUi";

export type ReelItem = { match_id: string; moment_ids?: string[]; codes?: string[] };
/** `source: "veo"`: Veo matches, cut by the helper (owner request 2026-11-13); several in one reel since spec 1370. */
/** `picked`: the studio's own footage choice (spec 1360), so "Change footage" reopens it as it was. */
export type ReelSelection = { items: ReelItem[]; name?: string; per_match?: boolean; source?: "veo"; picked?: ReelSource };
const KEY = "fm.reel.selection";

const TRANSITION_KEY = "fm.reel.transition";
function storedTransition(): TransitionStyle {
  try {
    const saved = localStorage.getItem(TRANSITION_KEY);
    return TRANSITIONS.find((t) => t.id === saved)?.id ?? "cut";
  } catch { return "cut"; }
}

function storedSelection(): ReelSelection | null {
  try { return JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch { return null; }
}

/** Live, looping preview of one card. */
function CardPreview({ card, theme, crests }: { card: CardSpec; theme: ThemeId; crests: Crests }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let ctx: CanvasRenderingContext2D | null = null;
    try { ctx = canvas.getContext("2d"); } catch { ctx = null; }
    if (!ctx) return;
    const seconds = CARD_SECONDS[card.kind] + 0.8;
    const start = performance.now();
    let frame = 0;
    const tick = () => {
      const t = ((performance.now() - start) / 1000) % seconds / CARD_SECONDS[card.kind];
      drawCard(ctx, card, theme, Math.min(1, t) * 0.999, crests);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [card, theme, crests]);
  return <canvas ref={ref} width={W} height={H} role="img" aria-label={`${card.title} title card preview`} className="aspect-video w-full rounded-xl border border-white/10 bg-black" />;
}

function ThemePicker({ label, value, onChange }: { label: string; value: ThemeId; onChange: (t: ThemeId) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-xs text-fg-muted">{label}</legend>
      {THEME_GROUPS.map((g) => (
        <div key={g.id} className="mb-2">
          <p className="mb-1 text-[11px] uppercase tracking-wider text-fg-muted">{g.label}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {THEMES.filter((t) => t.group === g.id).map((t) => (
              <label key={t.id} title={t.blurb} className={`theme-swatch theme-${t.id} cursor-pointer rounded-xl border p-2.5 text-xs ${value === t.id ? "border-accent ring-1 ring-accent/60" : "border-white/10 hover:border-white/30"}`}>
                <input type="radio" name={label} className="sr-only" checked={value === t.id} onChange={() => onChange(t.id)} aria-label={t.label} />
                <span className="block font-semibold text-white">{t.label}</span>
                <span className="block text-[11px] text-white/70">{t.blurb}</span>
              </label>
            ))}
          </div>
        </div>
      ))}
    </fieldset>
  );
}

/** Spec 1340: the club crest above an opening or closing title. */
function CrestToggle({ card, club, checked, onChange }: { card: "opening" | "closing"; club: string | null; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <div className="space-y-1">
      <label className="flex items-center justify-between gap-3 text-sm">
        <span className="flex items-center gap-2">Show our crest
          {club && <TeamBadge name={club} size="sm" />}</span>
        <input type="checkbox" checked={checked} disabled={!club} onChange={(e) => onChange(e.target.checked)} aria-label={`Show our crest on the ${card} card`} />
      </label>
      {!club && <p className="text-xs text-fg-muted">Set your club in <Link to="/settings/connections" className="text-accent underline">Settings → Connections</Link> to add its crest.</p>}
      {club && card === "opening" && <p className="text-xs text-fg-subtle">Wrong or missing crest? Add your own in <Link to="/settings/connections" className="text-accent underline">Settings</Link>.</p>}
    </div>
  );
}

/** Spec 1350: the club crest in the top-right corner of every moment, like a TV channel's logo. */
function FootageCrest({ club, checked, onChange, skipped }: { club: string | null; checked: boolean; onChange: (on: boolean) => void; skipped: boolean }) {
  return (
    <div className="tile space-y-2 p-4">
      <label className="flex items-center justify-between gap-3 text-sm font-semibold">
        <span className="flex items-center gap-2">Crest on the footage
          {club && <TeamBadge name={club} size="sm" />}</span>
        <input type="checkbox" checked={checked} disabled={!club} onChange={(e) => onChange(e.target.checked)} aria-label="Show our crest in the corner of the footage" />
      </label>
      <p className="text-xs text-fg-muted">{club ? "Top right over every moment, like a TV channel's logo. Title cards stay clean."
        : <>Set your club in <Link to="/settings/connections" className="text-accent underline">Settings → Connections</Link> to add its crest.</>}</p>
      {skipped && <p role="status" className="text-xs text-warn">The last reel was made without the corner crest: update the desktop helper to add it.</p>}
    </div>
  );
}

/** Spec 190: build a highlight reel from Hudl moments, with animated opening, match and closing cards.
 *  Spec 1360: in the top bar; with nothing chosen (or on "Change footage") it opens its own
 *  footage picker: matches, players and kinds of moment, several of each. */
export function ReelStudioPage() {
  const location = useLocation();
  const [selection, setSelection] = useState<ReelSelection | null>(() => (location.state as ReelSelection | null) ?? storedSelection());
  const [picking, setPickingNow] = useState(false);
  const [round, setRound] = useState(0);
  // The picker and the studio are long pages: each opens at its top.
  const toTop = () => { if (!navigator.userAgent.includes("jsdom")) window.scrollTo({ top: 0 }); };
  const setPicking = (on: boolean) => { setPickingNow(on); toTop(); };
  // Another page may open the studio with a selection while it is already open.
  const arrived = location.state as ReelSelection | null;
  useEffect(() => { if (arrived?.items?.length) { setSelection(arrived); setPicking(false); setRound((n) => n + 1); } }, [location.key]);
  useEffect(() => { if (selection?.items?.length) sessionStorage.setItem(KEY, JSON.stringify(selection)); }, [selection]);
  if (picking || !selection?.items?.length) {
    const initial = selection?.picked ?? (selection?.items?.length
      ? { ...EMPTY_SOURCE, matches: selection.items.map((i) => i.match_id), footage: selection.source === "veo" ? "veo" as const : "hudl" as const } : EMPTY_SOURCE);
    return <div className="space-y-6">
      <header>
        <p className="screen-eyebrow">HIGHLIGHT REEL STUDIO</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">Choose the footage</h1>
        <p className="mt-1 text-sm text-fg-muted">Choose moments first: tick matches, pick players and kinds of moment, then untick anything you do not want.
          {" "}<Link to="/clips" className="text-accent hover:underline">Or pick moments in Clips</Link>.</p>
      </header>
      <LastReelFailure />
      <ReelSourcePicker initial={initial} onCancel={selection?.items?.length ? () => setPicking(false) : undefined}
        onPick={(footage) => { setSelection(footage); setPicking(false); setRound((n) => n + 1); }} />
      {/* Spec 1310's shortcut stays: one player's moments from the last games they played. */}
      <PlayerReelPicker />
    </div>;
  }
  return <Studio key={round} selection={selection} onChangeFootage={() => setPicking(true)} />;
}

/** Owner report 2026-12-16: a reel that failed while nobody watched (or was cut short by a
 * helper restart) said nothing; the helper keeps its last reel failure until the next reel. */
function LastReelFailure() {
  const status = useHudlStatus();
  if (status.data?.state !== "error" || status.data.failed_kind !== "reel") return null;
  return <p role="alert" className="panel p-4 text-sm text-danger">{status.data.message}</p>;
}

function Studio({ selection, onChangeFootage }: { selection: ReelSelection; onChangeFootage: () => void }) {
  const isVeo = selection.source === "veo";
  const hudlLibrary = useHudlLibrary();
  const veoLibrary = useVeoLibrary();
  const library = isVeo ? veoLibrary : hudlLibrary;
  const hudlStatus = useHudlStatus();
  const veoStatus = useVeoStatus();
  const status = isVeo ? veoStatus : hudlStatus;
  const qc = useQueryClient();
  // The team is named per source: Veo's name for the owner's club may differ from Hudl's.
  const hudlClub = useHomeClub();
  const veoClubOf = useVeoCardClubOf();
  const teamsOf = useTitleTeams();
  // Spec 1850: a match the app analysed is footage too, cut from its Veo match.
  const trials = useTrialMatches(isVeo);
  const trialOf = (id: string): TrialMatch | undefined => isTrialId(id) ? trials.data?.find((t) => t.id === id) : undefined;
  const blocked = isVeo ? Boolean(veoStatus.data?.busy) : hudlBlocked(hudlStatus.data);
  const ageOf = (m: { age_group?: string; age_groups?: string[] }) => isVeo
    ? (m.age_group && m.age_group !== "Unclassified" ? m.age_group : undefined) : hudlAgeGroups(m as Parameters<typeof hudlAgeGroups>[0])[0];
  const rows = selection.items.map((item) => {
    const trial = trialOf(item.match_id);
    const match = ((trial ? [trial] : library.data) as { id: string; title: string; season_label?: string; age_group?: string; age_groups?: string[];
      moments?: { id: string; category: string; time_s: number; duration_s: number }[]; score?: { ours: number; theirs: number } | null; team_data?: VeoTeamData | null;
      team_moments?: { id: string; category: string; time_s: number; duration_s: number }[] }[] | undefined)?.find((m) => m.id === item.match_id);
    // Owner report 2026-11-20: a Veo match page also offers Veo's team events; a reel of
    // those showed 0 moments when only Veo's own highlights were looked at here.
    const pool = trial ? trialFootage(trial) : [...(match?.moments ?? []), ...(isVeo ? match?.team_moments ?? [] : [])].sort((a, b) => a.time_s - b.time_s);
    const moments = pool.filter((m) => item.moment_ids?.length ? item.moment_ids.includes(m.id) : item.codes?.includes(m.category));
    return { item, match, trial, moments };
  });
  // Spec 1850 (owner request 2026-12-27): a Veo match's own name says who is at home and which side is ours.
  const [teamNames, setTeamNames] = useState<TeamNames>({});
  const called = calledIn(teamNames);
  const teams = rows.map((r) => isVeo ? teamsOf(r.match as { id: string; title: string; team?: unknown } | undefined) : null);
  const ourTeam = isVeo ? (teams[0] ? teams[0][teams[0].ours] : veoClubOf(rows[0]?.match as { title: string; team?: unknown } | undefined)) : hudlClub;
  const club = ourTeam && called(ourTeam);
  const totalMoments = rows.reduce((n, r) => n + r.moments.length, 0);
  const seasons = [...new Set(rows.map((r) => r.match?.season_label).filter(Boolean))];
  const [edited, setName] = useState<string | null>(null);
  /** "Racing Club Warwick vs. Stratford Town", in the names given here. */
  function labelOf(i: number) {
    const t = teams[i], title = rows[i].match!.title;
    if (t) return `${called(t.home)} vs. ${called(t.away)}`;
    const plain = matchCard(title, ourTeam);
    return plain.away ? `${plain.home === ourTeam ? called(plain.home!) : plain.home} vs. ${called(plain.away)}` : fixtureLabel(title, club, "");
  }
  // Derived until edited, so the club and library can load first.
  const name = edited ?? (selection.name || (rows.length === 1 && rows[0].match ? labelOf(0) : "Highlights"));
  // Spec 200: one file per match, each opened by its match card (no opening card).
  const [separate, setSeparate] = useState(Boolean(selection.per_match) && !isVeo);
  const [openingOn, setOpening] = useState(true);
  const opening = openingOn && !separate;
  const [openingTitle, setOpeningTitle] = useState<string | null>(null);
  const [subtitle, setSubtitle] = useState<string | null>(null);
  const [openingTheme, setOpeningTheme] = useState<ThemeId>("floodlights");
  const [perMatch, setPerMatch] = useState(true);
  const [matchTheme, setMatchTheme] = useState<ThemeId>("kickoff");
  const [closing, setClosing] = useState(true);
  const [closingText, setClosingText] = useState("Thanks for watching");
  const [closingTheme, setClosingTheme] = useState<ThemeId>("gold");
  const [preview, setPreview] = useState(0);
  // Spec 1340 (owner request 2026-12-16): the club crest above the opening and closing
  // titles; on by default once the club is known.
  const [openingCrestOn, setOpeningCrest] = useState<boolean | null>(null);
  const [closingCrestOn, setClosingCrest] = useState<boolean | null>(null);
  const openingCrest = Boolean(club) && (openingCrestOn ?? true);
  const closingCrest = Boolean(club) && (closingCrestOn ?? true);
  // Spec 1350 (owner request 2026-12-16): the crest over the footage, on by default too.
  const [footageCrestOn, setFootageCrest] = useState<boolean | null>(null);
  const footageCrest = Boolean(club) && (footageCrestOn ?? true);
  const [crestSkipped, setCrestSkipped] = useState(false);
  // Spec 1310 (owner request 2026-12-15): broadcast transitions. The last choice is
  // remembered in this browser; a straight cut (as before) until one is picked.
  const [transition, setChosenTransition] = useState<TransitionStyle>(storedTransition);
  const setTransition = (t: TransitionStyle) => {
    setChosenTransition(t);
    try { localStorage.setItem(TRANSITION_KEY, t); } catch { /* private mode: not remembered */ }
  };
  const [phase, setPhase] = useState("");
  // Owner request 2026-11-15: the score on the match card, and a team stats card after
  // each match's moments, on screen for as long as the owner picks.
  const corrections = useScoreCorrections();
  const [showScore, setShowScore] = useState(true);
  const [statsOn, setStatsOn] = useState(false);
  const [statsSeconds, setStatsSeconds] = useState(CARD_SECONDS.stats);
  const scoreOf = (m: NonNullable<(typeof rows)[number]["match"]>) => isVeo ? m.score ?? null
    : matchScore({ ...m, moments: m.moments ?? [] } as Parameters<typeof matchScore>[0], ourTeam, corrections.data);
  const statRows = rows.map((r, i) => {
    const own = !r.match ? [] : r.trial ? trialStats(r.trial).rows : isVeo ? withKeepingRows(teamSplit(r.match.team_data), keepingOf(matchGoals({ source: "veo", team_data: r.match.team_data }, null))) : hudlTeamStats(r.match.moments ?? [], ourTeam);
    return teams[i]?.ours === "away" ? own.map((row) => ({ ...row, own: row.opponent, opponent: row.own })) : own;
  });

  const defaultSubtitle = [seasons.join(" & "), `${rows.length} ${rows.length === 1 ? "match" : "matches"}`, `${totalMoments} ${totalMoments === 1 ? "moment" : "moments"}`].filter(Boolean).join(" · ");
  const openingCard: CardSpec = { kind: "opening", title: openingTitle ?? name, subtitle: subtitle ?? defaultSubtitle, ...(openingCrest && club ? { crest: club } : {}) };
  // Spec 1370: a reel of several Veo matches names each match's own club (they may differ).
  const clubFor = (m: NonNullable<(typeof rows)[number]["match"]>) => isVeo ? veoClubOf(m as { title: string; team?: unknown }) : ourTeam;
  const plainCards: CardSpec[] = rows.map((r, i) => r.match ? matchCard(r.match.title, clubFor(r.match), { age: ageOf(r.match), moments: r.moments.length,
    score: showScore ? scoreOf(r.match) : null, teams: teams[i] }) : { kind: "match" as const, title: r.item.match_id });
  // The names given here, on every card.
  const matchCards = plainCards.map((c) => c.home && c.away ? { ...c, home: called(c.home), away: called(c.away), title: `${called(c.home)} v ${called(c.away)}` } : c);
  const statsCards = rows.map((_, i) => statsOn && statRows[i].length ? statsCard(matchCards[i], statRows[i]) : null);
  const anyStats = statRows.some((r) => r.length > 0);
  const closingCard: CardSpec = { kind: "closing", title: closingText || " ", subtitle: club || undefined, ...(closingCrest && club ? { crest: club } : {}) };
  const stinger = stingerCard(club);
  const cards = useMemo((): ({ card: CardSpec; theme: ThemeId; label: string; joins?: undefined } | { card?: undefined; theme?: undefined; label: string; joins: TransitionStyle })[] => [
    ...(opening ? [{ card: openingCard, theme: openingTheme, label: "Opening" }] : []),
    ...(perMatch ? matchCards.map((c, i) => ({ card: c, theme: matchTheme, label: `Match ${i + 1}` })) : []),
    ...statsCards.flatMap((c, i) => c ? [{ card: c, theme: matchTheme, label: `Stats ${i + 1}` }] : []),
    ...(closing ? [{ card: closingCard, theme: closingTheme, label: "Closing" }] : []),
    ...(transition !== "cut" ? [{ label: "Transition", joins: transition }] : []),
  ], [opening, perMatch, closing, openingCard.title, openingCard.subtitle, openingTheme, matchTheme, closingTheme, closingText, club, library.data, trials.data, teamNames, showScore, statsOn, corrections.data, transition, openingCrest, closingCrest]);
  const shown = cards[Math.min(preview, cards.length - 1)];

  const { crests, source: crestSource } = useReelCrests([...plainCards.flatMap((c) => [c.home, c.away]), ourTeam].filter((n): n is string => Boolean(n)), teamNames);
  const badge = (shown: string) => crestSource(shown);

  // Spec 1850: a hosted library with only Veo confirmed reaches the helper's Veo routes alone.
  const hudlHelper = useHelperEnabled("hudl");
  const sendCard = (data: string) => hudlHelper || !isVeo ? hudlRequest<{ card_id: string }>("/reel/cards", { data }) : veoRequest<{ card_id: string }>("/reel/cards", { data });

  const make = useMutation({
    mutationFn: async () => {
      const upload = async (card: CardSpec, theme: ThemeId, seconds?: number) => {
        const blob = await recordCard(card, theme, crests, ...(seconds ? [seconds] as const : []));
        return (await sendCard(await blobToBase64(blob))).card_id;
      };
      const withStinger = transition === "stinger";
      const count = (opening ? 1 : 0) + (perMatch ? rows.length : 0) + statsCards.filter(Boolean).length + (closing ? 1 : 0) + (withStinger ? 1 : 0);
      let n = 0;
      // Spec 2100: a card fades from and to black only where nothing joins it: at the reel's own start and end, or on straight cuts.
      const joined = (before: boolean, after: boolean) => transition === "cut" ? {} : { joined: { before, after } };
      const step = () => setPhase(`Recording title card ${++n} of ${count}…`);
      if (opening) step();
      const openingId = opening ? await upload({ ...openingCard, ...joined(false, true) }, openingTheme) : null;
      const ids: (string | null)[] = [];
      for (const [i, card] of matchCards.entries()) { if (perMatch) { step(); ids.push(await upload({ ...card, ...joined(!separate && (opening || i > 0), true) }, matchTheme)); } else ids.push(null); }
      const statsIds: (string | null)[] = [];
      for (const [i, card] of statsCards.entries()) { if (card) { step(); statsIds.push(await upload({ ...card, ...joined(true, closing || (!separate && i < rows.length - 1)) }, matchTheme, statsSeconds)); } else statsIds.push(null); }
      if (closing) step();
      const closingId = closing ? await upload({ ...closingCard, ...joined(true, false) }, closingTheme) : null;
      if (withStinger) step();
      const stingerId = withStinger ? await upload(stinger, matchTheme) : null;
      // A straight cut sends nothing, so a helper from before spec 1310 still takes the reel.
      const joins = transition === "cut" ? {} : { transition: { style: transition, stinger_card: stingerId } };
      // A helper from before spec 1350 refuses the crest image: the reel is made without it.
      let bugId: string | null = null;
      setCrestSkipped(false);
      if (footageCrest && club) {
        setPhase("Preparing the crest for the footage…");
        try {
          const png = await crestBugImage(club, crests[club]);
          bugId = (await sendCard(await blobToBase64(png))).card_id;
        } catch { setCrestSkipped(true); }
      }
      const bug = bugId ? { bug_card: bugId } : {};
      // Spec 1850: Veo has never heard of the app's own moments, so those say where they are.
      const footageOf = (r: (typeof rows)[number]) => r.trial
        ? { match_id: r.trial.record.veo_match_id, moment_ids: [], clips: r.moments.map(({ id, category, time_s, duration_s }) => ({ id, category: category.slice(0, 120), time_s, duration_s })) }
        : { match_id: r.item.match_id, moment_ids: r.moments.map((m) => m.id) };
      if (isVeo && rows.length > 1) {
        // Spec 1370: several Veo matches in one reel, each with its own cards.
        setPhase("Cutting the highlights and assembling the reel…");
        await veoRequest("/action", { action: "reel", name, opening_card: openingId, closing_card: closingId,
          matches: rows.map((r, i) => ({ ...footageOf(r),
            ...(ids[i] ? { match_card: ids[i] } : {}), ...(statsIds[i] ? { stats_card: statsIds[i] } : {}) })), ...joins, ...bug });
        return;
      }
      if (isVeo) {
        setPhase("Cutting the highlights and assembling the reel…");
        await veoRequest("/action", { action: "reel", ...footageOf(rows[0]), name,
          match_label: rows[0].match ? labelOf(0) : undefined,
          opening_card: openingId, match_card: ids[0] ?? null, closing_card: closingId, ...(statsIds[0] ? { stats_card: statsIds[0] } : {}), ...joins, ...bug });
        return;
      }
      setPhase("Fetching moments and assembling the reel…");
      await hudlRequest("/account/batch", {
        items: selection.items.map((item, i) => ({ ...item, ...(ids[i] ? { card_id: ids[i] } : {}), ...(statsIds[i] ? { stats_card_id: statsIds[i] } : {}) })),
        combined: true,
        reel: { name, opening_card: openingId, closing_card: closingId, ...(separate ? { per_match: true } : {}), ...joins, ...bug },
      });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: [isVeo ? "veo-account" : "hudl-account"] }),
    onError: () => setPhase(""),
  });

  const hudlProgress = isVeo ? undefined : hudlStatus.data?.progress;
  const veoProgress = isVeo && veoStatus.data?.busy ? veoStatus.data.progress : undefined;
  const progress = hudlProgress ?? (veoProgress ? { step: 1, steps: 1, label: veoStatus.data!.message, fraction: veoProgress.fraction, eta_s: null } : undefined);
  const finishedUrl = isVeo
    ? (veoStatus.data?.state === "done" && make.isSuccess && veoStatus.data.filename?.startsWith("reels/") ? (hudlHelper ? veoStatus.data.download_url : veoStatus.data.download_url?.replace("/files/", "/veo/files/")) : undefined)
    : (hudlStatus.data?.state === "done" && hudlStatus.data.download_kind === "reel" ? hudlStatus.data.download_url : undefined);
  const finished = Boolean(finishedUrl);
  const savedMany = separate && make.isSuccess && hudlStatus.data?.state === "done" && !hudlStatus.data.busy && !hudlStatus.data.match_id;
  const makeLabel = separate ? `Make ${rows.length} highlight ${rows.length === 1 ? "reel" : "reels"}` : "Make highlight reel";

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1 basis-72">
          <span className="flex flex-wrap items-center gap-4 text-sm">
            {isVeo && !selection.picked && rows.length === 1 ? <Link to={isTrialId(rows[0].item.match_id) ? trialLink(rows[0].item.match_id) : `/veo/${encodeURIComponent(rows[0].item.match_id)}`} className="text-fg-muted hover:text-fg">← {isTrialId(rows[0].item.match_id) ? "Match" : "Veo match"}</Link>
              : !isVeo && <Link to="/clips" className="text-fg-muted hover:text-fg">← Clips</Link>}
            <Button variant="subtle" onClick={onChangeFootage} disabled={make.isPending}><SlidersHorizontal size={14} aria-hidden /> Change footage</Button></span>
          <p className="screen-eyebrow mt-3">HIGHLIGHT REEL STUDIO</p>
          <input aria-label="Reel name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)}
            className="mt-1 block w-full max-w-2xl bg-transparent text-3xl font-semibold tracking-tight outline-none focus:ring-1 focus:ring-accent/50" />
          <p className="mt-1 text-sm text-fg-muted">{totalMoments} {totalMoments === 1 ? "moment" : "moments"} from {rows.length} {rows.length === 1 ? "match" : "matches"} · encoded at the best source quality</p>
          {totalMoments > 150 && !separate && <p className="mt-1 text-sm text-warn">That is a long reel. Pick a player or code, or tick the moments you want, for a shorter one.</p>}
        </div>
        <Button variant="primary" disabled={make.isPending || blocked || totalMoments === 0} onClick={() => make.mutate()}>
          <Sparkles size={16} aria-hidden /> {makeLabel}
        </Button>
      </header>

      {!isVeo && !make.isPending && !phase && !progress && <LastReelFailure />}

      {(make.isPending || phase || progress || finished || savedMany || make.isError) && (
        <section aria-label="Reel progress" className="panel space-y-2 p-4">
          {make.isError && <p role="alert" className="text-sm text-danger">{make.error.message}</p>}
          {phase && !progress && !finished && !savedMany && <p role="status" className="text-sm">{phase}</p>}
          {progress && <>
            <div className="flex flex-wrap justify-between gap-2 text-sm"><span>Step {progress.step} of {progress.steps}: {progress.label}</span><span className="text-fg-muted">{Math.round(progress.fraction * 100)}% · {timeLeft(progress.eta_s)}</span></div>
            <div className="h-2 overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full ${FILL_CLASS} transition-[width]`} style={{ width: `${Math.max(2, progress.fraction * 100)}%` }} /></div>
          </>}
          {status.data?.state === "error" && phase && <p role="alert" className="text-sm text-danger">{status.data.message}</p>}
          {finished && <div className="flex flex-wrap items-center gap-3"><p className="text-sm text-ok">{status.data!.message}</p>
            <a href={finishedUrl ?? undefined} className="inline-flex h-9 items-center gap-2 rounded-full bg-gradient-to-r from-[#2563eb] to-accent-strong px-4 text-sm font-semibold text-white"><Download size={14} aria-hidden /> Save reel</a>
            <Link to="/downloaded" className="text-sm text-accent underline">All downloads</Link></div>}
          {savedMany && !finished && <div className="flex flex-wrap items-center gap-3"><p role="status" className="text-sm text-ok">{status.data!.message}</p>
            <Link to="/downloaded" className="text-sm text-accent underline">See them in Downloaded</Link></div>}
        </section>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section aria-label="Card preview" className="space-y-3">
          {shown?.joins ? <TransitionPreview style={shown.joins} name={stinger.title} crest={stinger.home ? crests[stinger.home] : null} /> : shown?.card ? <CardPreview card={shown.card} theme={shown.theme} crests={crests} /> : <div className="panel grid aspect-video place-items-center text-sm text-fg-muted">No title cards: the reel is moments only.</div>}
          <div role="tablist" aria-label="Cards" className="flex flex-wrap gap-1.5">
            {cards.map((c, i) => (
              <button key={`${c.label}-${i}`} role="tab" aria-selected={c === shown} type="button" onClick={() => setPreview(i)}
                className={`rounded-full px-3 py-1.5 text-xs ${c === shown ? "bg-accent/20 text-fg ring-1 ring-accent/50" : "bg-white/5 text-fg-muted hover:text-fg"}`}>{c.label}</button>
            ))}
          </div>
          <ol aria-label="Matches in this reel" className="space-y-2">
            {rows.map((r, i) => (
              <li key={r.item.match_id} className="tile flex items-center gap-3 p-3">
                <span className="w-5 text-right text-xs text-fg-subtle tabular-nums">{i + 1}</span>
                {matchCards[i].away && <span className="flex -space-x-2"><TeamBadge name={badge(matchCards[i].home!)} size="sm" /><TeamBadge name={badge(matchCards[i].away!)} size="sm" tone="away" /></span>}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{matchCards[i].title}</span>
                  <span className="block truncate text-xs text-fg-subtle">{[matchCards[i].date, `${r.moments.length} ${r.moments.length === 1 ? "moment" : "moments"}`, r.trial && "App analytics"].filter(Boolean).join(" · ")}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <aside className="space-y-4">
          {!isVeo && <fieldset className="tile space-y-2 p-4">
            <legend className="sr-only">Save as</legend>
            <p className="text-sm font-semibold">Save as</p>
            <div className="grid grid-cols-2 gap-2">
              {([[false, "One reel", "Every match in one file"], [true, "One reel per match", "A file for each match"]] as const).map(([value, label, hint]) => (
                <label key={label} className={`cursor-pointer rounded-xl border p-2.5 text-xs ${separate === value ? "border-accent ring-1 ring-accent/60" : "border-white/10 hover:border-white/30"}`}>
                  <input type="radio" name="reel-output" className="sr-only" checked={separate === value} onChange={() => { setSeparate(value); setPreview(0); }} aria-label={label} />
                  <span className="block font-semibold text-fg">{label}</span>
                  <span className="block text-[11px] text-fg-muted">{hint}</span>
                </label>
              ))}
            </div>
            {separate && <p className="text-xs text-fg-muted">Each file starts with its match card and ends with the closing card.</p>}
          </fieldset>}
          <ReelTeamNames matches={plainCards.filter((c) => c.away)} names={teamNames} badge={(team) => badge(called(team))} onName={(team, name) => setTeamNames((all) => ({ ...all, [team]: name }))} />
          <TransitionPicker value={transition} onChange={(t) => { setTransition(t); const at = cards.findIndex((c) => c.label === "Transition"); setPreview(t === "cut" ? 0 : at >= 0 ? at : cards.length); }} />
          <FootageCrest club={club && badge(club)} checked={footageCrest} onChange={setFootageCrest} skipped={crestSkipped} />
          {isVeo && rows[0].match && !ourTeam && <p role="note" aria-label="Veo team name" className="rounded-xl border border-warn/30 bg-warn/5 p-4 text-xs text-fg-muted">
            This match's name does not say who played, so the cards cannot name your team. Add your team's Veo name in
            {" "}<Link to="/settings/connections" className="text-accent underline">Settings → Connections → Veo</Link>.</p>}
          {isVeo && <p className="tile p-4 text-xs text-fg-muted">The desktop helper cuts these Veo highlights from the full match if it is saved on this computer; otherwise it reads only the parts of the match the highlights need from Veo.</p>}
          {!separate && <div className="tile space-y-3 p-4">
            <label className="flex items-center justify-between text-sm font-semibold">Opening card
              <input type="checkbox" checked={opening} onChange={(e) => setOpening(e.target.checked)} aria-label="Opening card" /></label>
            {opening && <>
              <input className="field" aria-label="Opening title" value={openingTitle ?? name} onChange={(e) => setOpeningTitle(e.target.value)} maxLength={80} />
              <input className="field" aria-label="Opening subtitle" value={subtitle ?? defaultSubtitle} onChange={(e) => setSubtitle(e.target.value)} maxLength={120} />
              <CrestToggle card="opening" club={club && badge(club)} checked={openingCrest} onChange={(v) => { setOpeningCrest(v); setPreview(0); }} />
              <ThemePicker label="Opening style" value={openingTheme} onChange={(t) => { setOpeningTheme(t); setPreview(0); }} />
            </>}
          </div>}
          <div className="tile space-y-3 p-4">
            <label className="flex items-center justify-between text-sm font-semibold">Title card before each match
              <input type="checkbox" checked={perMatch} onChange={(e) => setPerMatch(e.target.checked)} aria-label="Title card before each match" /></label>
            <p className="text-xs text-fg-muted">Filled in automatically: both crests, the opponent, the date (UK format), age group, venue and moment count.</p>
            {perMatch && <label className="flex items-center justify-between text-sm">Show the score
              <input type="checkbox" checked={showScore} onChange={(e) => setShowScore(e.target.checked)} aria-label="Show the score" /></label>}
            {perMatch && <ThemePicker label="Match card style" value={matchTheme} onChange={(t) => { setMatchTheme(t); setPreview(opening ? 1 : 0); }} />}
          </div>
          <div className="tile space-y-3 p-4">
            <label className="flex items-center justify-between text-sm font-semibold">Team stats card
              <input type="checkbox" checked={statsOn} disabled={!anyStats} onChange={(e) => setStatsOn(e.target.checked)} aria-label="Team stats card" /></label>
            <p className="text-xs text-fg-muted">{anyStats ? "Us v them after each match's moments: goals, attempts, corners and more." : "None of these matches has team stats (Veo team data, or Hudl tags that name a side)."}</p>
            {statsOn && <label className="block text-xs text-fg-muted">Show the team stats for
              <select className="field mt-1" aria-label="Show the team stats for" value={statsSeconds} onChange={(e) => setStatsSeconds(Number(e.target.value))}>
                {STATS_SECONDS.map((n) => <option key={n} value={n}>{n} seconds</option>)}
              </select></label>}
          </div>
          <div className="tile space-y-3 p-4">
            <label className="flex items-center justify-between text-sm font-semibold">Closing card
              <input type="checkbox" checked={closing} onChange={(e) => setClosing(e.target.checked)} aria-label="Closing card" /></label>
            {closing && <>
              <input className="field" aria-label="Closing text" value={closingText} onChange={(e) => setClosingText(e.target.value)} maxLength={80} />
              <CrestToggle card="closing" club={club && badge(club)} checked={closingCrest} onChange={(v) => { setClosingCrest(v); setPreview(cards.findIndex((c) => c.label === "Closing")); }} />
              <ThemePicker label="Closing style" value={closingTheme} onChange={(t) => { setClosingTheme(t); setPreview(cards.findIndex((c) => c.label === "Closing")); }} />
            </>}
          </div>
          <p className="text-xs text-fg-subtle">Cards are animated in this browser, recorded, and joined to the moments by the desktop helper. Keep this tab open while the cards record (a few seconds each).</p>
        </aside>
      </div>
    </div>
  );
}
