import { OURS, THEIRS } from "./teamColours";
/** Animated highlight-reel title cards (spec 190, owner request 2026-11-10).
 *
 *  Cards are drawn on a 1920x1080 canvas frame by frame: `drawCard(ctx, card, theme, t)`
 *  with t from 0 to 1 over the card's length. The reel studio previews the animation
 *  live and records it with MediaRecorder; the desktop helper encodes the recording
 *  into the reel (the Mac's ffmpeg cannot draw text). Crests come from the app's own
 *  /api/team-logo, so the canvas is never tainted. */
import { fixtureDate, fixtureParts, ukDate } from "./hudlFixture";
import { FONT, H, type Palette, W, backOut, rand, span } from "./reelDraw";
import { boxingday, festive, frost, snowfall } from "./reelChristmas";
import { cinematic, heist, ledboard, primetime, starnight, studio } from "./reelThemes";
import type { ReelTeams } from "./reelTeams";
import { STINGER_SECONDS, stingerImage } from "./reelStinger";

export { H, W };

/** "stinger": spec 1310's broadcast transition between two moments (reelStinger.ts). */
export type CardKind = "opening" | "match" | "closing" | "stats" | "stinger";
export interface CardSpec {
  kind: CardKind;
  title: string;
  subtitle?: string;
  /** Match cards: both clubs, the UK date and a detail line (age, venue, moments). */
  home?: string;
  away?: string;
  date?: string;
  detail?: string;
  /** Owner request 2026-11-15: the final score on a match card (when ticked): `ours` is drawn on the left, under `home`. */
  score?: { ours: number; theirs: number };
  /** Owner request 2026-11-15: a team stats card's rows, us v them. */
  stats?: { label: string; own: number; opponent: number }[];
  /** Spec 1340: opening and closing cards: the club whose crest sits above the title. */
  crest?: string;
  /** Spec 2100: a transition joins the card to what comes before or after it, so it does not fade to black there. */
  joined?: { before: boolean; after: boolean };
}
export type ThemeId = "floodlights" | "kickoff" | "gold" | "neon" | "matchday" | "minimal"
  | "primetime" | "studio" | "starnight" | "cinematic" | "ledboard" | "heist"
  | "snowfall" | "festive" | "frost" | "boxingday";
export type ThemeGroup = "christmas" | "broadcast" | "classic" | "game";
export const THEME_GROUPS: { id: ThemeGroup; label: string }[] = [
  { id: "christmas", label: "Christmas" }, { id: "broadcast", label: "Broadcast" }, { id: "classic", label: "Classic" }, { id: "game", label: "Game style" },
];
/** Owner request 2026-11-26: broadcast-quality themes and a GTA 6 style theme (reelThemes.ts). */
export const THEMES: { id: ThemeId; label: string; blurb: string; group: ThemeGroup }[] = [
  // Spec 1340 (owner request 2026-12-16): Christmas themes, broadcast quality (reelChristmas.ts).
  { id: "snowfall", label: "Christmas Night", blurb: "Falling snow, fairy lights, warm gold type", group: "christmas" },
  { id: "festive", label: "Festive Studio", blurb: "Red and gold show: ribbon slab, holly bug, ticker", group: "christmas" },
  { id: "frost", label: "Winter Wonderland", blurb: "Aurora, turning snowflakes, frosted type", group: "christmas" },
  { id: "boxingday", label: "Boxing Day", blurb: "Gift wrap, crossing ribbons, a gift tag title", group: "christmas" },
  { id: "primetime", label: "Prime Time", blurb: "Network graphics: glass panels, light wipe", group: "broadcast" },
  { id: "studio", label: "Studio", blurb: "Highlights show: red slab, replay bug, ticker", group: "broadcast" },
  { id: "starnight", label: "Star Night", blurb: "Cup night: starfield, silver type", group: "broadcast" },
  { id: "cinematic", label: "Cinematic", blurb: "Letterbox, lens flare and film grain", group: "broadcast" },
  { id: "ledboard", label: "Stadium LED", blurb: "Ribbon board pixels and racing chevrons", group: "broadcast" },
  { id: "floodlights", label: "Floodlights", blurb: "Night match, sweeping floodlights", group: "classic" },
  { id: "kickoff", label: "Kick-off", blurb: "Pitch lines draw in, crests clash", group: "classic" },
  { id: "gold", label: "Trophy gold", blurb: "Gold foil with a shine sweep", group: "classic" },
  { id: "neon", label: "Neon", blurb: "Glowing outlines on a stadium grid", group: "classic" },
  { id: "matchday", label: "Matchday poster", blurb: "Bold stripes and a date stamp", group: "classic" },
  { id: "minimal", label: "Clean", blurb: "Calm type, growing underline", group: "classic" },
  { id: "heist", label: "Sunset Heist", blurb: "GTA 6 style: Vice-pink sunset, palms, poster type", group: "game" },
];
export const CARD_SECONDS: Record<CardKind, number> = { opening: 4, match: 3.5, closing: 3.5, stats: 8, stinger: STINGER_SECONDS };

