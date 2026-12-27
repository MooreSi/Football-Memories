import { ArrowRight, Check, Film, ListChecks, Search, UsersRound } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { type HudlMatch, hudlAgeGroups, useHudlLibrary } from "../../api/hudl";
import { isTrialId, type TrialMatch, useTrialMatches } from "../../api/analysedMatches";
import { type VeoMatch, useVeoLibrary, veoExpired } from "../../api/veo";
import { useGoalEntries } from "../../lib/goals";
import { fixtureLabel, latestFirst } from "../../lib/hudlFixture";
import {
  type KindChoice, type ReelSource, VEO_MATCH_LIMIT, anyChoice, clock, leftOutKey, matchDate, sourceGroups, sourceItems, sourceKinds, sourceName, sourcePlayers,
} from "../../lib/reelSource";
import { ALL_TAGGED } from "../../lib/playerReel";
import { useHomeClub } from "../../lib/useHomeClub";
import { fromVeo, trialFootage } from "../../lib/trialFootage";
import { Button } from "../ui/Button";

export type PickedFootage = { items: { match_id: string; moment_ids: string[] }[]; name: string; picked: ReelSource; source?: "veo" };

/** Spec 1370: a Veo match in the picker's shape. Its team events are footage like its highlights,
 *  as on its match page; Veo matches name no players. */
function veoAsMatch(m: VeoMatch): HudlMatch {
  return { id: m.id, title: m.title, age_group: m.age_group, age_groups: m.age_groups, capture_key: "", season_label: m.season_label,
    moments: [...(m.moments ?? []), ...(m.team_moments ?? [])].map(({ id, category, time_s, duration_s }) => ({ id, category, time_s, duration_s })) };
}

/** Spec 1850 (owner request 2026-12-27): the same match as the app analysed it, cut from the same Veo video. */
function trialAsMatch(t: TrialMatch): HudlMatch {
  return { id: t.id, title: t.title, age_group: t.age_group, age_groups: t.age_groups, capture_key: "", season_label: t.season_label, moments: trialFootage(t) };
}

/** "4 min", "1 h 05 min". */
const runningTime = (seconds: number) => {
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")} min`;
};
const toggle = (list: string[], value: string) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

function Step({ n, title, hint, icon, children, label }: { n: number; title: string; hint: string; icon: ReactNode; children: ReactNode; label: string }) {
  return (
    <fieldset aria-label={label} className="panel space-y-3 p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent/15 text-sm font-semibold text-accent tabular-nums">{n}</span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-base font-semibold">{icon}{title}</p>
          <p className="text-xs text-fg-muted">{hint}</p>
        </div>
      </div>
      {children}
    </fieldset>
  );
}

const FEW = 16;

/** Chips for any number of choices: the most used first; a search once there are many. */
function Chips({ name, choices, picked, all, onToggle, onAll }: { name: string; choices: KindChoice[]; picked: string[]; all: string; onToggle: (key: string) => void; onAll: () => void }) {
  const [query, setQuery] = useState("");
  const [more, setMore] = useState(false);
  const chip = (on: boolean) => `inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition ${on ? "border-accent bg-accent/15 text-fg" : "border-white/10 text-fg-muted hover:border-white/30 hover:text-fg"}`;
  const q = query.trim().toLowerCase();
  const found = choices.filter((c) => !q || c.label.toLowerCase().includes(q));
  // Picked ones always show, so they can be unpicked.
  const shown = more || q ? found : [...found.filter((c) => picked.includes(c.key)), ...found.filter((c) => !picked.includes(c.key)).slice(0, FEW)];
  return (
    <div className="space-y-2">
      {choices.length > FEW && <label className="relative block max-w-xs">
        <span className="sr-only">Find {name}</span>
        <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-fg-subtle" aria-hidden />
        <input className="field w-full pl-8" placeholder={`Find ${name}`} value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>}
      <div className="flex flex-wrap gap-1.5">
        <button type="button" aria-pressed={!picked.length} onClick={onAll} className={chip(!picked.length)}>{!picked.length && <Check size={12} aria-hidden />}{all}</button>
        {shown.map((c) => {
          const on = picked.includes(c.key);
          return <button key={c.key} type="button" aria-pressed={on} onClick={() => onToggle(c.key)} className={chip(on)}>
            {on && <Check size={12} aria-hidden />}{c.label}<span className="text-fg-subtle tabular-nums">{c.count}</span></button>;
        })}
        {!q && found.length > shown.length && <button type="button" className="px-2 text-xs text-accent hover:underline" onClick={() => setMore(true)}>All {found.length}</button>}
        {more && !q && found.length > FEW && <button type="button" className="px-2 text-xs text-fg-muted hover:text-fg" onClick={() => setMore(false)}>Fewer</button>}
      </div>
      {q && !found.length && <p className="text-xs text-fg-muted">None called that.</p>}
    </div>
  );
}

