import { useState } from "react";
import type { CardStyleId, PlayerProfile } from "../../api/types";
import { abbreviate } from "../../lib/player";
import type { CreditKey } from "../../lib/playerCredits";
import { playerClubs } from "../../lib/playerClubs";
import { initials } from "../TeamBadge";
import { PlayerAvatar } from "./PlayerAvatar";

/** Spec 190: card finishes. Each is a crisp gradient edge, a solid-toned face and a
 *  diagonal foil sheen; no imagery sits behind text, so nothing looks blurred. */
export const CARD_STYLES: { id: CardStyleId; label: string; swatch: string }[] = [
  { id: "classic", label: "Classic", swatch: "linear-gradient(135deg,#22d3ee,#3b82f6,#7c5cff)" },
  { id: "gold", label: "Gold", swatch: "linear-gradient(135deg,#fff3c4,#e4b33a,#9a6b06)" },
  { id: "silver", label: "Silver", swatch: "linear-gradient(135deg,#ffffff,#c3cad6,#6b7486)" },
  { id: "bronze", label: "Bronze", swatch: "linear-gradient(135deg,#ffd2a6,#c0763b,#6e3a14)" },
  { id: "emerald", label: "Emerald", swatch: "linear-gradient(135deg,#b6f5d8,#21b47c,#065f46)" },
  { id: "midnight", label: "Midnight", swatch: "linear-gradient(135deg,#a5b4fc,#4338ca,#111036)" },
  { id: "sunset", label: "Sunset", swatch: "linear-gradient(135deg,#fda4af,#f97316,#8b5cf6)" },
];

function Crest({ club }: { club: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <img
      src={`/api/team-logo?name=${encodeURIComponent(club)}`}
      alt={`${club} crest`}
      onError={() => setFailed(true)}
      className="card-crest absolute -top-2 -left-6 z-20 size-12 object-contain"
    />
  );
}

// By how many there are, so all of them stay beside the photo and clear of the name under it.
const CREST_SIZE: Record<number, string> = { 2: "size-12", 3: "size-9" };
/** Spec 1840: every team's crest, down the left of the photo. A team with no crest shows its initials, so a
 *  player's second team is never just missing. */
function Crests({ clubs }: { clubs: string[] }) {
  return (
    <div className="absolute -top-2 -left-7 z-20 flex flex-col items-center gap-1">
      {clubs.map((c) => <StackedCrest key={c} club={c} size={CREST_SIZE[clubs.length] ?? "size-7"} />)}
    </div>
  );
}
function StackedCrest({ club, size }: { club: string; size: string }) {
  const [failed, setFailed] = useState(false);
  return failed
    ? <span role="img" aria-label={`${club} crest`} className={`card-number grid place-items-center rounded-full border-2 text-[10px] font-bold ${size}`}>{initials(club)}</span>
    : <img src={`/api/team-logo?name=${encodeURIComponent(club)}`} alt={`${club} crest`} onError={() => setFailed(true)} className={`card-crest rounded-full bg-white object-contain p-1 ${size}`} />;
}

/** Spec 1730: the player's own numbers from the matches the app analysed, where a numbered player carries their name. */
/** Counts kept for My Player have no tackles or interceptions (spec 2610). */
export type CardOwn = { matches: number; counts: Partial<Record<CreditKey, number>> };
const OWN_NAME: Partial<Record<CreditKey, string>> = { goals: "Goals", shots: "Shots", assists: "Assists", passes: "Passes", chances: "Chances", won: "Ball won", saves: "Saves" };
/** Six fit the card: three in each column. A player with saves is a keeper, whose saves say more than ball won. */
const ownSix = (counts: CardOwn["counts"]): CreditKey[] => ["goals", "shots", "assists", "passes", "chances", (counts.saves ?? 0) > 0 ? "saves" : "won"];