/** Spec 1310: how a reel's parts join. The stinger is the broadcast style's own card. */
export type TransitionStyle = "stinger" | "dip" | "flash" | "slide" | "cut";
export const TRANSITIONS: { id: TransitionStyle; label: string; blurb: string }[] = [
  { id: "stinger", label: "Broadcast stinger", blurb: "A plate in your crest's colours sweeps across, with a soft whoosh" },
  { id: "flash", label: "Replay flash", blurb: "Burns out to white, then settles on the next moment" },
  { id: "dip", label: "Dip to black", blurb: "Eases down to black and back up" },
  { id: "slide", label: "Slide", blurb: "The next moment whips the last one off" },
  { id: "cut", label: "Straight cut", blurb: "No transition" },
];

/** The stinger card for a club: its crest and name (or the app's name). */
export function stingerCard(club: string | null): CardSpec {
  return { kind: "stinger", title: club || "Highlights", ...(club ? { home: club } : {}) };
}
/** The choices for how long the team stats card stays on screen. */
export const STATS_SECONDS = [4, 6, 8, 10, 12, 15, 20];

/** A match card from a Hudl title such as "261108 U11 v Stoke (A)". */
export function matchCard(title: string, club: string | null, extra: { age?: string; moments?: number; score?: { ours: number; theirs: number } | null;
  /** Spec 1850: a Veo match's teams, read from its title. With our club away, the score turns round with them. */ teams?: ReelTeams | null } = {}): CardSpec {
  const parts = fixtureParts(title, club);
  const date = fixtureDate(title);
  const teams = extra.teams;
  const home = teams?.home ?? (club || "Home");
  const away = teams?.away ?? parts?.opponent ?? title;
  const fixture = Boolean(teams ?? parts);
  const score = extra.score && teams?.ours === "away" ? { ours: extra.score.theirs, theirs: extra.score.ours } : extra.score;
  const detail = [extra.age, parts?.venue, extra.moments ? `${extra.moments} ${extra.moments === 1 ? "moment" : "moments"}` : ""]
    .filter(Boolean).join("  ·  ");
  return { kind: "match", title: fixture ? `${home} v ${away}` : title, home, away: fixture ? away : undefined,
    date: date ? ukDate(date) : undefined, detail, ...(score ? { score } : {}) };
}

/** Owner request 2026-11-15: a team stats card for one match (at most 9 rows fit). */
export function statsCard(match: CardSpec, rows: { label: string; own: number; opponent: number }[]): CardSpec {
  return { kind: "stats", title: "Team stats", subtitle: match.title, home: match.home, away: match.away, stats: rows.slice(0, 9) };
}

export type Crests = Partial<Record<string, HTMLImageElement | null>>;

export function crestUrl(name: string): string {
  return `/api/team-logo?name=${encodeURIComponent(name)}`;
}

export function loadCrest(name: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof Image === "undefined") { resolve(null); return; }
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = crestUrl(name);
  });
}

