import { Link } from "react-router-dom";
import { PlayerReelPicker } from "../components/reels/PlayerReelPicker";

/** Spec 1310 (owner request 2026-12-15): a highlight reel of one player's moments. */
export function PlayerReelPage() {
  return (
    <div className="space-y-6">
      <header>
        <Link to="/clips" className="text-sm text-fg-muted hover:text-fg">← Clips</Link>
        <p className="screen-eyebrow mt-3">HIGHLIGHT REEL STUDIO</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">Player reel</h1>
        <p className="mt-1 text-sm text-fg-muted">Choose a player, a kind of moment and how many games. The Reel Studio adds the cards and transitions.</p>
      </header>
      <PlayerReelPicker />
    </div>
  );
}
