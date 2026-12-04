import { useDetection, useSaveDetection, type Detection } from "./detection";

/** Spec 1080: switches for the detection options. Reference 01 panels; each switch saves at once. */
const SWITCHES: { key: keyof Detection; title: string; applies: string; about: string; unavailable?: string }[] = [
  {
    key: "ball_follows_player", title: "Ball stays with its player", applies: "Applies at once, to every run",
    about: "When the ball is hidden (at a player's feet among other players, in a keeper's hands), the lab keeps it with the player who had it instead of drawing a straight line across the grass or showing nothing. Off: the ball is drawn only where it was seen.",
  },
  {
    key: "new_ball_model", title: "New ball model", applies: "New runs",
    about: "A YOLO26 ball model trained on your matches' clear sightings, the frames between them followed by video tracking (balls lost in blur, low sun and at players' feet), and box2boxcam's amateur match footage.",
    unavailable: "Not available yet. The first one (4 December) found the ball in 77 of 130 held-out frames against ball-v2's 82, so every run keeps ball-v2. This switch turns on when a model beats it.",
  },
  {
    key: "new_detector", title: "New player and ball detector (YOLO26)", applies: "New runs",
    about: "YOLO26-L finds players and gives the second opinion on balls. On the held-out frames it found every player you confirmed and as many in-play balls as before, with fewer false balls, at the same speed. Off: the previous detector (YOLO11-L).",
  },
];

export function AdvancedTab() {
  const { settings, isError } = useDetection();
  const save = useSaveDetection();
  const current = save.variables && save.isPending ? save.variables : settings;
  return <section className="panel space-y-4 p-4" aria-labelledby="advanced-heading">
    <div>
      <h2 id="advanced-heading" className="text-lg font-semibold">Detection options</h2>
      <p className="mt-1 text-sm text-fg-muted">Everything new that is ready is on. Turn an option off to go back to how the lab worked before. Finished runs are never changed; run a new analysis to use a different detector.</p>
    </div>
    {isError && <p role="alert" className="text-sm text-warn">The saved options could not be read; the defaults are shown.</p>}
    <ul className="space-y-3">
      {SWITCHES.map(({ key, title, applies, about, unavailable }) => {
        const on = !unavailable && current[key];
        return <li key={key} className="flex items-start justify-between gap-4 rounded-xl border border-line p-3">
          <div className="min-w-0">
            <p id={`advanced-${key}`} className="font-medium">{title}</p>
            <p className="text-xs uppercase tracking-wide text-accent">{applies}</p>
            <p className="mt-1 text-sm text-fg-muted">{about}</p>
            {unavailable && <p className="mt-1 text-sm text-warn">{unavailable}</p>}
          </div>
          <button type="button" role="switch" aria-checked={on} aria-labelledby={`advanced-${key}`} disabled={save.isPending || !!unavailable}
            onClick={() => save.mutate({ ...current, [key]: !on })}
            className={`relative mt-1 inline-flex h-7 w-12 shrink-0 items-center rounded-full border border-line transition-colors ${on ? "bg-accent" : "bg-ink-900"} disabled:cursor-not-allowed disabled:opacity-50`}>
            <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? "translate-x-6" : "translate-x-1"}`} />
            <span className="sr-only">{on ? "On" : "Off"}</span>
          </button>
        </li>;
      })}
    </ul>
    {save.isError && <p role="alert" className="text-sm text-danger">{save.error.message}</p>}
    {save.isSuccess && !save.isPending && <p role="status" className="text-sm">Saved.</p>}
  </section>;
}