function initials(name: string) {
  return name.split(/\s+/).filter((w) => w && !/^U\d+$/i.test(w)).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

function crest(ctx: CanvasRenderingContext2D, name: string, img: HTMLImageElement | null | undefined, x: number, y: number, size: number, ring: string) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 14;
  ctx.beginPath();
  ctx.arc(x, y, size / 2, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.96)";
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.lineWidth = size * 0.035;
  ctx.strokeStyle = ring;
  ctx.stroke();
  if (img) {
    const inner = size * 0.7;
    const ratio = img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1;
    const w = ratio >= 1 ? inner : inner * ratio;
    const h = ratio >= 1 ? inner / ratio : inner;
    ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
  } else {
    ctx.fillStyle = "#0b1230";
    ctx.font = `800 ${size * 0.34}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(initials(name), x, y + size * 0.02);
  }
  ctx.restore();
}

/** Spec 1350: the square PNG the helper lays over the top-right corner of every moment. */
export const BUG_SIZE = 512;

/** The club crest on a white disc, centred on a transparent square (no background fill). */
export function drawCrestBug(ctx: CanvasRenderingContext2D, name: string, img: HTMLImageElement | null | undefined) {
  ctx.clearRect(0, 0, BUG_SIZE, BUG_SIZE);
  crest(ctx, name, img, BUG_SIZE / 2, BUG_SIZE / 2, BUG_SIZE * 0.8, "rgba(11,18,48,0.85)");
}

export function crestBugImage(name: string, img: HTMLImageElement | null | undefined): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = BUG_SIZE; canvas.height = BUG_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("This browser cannot draw the crest."));
  drawCrestBug(ctx, name, img);
  return new Promise((resolve, reject) => canvas.toBlob((b) => b ? resolve(b) : reject(new Error("The crest could not be drawn.")), "image/png"));
}

function fitFont(ctx: CanvasRenderingContext2D, text: string, weight: number, max: number, width: number) {
  let size = max;
  ctx.font = `${weight} ${size}px ${FONT}`;
  while (size > 40 && ctx.measureText(text).width > width) {
    size -= 4;
    ctx.font = `${weight} ${size}px ${FONT}`;
  }
  return size;
}

// ---------- backgrounds ----------
function floodlights(ctx: CanvasRenderingContext2D, t: number): Palette {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#030714"); sky.addColorStop(0.55, "#0c1838"); sky.addColorStop(1, "#06210f");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  for (const [x, dir] of [[220, 1], [W - 220, -1]] as const) {
    const swing = Math.sin(t * Math.PI * 1.4 + (dir > 0 ? 0 : 1.2)) * 0.12;
    ctx.save();
    ctx.translate(x, 40);
    ctx.rotate(dir * (0.5 + swing));
    const beam = ctx.createLinearGradient(0, 0, 0, H * 1.2);
    beam.addColorStop(0, "rgba(255,246,220,0.55)"); beam.addColorStop(1, "rgba(255,246,220,0)");
    ctx.fillStyle = beam;
    ctx.globalCompositeOperation = "lighter";
    ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(18, 0); ctx.lineTo(260, H * 1.2); ctx.lineTo(-260, H * 1.2); ctx.closePath(); ctx.fill();
    ctx.restore();
    const glow = ctx.createRadialGradient(x, 40, 0, x, 40, 160);
    glow.addColorStop(0, "rgba(255,255,240,0.95)"); glow.addColorStop(1, "rgba(255,255,240,0)");
    ctx.fillStyle = glow; ctx.fillRect(x - 160, -120, 320, 320);
  }
  // Mown stripes on the pitch at the bottom.
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? "rgba(34,120,58,0.55)" : "rgba(28,100,48,0.55)";
    ctx.beginPath();
    const x0 = (i / 12) * W, x1 = ((i + 1) / 12) * W;
    ctx.moveTo(W / 2 + (x0 - W / 2) * 0.55, 820); ctx.lineTo(W / 2 + (x1 - W / 2) * 0.55, 820);
    ctx.lineTo(x1 + (x1 - W / 2) * 0.4, H); ctx.lineTo(x0 + (x0 - W / 2) * 0.4, H); ctx.closePath(); ctx.fill();
  }
  const fade = ctx.createLinearGradient(0, 760, 0, H);
  fade.addColorStop(0, "rgba(3,7,20,1)"); fade.addColorStop(0.35, "rgba(3,7,20,0.2)"); fade.addColorStop(1, "rgba(3,7,20,0.6)");
  ctx.fillStyle = fade; ctx.fillRect(0, 760, W, H - 760);
  return { text: "#ffffff", sub: "#cbd5f5", accent: "#22d3ee", ring: "#22d3ee" };
}

function kickoff(ctx: CanvasRenderingContext2D, t: number): Palette {
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 ? "#1f7a3a" : "#238a42";
    ctx.fillRect((i * W) / 10, 0, W / 10 + 1, H);
  }
  const vignette = ctx.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 1200);
  vignette.addColorStop(0, "rgba(0,0,0,0)"); vignette.addColorStop(1, "rgba(0,0,0,0.6)");
  ctx.fillStyle = vignette; ctx.fillRect(0, 0, W, H);
  const draw = span(t, 0, 0.45);
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 6;
  const perimeter = 2 * (W - 160 + H - 160);
  ctx.setLineDash([perimeter * draw, perimeter]);
  ctx.strokeRect(80, 80, W - 160, H - 160);
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(W / 2, 80); ctx.lineTo(W / 2, 80 + (H - 160) * draw); ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 190, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * draw); ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.8)"; ctx.beginPath(); ctx.arc(W / 2, H / 2, 9, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = `rgba(4,20,10,${0.45 * span(t, 0.25, 0.5)})`;
  ctx.fillRect(0, H / 2 - 230, W, 460);
  return { text: "#ffffff", sub: "#e3f6e8", accent: "#facc15", ring: "#facc15" };
}

function gold(ctx: CanvasRenderingContext2D, t: number): Palette {
  const bg = ctx.createRadialGradient(W / 2, H * 0.45, 100, W / 2, H / 2, 1300);
  bg.addColorStop(0, "#4a3409"); bg.addColorStop(0.55, "#1f1504"); bg.addColorStop(1, "#080501");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const r = rand(7);
  for (let i = 0; i < 70; i++) {
    const x = r() * W, y = ((r() * H - t * 220 * (0.4 + r())) % H + H) % H, s = 1.5 + r() * 3.5;
    ctx.fillStyle = `rgba(253,224,137,${0.15 + r() * 0.45})`;
    ctx.beginPath(); ctx.arc(x, y, s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = "rgba(245,197,66,0.35)"; ctx.lineWidth = 3;
  ctx.strokeRect(70, 70, W - 140, H - 140);
  ctx.strokeStyle = "rgba(245,197,66,0.15)"; ctx.strokeRect(92, 92, W - 184, H - 184);
  return { text: "gold", sub: "#f3dfa6", accent: "#f5c542", ring: "#e4b33a" };
}

function neon(ctx: CanvasRenderingContext2D, t: number): Palette {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#07020f"); bg.addColorStop(1, "#140726");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.strokeStyle = "rgba(192,38,211,0.35)"; ctx.lineWidth = 2;
  const horizon = H * 0.62;
  for (let i = -14; i <= 14; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + i * 40, horizon); ctx.lineTo(W / 2 + i * 260, H); ctx.stroke(); }
  for (let i = 0; i < 9; i++) {
    const p = ((i + t * 3) % 9) / 9, y = horizon + (H - horizon) * p * p;
    ctx.globalAlpha = 0.2 + p * 0.6; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  ctx.restore();
  return { text: "neon", sub: "#f5d0fe", accent: "#22d3ee", ring: "#e879f9" };
}

function matchday(ctx: CanvasRenderingContext2D, t: number): Palette {
  ctx.fillStyle = "#0b1020"; ctx.fillRect(0, 0, W, H);
  const slide = span(t, 0, 0.4);
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.rotate(-0.32); ctx.translate(-W / 2, -H / 2);
  const stripes = [["#2563eb", -1], ["#f43f5e", 1], ["#facc15", -1], ["#ffffff", 1]] as const;
  stripes.forEach(([colour, dir], i) => {
    ctx.fillStyle = colour;
    ctx.globalAlpha = i === 3 ? 0.08 : 0.9;
    const y = 120 + i * 230;
    ctx.fillRect(-400 + dir * (1 - slide) * 2600, y, W + 800, i === 3 ? 40 : 120);
  });
  ctx.restore();
  ctx.fillStyle = "rgba(11,16,32,0.72)"; ctx.fillRect(0, H / 2 - 260, W, 520);
  return { text: "#ffffff", sub: "#dbe4ff", accent: "#facc15", ring: "#2563eb" };
}

function minimal(ctx: CanvasRenderingContext2D): Palette {
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#15171c"); bg.addColorStop(1, "#202329");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  return { text: "#ffffff", sub: "#aab2c0", accent: "#22d3ee", ring: "#2b2f38" };
}

const BACKGROUNDS: Record<ThemeId, (ctx: CanvasRenderingContext2D, t: number) => Palette> = {
  floodlights, kickoff, gold, neon, matchday, minimal, primetime, studio, starnight, cinematic, ledboard, heist,
  snowfall, festive, frost, boxingday,
};

// ---------- type ----------
function headline(ctx: CanvasRenderingContext2D, text: string, y: number, size: number, palette: Palette, t: number, theme: ThemeId) {
  if (palette.headline) return palette.headline(ctx, text, y, size, t);
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 ${size}px ${FONT}`;
  const width = ctx.measureText(text).width;
  if (palette.text === "gold") {
    const foil = ctx.createLinearGradient(W / 2 - width / 2, y - size / 2, W / 2 + width / 2, y + size / 2);
    foil.addColorStop(0, "#a8750b"); foil.addColorStop(0.3, "#ffe9a3"); foil.addColorStop(0.5, "#d9a21b"); foil.addColorStop(0.75, "#fff3c4"); foil.addColorStop(1, "#9a6b06");
    ctx.fillStyle = foil;
    ctx.shadowColor = "rgba(0,0,0,0.6)"; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
    ctx.fillText(text, W / 2, y);
    // Shine sweep: the letters are filled again with a narrow highlight, so it stays inside the glyphs.
    const x = W / 2 - width / 2 - 300 + (width + 600) * span(t, 0.35, 0.8);
    const shine = ctx.createLinearGradient(x - 140, 0, x + 140, 0);
    shine.addColorStop(0, "rgba(255,255,255,0)"); shine.addColorStop(0.5, "rgba(255,255,255,0.85)"); shine.addColorStop(1, "rgba(255,255,255,0)");
    ctx.shadowColor = "transparent";
    ctx.fillStyle = shine; ctx.fillText(text, W / 2, y);
  } else if (palette.text === "neon") {
    const flicker = t < 0.25 ? (Math.sin(t * 120) > 0 ? 1 : 0.35) : 1;
    ctx.globalAlpha = flicker;
    ctx.lineWidth = size * 0.05;
    ctx.strokeStyle = "#f0abfc"; ctx.shadowColor = "#e879f9"; ctx.shadowBlur = 50;
    ctx.strokeText(text, W / 2, y);
    ctx.shadowBlur = 18; ctx.fillStyle = "rgba(255,240,255,0.92)"; ctx.fillText(text, W / 2, y);
  } else {
    ctx.fillStyle = palette.text;
    ctx.shadowColor = "rgba(0,0,0,0.55)"; ctx.shadowBlur = theme === "minimal" ? 0 : 28; ctx.shadowOffsetY = 6;
    ctx.fillText(theme === "matchday" ? text.toUpperCase() : text, W / 2, y);
  }
  ctx.restore();
  return width;
}

function line(ctx: CanvasRenderingContext2D, text: string, y: number, size: number, colour: string, weight = 600, spacing = 0, shadow?: string) {
  ctx.save();
  if (shadow) { ctx.shadowColor = shadow; ctx.shadowBlur = 18; ctx.shadowOffsetY = 3; }
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.font = `${weight} ${size}px ${FONT}`;
  if (spacing && "letterSpacing" in ctx) (ctx as unknown as { letterSpacing: string }).letterSpacing = `${spacing}px`;
  ctx.fillStyle = colour;
  ctx.fillText(text, W / 2, y);
  ctx.restore();
}

/** Draws one frame. `t` runs 0..1 across the card; returns false without a 2D context. */
export function drawCard(ctx: CanvasRenderingContext2D | null, card: CardSpec, theme: ThemeId, t: number, crests: Crests = {}): boolean {
  if (!ctx) return false;
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  const palette = (BACKGROUNDS[theme] ?? minimal)(ctx, t);
  const enter = span(t, 0.08, 0.42);
  const rise = (1 - enter) * 60;

  if (card.kind === "match" && card.home && card.away) {
    const size = 260;
    const fly = backOut(span(t, 0.05, 0.4) * 1.0);
    crest(ctx, card.home, crests[card.home], W / 2 - 430 - (1 - fly) * 900, 400, size, palette.ring);
    crest(ctx, card.away, crests[card.away], W / 2 + 430 + (1 - fly) * 900, 400, size, palette.ring);
    const pop = backOut(span(t, 0.3, 0.5));
    ctx.save();
    ctx.translate(W / 2, 400); ctx.scale(pop, pop);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = `900 ${card.score ? 150 : 120}px ${FONT}`; ctx.fillStyle = palette.accent;
    ctx.shadowColor = "rgba(0,0,0,0.5)"; ctx.shadowBlur = 30;
    ctx.fillText(card.score ? `${card.score.ours} – ${card.score.theirs}` : "VS", 0, 4);
    ctx.restore();
    ctx.save(); ctx.globalAlpha = enter; ctx.translate(0, rise);
    const size2 = fitFont(ctx, card.title, 900, 96, W - 260);
    headline(ctx, card.title, 680, size2, palette, t, theme);
    if (card.date) line(ctx, card.date, 790, 52, palette.accent, 700, 2, palette.shadow);
    if (card.detail) line(ctx, card.detail, 870, 36, palette.sub, 500, 1, palette.shadow);
    ctx.restore();
  } else if (card.kind === "stats") {
    drawStats(ctx, card, palette, t, enter, rise);
  } else {
    if (card.crest) {
      // Spec 1340: the club crest drops in above the title.
      const drop = backOut(span(t, 0.05, 0.35));
      ctx.save(); ctx.globalAlpha = enter;
      crest(ctx, card.crest, crests[card.crest], W / 2, 230 - (1 - drop) * 80, 200, palette.ring);
      ctx.restore();
    }
    ctx.save(); ctx.globalAlpha = enter; ctx.translate(0, rise);
    if (card.kind === "opening") line(ctx, "FOOTBALL MEMORIES", card.crest ? 385 : 300, card.crest ? 30 : 34, palette.accent, 700, 14, palette.shadow);
    const size = fitFont(ctx, card.title, 900, card.kind === "closing" ? 120 : 150, W - 260);
    const width = headline(ctx, card.title, H / 2 - (card.subtitle ? 30 : 0), size, palette, t, theme);
    if (card.subtitle) line(ctx, card.subtitle, H / 2 + size * 0.75, 54, palette.sub, 600, 1, palette.shadow);
    const grow = span(t, 0.3, 0.7);
    const bar = Math.min(width, 900) * grow;
    const g = ctx.createLinearGradient(W / 2 - bar / 2, 0, W / 2 + bar / 2, 0);
    g.addColorStop(0, palette.accent); g.addColorStop(1, palette.ring);
    ctx.fillStyle = g;
    ctx.fillRect(W / 2 - bar / 2, H / 2 + size * 0.75 + (card.subtitle ? 70 : -10), bar, 8);
    ctx.restore();
  }
  palette.overlay?.(ctx, t, card.kind);
  // Fade from black in, and to black out, so cards cut smoothly into the footage. Not where a transition joins the
  // card (spec 2100): it would play from, or into, a black frame.
  const fade = Math.max(card.joined?.before ? 0 : 1 - span(t, 0, 0.08), card.joined?.after ? 0 : span(t, 0.92, 1));
  if (fade > 0) { ctx.fillStyle = `rgba(0,0,0,${fade})`; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
  return true;
}

/** Owner request 2026-11-15: us v them, a row per stat with a growing split bar. */
function drawStats(ctx: CanvasRenderingContext2D, card: CardSpec, palette: Palette, t: number, enter: number, rise: number) {
  const rows = card.stats ?? [];
  ctx.save(); ctx.globalAlpha = enter; ctx.translate(0, rise);
  // A dark panel so the rows read on every theme's background.
  ctx.fillStyle = "rgba(5,10,20,0.62)";
  ctx.beginPath(); ctx.roundRect?.(180, 60, W - 360, H - 120, 36); ctx.fill();
  line(ctx, (card.title || "Team stats").toUpperCase(), 120, 40, palette.accent, 800, 10);
  if (card.subtitle) line(ctx, card.subtitle, 190, fitFont(ctx, card.subtitle, 800, 64, W - 300), palette.text, 800);
  ctx.textBaseline = "middle";
  ctx.font = `700 38px ${FONT}`; ctx.fillStyle = palette.sub;
  ctx.textAlign = "left"; ctx.fillText(card.home ?? "Us", 260, 270);
  ctx.textAlign = "right"; ctx.fillText(card.away ?? "Opponent", W - 260, 270);
  const top = 340, gap = Math.min(80, 660 / Math.max(1, rows.length));
  rows.forEach((r, i) => {
    const y = top + i * gap;
    const grow = span(t, 0.12 + i * 0.04, 0.45 + i * 0.04);
    ctx.font = `800 52px ${FONT}`; ctx.fillStyle = palette.text;
    ctx.textAlign = "left"; ctx.fillText(String(r.own), 260, y);
    ctx.textAlign = "right"; ctx.fillText(String(r.opponent), W - 260, y);
    ctx.textAlign = "center"; ctx.font = `600 34px ${FONT}`; ctx.fillStyle = palette.sub;
    ctx.fillText(r.label, W / 2, y - 16);
    const total = Math.max(1, r.own + r.opponent), left = 520, width = W - 1040;
    ctx.fillStyle = "rgba(255,255,255,0.12)"; ctx.fillRect(left, y + 14, width, 10);
    ctx.fillStyle = OURS; ctx.fillRect(left, y + 14, width * (r.own / total) * grow, 10);
    ctx.fillStyle = THEIRS; const theirs = width * (r.opponent / total) * grow;
    ctx.fillRect(left + width - theirs, y + 14, theirs, 10);
  });
  ctx.restore();
}

/** Records one card's animation in real time. Resolves to a WebM (or MP4 on Safari).
 *  `seconds` overrides the card's usual length (the team stats card, owner request 2026-11-15). */
export async function recordCard(card: CardSpec, theme: ThemeId, crests: Crests, seconds = CARD_SECONDS[card.kind]): Promise<Blob> {
  // Spec 2100: the stinger is not recorded. It is one picture, which the helper moves.
  if (card.kind === "stinger") return stingerImage(card.title, card.home ? crests[card.home] : null);
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  canvas.style.cssText = "position:fixed;left:-99999px;top:0;width:480px;height:270px;";
  document.body.appendChild(canvas);
  let stream: MediaStream | undefined;
  try {
    const ctx = canvas.getContext("2d");
    if (!ctx || typeof MediaRecorder === "undefined" || !("captureStream" in canvas)) {
      throw new Error("This browser cannot record title cards. Use Chrome, Edge or Safari.");
    }
    const mime = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm", "video/mp4"]
      .find((m) => MediaRecorder.isTypeSupported(m));
    stream = canvas.captureStream(30);
    const recorder = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 14_000_000 });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    const stopped = new Promise<void>((resolve) => { recorder.onstop = () => resolve(); });
    drawCard(ctx, card, theme, 0, crests);
    recorder.start(250);
    const start = performance.now();
    try {
      await new Promise<void>((resolve, reject) => {
        const frame = () => {
          try {
            const t = (performance.now() - start) / (seconds * 1000);
            drawCard(ctx, card, theme, Math.min(1, t), crests);
            if (t >= 1) resolve(); else requestAnimationFrame(frame);
          } catch (error) { reject(error); }
        };
        requestAnimationFrame(frame);
      });
    } finally {
      if (recorder.state !== "inactive") recorder.stop();
    }
    await stopped;
    return new Blob(chunks, { type: recorder.mimeType || mime || "video/webm" });
  } finally {
    stream?.getTracks().forEach((track) => track.stop());
    canvas.remove();
  }
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",", 2)[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
