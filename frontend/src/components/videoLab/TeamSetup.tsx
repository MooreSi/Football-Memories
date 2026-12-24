import { useState } from "react";
import { Button } from "../ui/Button";
import type { Moment } from "./moments";
import { teamName, type Assignment, type Team } from "./labTypes";
import { BASE, csrfToken } from "./useLabData";
import { kitColour, type KitPrototype } from "./kits";

/** `plain`: inside another panel (the Training tab's Set up teams), without its own card and heading. */
export function PrepareGrouping({ jobId, sourceHash, onQueued, upgrade = false, plain = false, people = false, ball = false }: { jobId: string; sourceHash: string; onQueued: (id: string) => void; upgrade?: boolean; plain?: boolean; people?: boolean; ball?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function prepare() {
    setBusy(true); setError("");
    try {
      const response = await fetch(`${BASE}/jobs/${jobId}/prepare-review`, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-CSRF-Token": await csrfToken() }, body: JSON.stringify({ source_sha256: sourceHash }) });
      if (!response.ok) throw new Error(response.status === 409 ? "Another analysis is running, or the video changed. Try again when it finishes." : "Player grouping could not be started.");
      onQueued((await response.json() as { id: string }).id);
    } catch (e) { setError(e instanceof Error ? e.message : "Player grouping could not be started."); }
    finally { setBusy(false); }
  }
  if (plain) return <div className="space-y-3">
    <p className="text-sm text-fg-muted">This run has no player pictures yet. Prepare them to label people here; your saved labels carry over to the new run and the original run is kept.</p>
    <Button variant="primary" disabled={busy} onClick={() => void prepare()}>{busy ? "Starting…" : "Prepare player grouping"}</Button>
    {error && <p role="alert" className="text-sm text-warn">{error}</p>}
  </div>;
  // Spec 940: a run analysed before the worker followed the ball (ball_chains.json).
  if (ball) return <section className="panel space-y-3 p-4" aria-label="Match ball">
    <h2 className="font-semibold">Find the match ball</h2>
    <p className="text-sm text-fg-muted">This run was analysed before the lab followed the ball along its path. Update it so the ball marker stays on the ball in play and leaves spare balls by the bags, on the sideline and beyond the pitch alone. Your saved labels carry over to the new run and the original run is kept.</p>
    <Button variant="primary" disabled={busy} onClick={() => void prepare()}>{busy ? "Starting…" : "Update ball"}</Button>
    {error && <p role="alert" className="text-sm text-warn">{error}</p>}
  </section>;
  // Spec 930: a run analysed before the worker wrote people (identities.json).
  if (people) return <section className="panel space-y-3 p-4" aria-label="People">
    <h2 className="font-semibold">Keep tags on the right person</h2>
    <p className="text-sm text-fg-muted">This run was analysed before the lab followed people rather than tracked stretches. Update it so a tag stays with one person when the tracker jumps to someone else, and the sideline people and referee you label are recognised wherever they appear. Your saved labels carry over to the new run; the original run is kept.</p>
    <Button variant="primary" disabled={busy} onClick={() => void prepare()}>{busy ? "Starting…" : "Update people"}</Button>
    {error && <p role="alert" className="text-sm text-warn">{error}</p>}
  </section>;
  return <section className="panel space-y-3 p-4" aria-label={upgrade ? "Player view model" : "Team setup"}>
    <h2 className="font-semibold">{upgrade ? "Learn across camera views" : "Set up teams"}</h2>
    <p className="text-sm text-fg-muted">{upgrade ? "Update this older run to learn from separate front, back and shaded views. Your saved corrections carry over to the new run." : "Prepare multiple player views to apply your team and role corrections across the game. Your saved labels carry over; the original run is kept."}</p>
    <Button variant="primary" disabled={busy} onClick={() => void prepare()}>{busy ? "Starting…" : upgrade ? "Update player view model" : "Prepare player grouping"}</Button>
    {error && <p role="alert" className="text-sm text-warn">{error}</p>}
  </section>;
}

const kitName = (k: KitPrototype) => k.role === "referee" ? "Referee" : k.role === "other" ? "Not players" : `${teamName(k.team)}${k.role === "goalkeeper" ? " goalkeeper" : ""}`;

/** What your labels taught: one kit per label you used, and how many tracked people it matched. */
export function KitsLearned({ kits, remembered, teams }: { kits: KitPrototype[]; remembered: KitPrototype[]; teams: Map<number, Assignment> }) {
  if (!kits.length) return <p className="text-sm text-fg-muted">Label one player from each team on the video. The lab learns each team's kit from them and assigns everyone else wearing it, right through the clip.</p>;
  const matched = (k: KitPrototype) => [...teams.values()].filter(t => t.source === "kit" && t.team === k.team && t.role === k.role).length;
  return <div className="space-y-1" aria-label="Kits learned">
    <h3 className="text-sm font-semibold">Kits learned from your labels</h3>
    <ul className="flex flex-wrap gap-2">{kits.map((k, i) => <li key={`${k.team}|${k.role}|${i}`} className="flex items-center gap-2 rounded-lg border border-line px-2 py-1 text-xs">
      <span className="inline-block size-4 rounded-sm border border-line" style={{ background: kitColour(k.lab) }} aria-hidden />
      <span>{kitName(k)}{remembered.includes(k) ? " · remembered from an earlier run" : ""}</span>
      <span className="tabular-nums text-fg-muted">{matched(k) ? `${matched(k)} matched by kit` : "dark kit: decided by your labels and look-alikes"}</span>
    </li>)}</ul>
  </div>;
}

/** hudl: a run made from a Hudl match counts Hudl's tags where a Veo run counts Veo's. */
export function TeamSummary({ moments, hudl = false }: { moments: Moment[]; hudl?: boolean }) {
  const theirs = hudl ? "hudl" : "veo";
  const live = moments.filter(m => m.status !== "rejected");
  const rows: [Team | null, string][] = [["own", "Our team"], ["opponent", "Opponent"], [null, "No team yet"]];
  const n = (team: Team | null, test: (m: Moment) => boolean) => live.filter(m => m.team === team && test(m)).length;
  return <section className="panel p-4" aria-label="Team statistics"><h2 className="mb-3 font-semibold">Team statistics</h2>
    <table className="w-full text-sm"><thead className="text-left text-xs text-fg-muted"><tr><th className="py-1 font-normal">Team</th><th className="font-normal">{hudl ? "Hudl tags" : "Veo tags"}</th><th className="font-normal">Approved actions</th><th className="font-normal">Estimated, to review</th></tr></thead>
      <tbody>{rows.map(([team, label]) => <tr key={label} className="border-t border-line"><td className="py-1.5">{label}</td><td className="tabular-nums">{n(team, m => m.source === theirs)}</td><td className="tabular-nums">{n(team, m => m.source !== "veo" && m.status === "approved")}</td><td className="tabular-nums">{n(team, m => m.status === "unreviewed")}</td></tr>)}</tbody></table>
    <p className="mt-2 text-xs text-fg-muted">{hudl ? "Hudl counts are the club's own tags in Hudl for these minutes." : "Veo counts are Veo's own tags."} Estimated teams come from who was nearest the ball (or the camera's focus) and become counts you can trust only once approved.</p>
  </section>;
}