/** Spec 1360 (owner request 2026-12-17): choose a reel's footage in the studio itself. */
export function ReelSourcePicker({ initial, onPick, onCancel }: { initial: ReelSource; onPick: (footage: PickedFootage) => void; onCancel?: () => void }) {
  const hudl = useHudlLibrary();
  const veo = useVeoLibrary();
  const club = useHomeClub();
  const entries = useGoalEntries();
  const [source, setSource] = useState<ReelSource>(initial);
  const [query, setQuery] = useState("");
  const [season, setSeason] = useState("");
  const [age, setAge] = useState("");
  const hudlMatches = useMemo(() => latestFirst(hudl.data ?? []), [hudl.data]);
  const trials = useTrialMatches();
  const veoMatches = useMemo(() => {
    const there = (veo.data ?? []).filter((m) => !veoExpired(m)), ids = new Set(there.map((m) => m.id));
    // Each analysed match straight after its Veo one.
    return latestFirst([...there.map(veoAsMatch), ...(trials.data ?? []).filter((t) => fromVeo(t) && ids.has(t.record.veo_match_id)).map(trialAsMatch)]);
  }, [veo.data, trials.data]);
  // Spec 1370 (owner request 2026-12-17): Hudl or Veo footage; the helper makes them apart.
  const footage = source.footage ?? (hudlMatches.length || !veoMatches.length ? "hudl" : "veo");
  const isVeo = footage === "veo";
  const all = isVeo ? veoMatches : hudlMatches;
  const seasons = [...new Set(all.map((m) => m.season_label).filter((s): s is string => Boolean(s)))];
  const ages = [...new Set(all.flatMap((m) => hudlAgeGroups(m)).filter((a) => a && a !== "Unclassified"))].sort();
  const appMark = (m: HudlMatch) => isTrialId(m.id) ? ", app analytics" : "";
  const labelOf = (m: HudlMatch) => isVeo ? m.title.replace(/^\d{6}\s+/, "") : fixtureLabel(m.title, club, hudlAgeGroups(m)[0] ?? "");
  const shown = all.filter((m) => (!season || m.season_label === season) && (!age || hudlAgeGroups(m).includes(age))
    && (!query.trim() || `${labelOf(m)} ${m.title}`.toLowerCase().includes(query.trim().toLowerCase())));
  const players = useMemo(() => sourcePlayers(all, source), [all, source.matches, source.players]);
  const kinds = useMemo(() => sourceKinds(all, source, club, entries.data ?? {}), [all, source.matches, source.players, club, entries.data]);
  const groups = useMemo(() => sourceGroups(all, source, club, entries.data ?? {}), [all, source.matches, source.players, source.kinds, club, entries.data]);
  const items = sourceItems(groups, source);
  const moments = items.reduce((n, i) => n + i.moment_ids.length, 0);
  const seconds = groups.reduce((n, g) => n + g.moments.filter((t) => !source.left_out.includes(leftOutKey(g.match.id, t.id))).reduce((s, t) => s + Math.max(0, t.duration_s), 0), 0);
  const name = sourceName(source, kinds, source.matches.length);
  const set = (patch: Partial<ReelSource>) => setSource((s) => ({ ...s, ...patch }));
  const overLimit = isVeo ? groups.map((g) => ({ g, kept: g.moments.filter((t) => !source.left_out.includes(leftOutKey(g.match.id, t.id))).length }))
    .find(({ kept }) => kept > VEO_MATCH_LIMIT) : undefined;
  const n = (step: number) => (isVeo && step > 1 ? step - 1 : step);

  // A source that is not connected never loads (its query is off), so wait only for one that is loading.
  if (!hudlMatches.length && !veoMatches.length && (hudl.isLoading || veo.isLoading)) return <section className="panel p-6 text-sm text-fg-muted">Loading your matches…</section>;
  if (!all.length) return <section className="panel space-y-2 p-6 text-sm">
    <p className="font-semibold">No matches yet</p>
    <p className="text-fg-muted">Connect Hudl or Veo in <Link to="/settings/connections" className="text-accent underline">Settings → Connections</Link> and their matches appear here.</p>
  </section>;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-4">
        {hudlMatches.length > 0 && veoMatches.length > 0 && <div role="group" aria-label="Footage from" className="inline-flex rounded-full border border-white/10 p-1">
          {(["hudl", "veo"] as const).map((f) => <button key={f} type="button" aria-pressed={footage === f}
            onClick={() => { if (f !== footage) { setSource({ matches: [], players: [], kinds: [], left_out: [], footage: f }); setQuery(""); setSeason(""); setAge(""); } }}
            className={`rounded-full px-4 py-1.5 text-sm ${footage === f ? "bg-accent/20 font-semibold text-fg ring-1 ring-accent/50" : "text-fg-muted hover:text-fg"}`}>
            {f === "hudl" ? "Hudl" : "Veo"}</button>)}
        </div>}
        <Step n={1} label="Matches" title="Matches" icon={<Film size={16} aria-hidden />}
          hint={source.matches.length ? `${source.matches.length} of ${all.length} ticked` : `None ticked: every match (${all.length})`}>
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_11rem_11rem]">
            <label className="relative">
              <span className="sr-only">Search matches</span>
              <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-fg-subtle" aria-hidden />
              <input className="field w-full pl-8" placeholder="Opponent or title" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            {seasons.length > 1 && <select className="field" aria-label="Season" value={season} onChange={(e) => setSeason(e.target.value)}>
              <option value="">Every season</option>{seasons.map((s) => <option key={s}>{s}</option>)}</select>}
            {ages.length > 1 && <select className="field" aria-label="Age group" value={age} onChange={(e) => setAge(e.target.value)}>
              <option value="">Every age group</option>{ages.map((a) => <option key={a}>{a}</option>)}</select>}
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <button type="button" className="text-accent hover:underline" onClick={() => set({ matches: shown.slice(0, 5).map((m) => m.id) })}>Last 5</button>
            <button type="button" className="text-accent hover:underline" onClick={() => set({ matches: [...new Set([...source.matches, ...shown.map((m) => m.id)])] })}>Select shown ({shown.length})</button>
            <button type="button" className="text-fg-muted hover:text-fg" disabled={!source.matches.length} onClick={() => set({ matches: [] })}>Clear</button>
          </div>
          {/* Keyed so a new footage or filter starts the list at the top: a long list scrolled to its foot left a short one out of view (owner report 2026-12-17). */}
          <ul key={`${footage}|${query}|${season}|${age}`} className="max-h-80 divide-y divide-white/5 overflow-y-auto rounded-xl border border-white/10">
            {shown.map((m) => {
              const on = source.matches.includes(m.id);
              return <li key={m.id}><label className={`flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm ${on ? "bg-accent/10" : "hover:bg-white/5"}`}>
                <input type="checkbox" checked={on} onChange={() => set({ matches: toggle(source.matches, m.id) })} aria-label={`${labelOf(m)}${appMark(m)} ${matchDate(m)}`} />
                <span className="min-w-0 flex-1"><span className="flex items-center gap-2"><span className="min-w-0 truncate font-medium">{labelOf(m)}</span>
                  {isTrialId(m.id) && <span className="shrink-0 rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-medium text-accent">App analytics</span>}</span>
                  <span className="block truncate text-xs text-fg-subtle">{[matchDate(m), m.season_label].filter(Boolean).join(" · ")}</span></span>
                <span className="text-xs text-fg-subtle tabular-nums">{(m.moments ?? []).length} moments</span>
              </label></li>;
            })}
            {!shown.length && <li className="px-3 py-4 text-sm text-fg-muted">No match fits these filters.</li>}
          </ul>
        </Step>

        {isVeo ? <p role="note" aria-label="Veo footage" className="px-1 text-xs text-fg-muted">Veo matches do not name players: pick matches and kinds of moment, or use Player reel below for somebody named in a match the app analysed. An App analytics match is the same video with the app's own moments. One reel takes Hudl or Veo footage, not both.</p>
          : <Step n={2} label="Players" title="Players" icon={<UsersRound size={16} aria-hidden />}
          hint="Any number. Their moments join; none picked keeps every moment.">
          {players.length ? <Chips name="a player" choices={players} picked={source.players} all="Every player" onAll={() => set({ players: [], kinds: [] })}
            onToggle={(p) => set({ players: toggle(source.players, p), kinds: [] })} />
            : <p className="text-sm text-fg-muted">No player is tagged in these matches.</p>}
        </Step>}

        <Step n={n(3)} label="Moments" title="Moments" icon={<ListChecks size={16} aria-hidden />}
          hint={source.players.length ? "What the players did. None picked: each player's own tagged moments." : "Kinds of moment, any number."}>
          {kinds.length ? <Chips name="a kind of moment" choices={kinds.filter((k) => k.key !== ALL_TAGGED)} picked={source.kinds}
            all={source.players.length ? "Their tagged moments" : "Every moment"} onAll={() => set({ kinds: [] })} onToggle={(k) => set({ kinds: toggle(source.kinds, k) })} />
            : <p className="text-sm text-fg-muted">No moments in these matches.</p>}
        </Step>

        <section aria-label="Moments in this reel" className="panel space-y-3 p-5">
          <div className="flex items-start gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent/15 text-sm font-semibold text-accent">{n(4)}</span>
            <div><p className="text-base font-semibold">Review</p><p className="text-xs text-fg-muted">Untick any moment to leave it out.</p></div>
          </div>
          {!anyChoice(source) ? <p className="text-sm text-fg-muted">Tick matches, or pick players or kinds of moment, to see the moments here.</p>
            : !groups.length ? <p className="text-sm text-fg-muted">Nothing matches that choice.</p>
            : <div className="space-y-2">{groups.map((g) => {
              const kept = g.moments.filter((t) => !source.left_out.includes(leftOutKey(g.match.id, t.id))).length;
              return <details key={g.match.id} open={groups.length <= 3} className="rounded-xl border border-white/10">
                <summary className="flex cursor-pointer items-center justify-between gap-3 px-3 py-2.5 text-sm">
                  <span className="min-w-0 truncate font-medium">{labelOf(g.match)} <span className="text-xs text-fg-subtle">{matchDate(g.match)}{appMark(g.match)}</span></span>
                  <span className="text-xs text-fg-subtle tabular-nums">{kept} of {g.moments.length}</span>
                </summary>
                <ul className="grid gap-1 px-3 pb-3 sm:grid-cols-2">
                  {g.moments.map((t) => <li key={t.id}><label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-white/5">
                    <input type="checkbox" aria-label={`${clock(t.time_s)} ${t.category}`} checked={!source.left_out.includes(leftOutKey(g.match.id, t.id))} onChange={() => set({ left_out: toggle(source.left_out, leftOutKey(g.match.id, t.id)) })} />
                    <span className="w-10 text-fg-subtle tabular-nums">{clock(t.time_s)}</span><span className="min-w-0 flex-1 truncate">{t.category}</span>
                    <span className="text-fg-subtle tabular-nums">{Math.round(t.duration_s)}s</span>
                  </label></li>)}
                </ul>
              </details>;
            })}</div>}
        </section>
      </div>

      <aside className="xl:sticky xl:top-24 xl:self-start">
        <div className="panel space-y-4 p-5">
          <p className="screen-eyebrow">YOUR REEL</p>
          <p role="status" aria-label="Reel summary" className="space-y-1">
            <span className="block text-3xl font-semibold tabular-nums">{moments} {moments === 1 ? "moment" : "moments"}</span>
            <span className="block text-sm text-fg-muted">{items.length} {items.length === 1 ? "match" : "matches"} · about {runningTime(seconds)} of footage</span>
          </p>
          {anyChoice(source) && <p className="text-sm"><span className="block text-xs text-fg-subtle">Name</span>{name}</p>}
          {overLimit ? <p role="alert" className="text-xs text-warn">A reel takes at most {VEO_MATCH_LIMIT} highlights from one Veo match: {labelOf(overLimit.g.match)} has {overLimit.kept}. Pick kinds of moment or untick some.</p>
            : moments > 150 && <p className="text-xs text-warn">A long reel. Pick {isVeo ? "" : "players or "}kinds of moment for a shorter one.</p>}
          <Button variant="primary" className="w-full justify-center" disabled={!moments || Boolean(overLimit)}
            onClick={() => onPick({ items, name, picked: { ...source, footage }, ...(isVeo ? { source: "veo" as const } : {}) })}>
            Style the reel <ArrowRight size={16} aria-hidden />
          </Button>
          {onCancel && <button type="button" className="w-full text-center text-xs text-fg-muted hover:text-fg" onClick={onCancel}>Keep the current footage</button>}
          <p className="text-xs text-fg-subtle">Next: title cards, transitions and the crest.</p>
        </div>
      </aside>
    </div>
  );
}
