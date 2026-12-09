import { Gauge } from "lucide-react";

/** App spec 1180: what the worker measured before the run and which settings it chose. */
type Profile = {
  style: string;
  age_group: string | null;
  measures: { width?: number; height?: number; fps?: number; camera?: { still_share?: number | null } };
  settings: { correction: string | null; person_m: number };
  reasons: { correction?: string; person_m?: string };
};

const STYLE: Record<string, string> = {
  fixed: "Fixed camera",
  moving: "Moving camera",
  veo_panorama: "Whole-pitch Veo",
  unknown: "Camera not measured",
};

function profileOf(summary: unknown): Profile | null {
  const p = (summary as { match_profile?: unknown } | null)?.match_profile as Partial<Profile> | undefined;
  if (!p || typeof p.style !== "string" || !p.settings || typeof p.settings.person_m !== "number" || !p.measures) return null;
  return p as Profile;
}

export function MatchProfilePanel({ summary }: { summary: unknown }) {
  const p = profileOf(summary);
  if (!p) return null;
  const m = p.measures;
  const still = m.camera?.still_share;
  const facts = [
    m.width && m.height ? `${m.width} × ${m.height}` : null,
    typeof m.fps === "number" ? `${m.fps.toFixed(1)} fps` : null,
    `${STYLE[p.style] ?? p.style}${typeof still === "number" ? ` (still on ${Math.round(still * 100)}% of steps)` : ""}`,
    p.age_group ? `Age group ${p.age_group}` : "Age group unknown",
  ].filter(Boolean);
  return <details className="panel p-3 text-sm" aria-label="Match profile">
    <summary className="flex cursor-pointer items-center gap-2 font-semibold"><Gauge size={16} className="text-accent" aria-hidden />Match profile<span className="text-xs font-normal text-fg-muted">· measured before the run</span></summary>
    <p className="mt-2">{facts.join(" · ")}</p>
    <ul className="mt-2 space-y-1 text-xs">
      <li><span className="font-medium">Trained correction: {p.settings.correction ? `on (${p.settings.correction})` : "off"}</span>{p.reasons.correction && <span className="block text-fg-muted">{p.reasons.correction}</span>}</li>
      <li><span className="font-medium">Person height: {p.settings.person_m} m</span>{p.reasons.person_m && <span className="block text-fg-muted">{p.reasons.person_m}</span>}</li>
    </ul>
  </details>;
}