/** Reference 03's shield card: headline Moments and Games, then the most frequent tag counts. */
export function PlayerCard({ player, moments, games, caption = "Tag counts, not ratings", own, clubs = playerClubs(player) }: { player: PlayerProfile; moments?: number; games?: number;
  /** What the numbers are, under them (spec 1670: a Veo library's are the team's). */ caption?: string; own?: CardOwn; clubs?: string[] }) {
  const style = player.card_style ?? "classic";
  const totalMoments = moments ?? player.totals.moments;
  const totalGames = games ?? player.totals.matches;
  const six = player.categories.filter((c) => c.name !== "Tagged moments").slice(0, 6);
  const left = six.slice(0, 3);
  const right = six.slice(3, 6);
  const cell = (c: { name: string; count: number }) => (
    <li key={c.name} title={`${c.name}: ${c.count} tagged`} className="flex items-baseline gap-2">
      <span className="text-xl font-bold tabular-nums">{c.count}</span>
      <span className="card-muted text-xs font-semibold tracking-wide">{abbreviate(c.name)}</span>
    </li>
  );
  return (
    <figure
      aria-label={`${player.display_name} player card`}
      data-card-style={style}
      className="player-shield relative mx-auto w-full max-w-[300px] self-start p-[2px] [clip-path:polygon(0_6%,12%_0,88%_0,100%_6%,100%_80%,50%_100%,0_80%)]"
    >
      <div className="player-shield-inner relative px-6 pt-8 pb-16 text-center [clip-path:polygon(0_6%,12%_0,88%_0,100%_6%,100%_80%,50%_100%,0_80%)]">
        <div className="relative mx-auto mb-4 w-fit">
          {clubs.length > 1 ? <Crests clubs={clubs} /> : clubs[0] && <Crest key={clubs[0]} club={clubs[0]} />}
          <PlayerAvatar name={player.display_name} photoUrl={player.photo_url} size={player.photo_url ? "xl" : "lg"} square={Boolean(player.photo_url)} />
          {player.shirt_number && (
            <span className="card-number absolute -right-2 -bottom-2 grid size-9 place-items-center rounded-full border-2 text-sm font-bold">
              {player.shirt_number}
            </span>
          )}
        </div>
        <figcaption className="text-2xl font-extrabold tracking-wide uppercase">{player.display_name}</figcaption>
        {player.position && <p className="card-accent mt-1 text-sm font-semibold">{player.position}</p>}
        <div className="card-rule mx-auto my-4 h-px w-4/5" />
        <dl className="grid grid-cols-2">
          <div className="card-divider border-r pr-4 text-right">
            <dt className="sr-only">Moments</dt>
            <dd className="text-3xl leading-none font-extrabold tabular-nums">{totalMoments}</dd>
            <dd aria-hidden className="card-muted mt-1 text-[11px] font-semibold tracking-[0.18em] uppercase">Moments</dd>
          </div>
          <div className="pl-4 text-left">
            <dt className="sr-only">{totalGames === 1 ? "Game" : "Games"}</dt>
            <dd className="text-3xl leading-none font-extrabold tabular-nums">{totalGames}</dd>
            <dd aria-hidden className="card-muted mt-1 text-[11px] font-semibold tracking-[0.18em] uppercase">{totalGames === 1 ? "Game" : "Games"}</dd>
          </div>
        </dl>
        {six.length > 0 && (
          <div className="mt-4 grid grid-cols-2 gap-x-6">
            <ul className="card-divider space-y-0.5 border-r pr-4 text-right">{left.map(cell)}</ul>
            <ul className="space-y-0.5 text-left">{right.map(cell)}</ul>
          </div>
        )}
        <p className="card-muted mt-3 text-[10px] tracking-wider uppercase opacity-80">{caption}</p>
        {own && <>
          <div className="card-rule mx-auto my-3 h-px w-4/5" />
          <ul aria-label="Own numbers" className="grid grid-flow-col grid-cols-2 grid-rows-3 gap-x-4">
            {ownSix(own.counts).map((key, i) => (
              <li key={key} className={`flex items-baseline gap-1.5 py-px whitespace-nowrap ${i < 3 ? "card-divider justify-end border-r pr-4" : ""}`}>
                <span className="text-xl font-bold tabular-nums">{own.counts[key] ?? 0}</span>
                <span className="card-muted text-[11px] font-semibold tracking-wide uppercase">{OWN_NAME[key]}</span>
              </li>
            ))}
          </ul>
          <p className="card-muted mt-3 text-[10px] tracking-wider uppercase opacity-80">Own numbers from {own.matches} analysed {own.matches === 1 ? "match" : "matches"}</p>
        </>}
      </div>
    </figure>
  );
}
