import { useEffect, useRef, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { analysedBase, type TrialMatch } from "../../api/analysedMatches";
import { getAnalysed } from "../../api/analysedFiles";
import { ACTIVE_ROW } from "../match/statsUi";
import type { RailPlayer } from "./railPlayers";

/** A named group of a match rail, as a Hudl match's: players first, then the moments. */
export function RailGroup({ heading, children }: { heading: string; children: ReactNode }) {
  return <div role="group" aria-label={heading}><p className="border-t border-line px-4 pt-3 pb-1 text-[10px] font-semibold tracking-[0.18em] text-fg-subtle uppercase">{heading}</p>{children}</div>;
}
export function RailRow({ on, count, onClick, children }: { on: boolean; count: number; onClick: () => void; children: ReactNode }) {
  return <button type="button" className={`flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs uppercase ${on ? ACTIVE_ROW : "text-fg-muted hover:bg-white/5"}`} aria-pressed={on} onClick={onClick}>
    <span className="flex min-w-0 items-baseline gap-2">{children}</span><span>{count}</span></button>;
}
export function RailPlayers({ players, picked, onPick, loading = false }: { players: RailPlayer[]; picked: string[]; onPick: (player: string) => void; loading?: boolean }) {
  if (!players.length) return loading ? <RailGroup heading="Players"><p role="status" className="px-4 py-3 text-xs text-fg-subtle">Working out who did what…</p></RailGroup> : null;
  return <RailGroup heading="Players">{players.map(p => <RailRow key={p.player} on={picked.includes(p.player)} count={p.count} onClick={() => onPick(p.player)}>
    <span className="truncate">{p.label}</span>{p.shirt && <span className="shrink-0 opacity-70" title={`Shirt ${p.shirt}`}>{p.shirt}</span>}</RailRow>)}</RailGroup>;
}

const EVERY_MS = 60_000;
/** While a match is open: when its players are read again, or an answer about them changes, the players are worked out again,
 *  so the rail, the numbers on the video and Player Stats follow without a reload. The names are asked for as often. */
export function useFreshPlayers(match: TrialMatch | undefined): void {
  const qc = useQueryClient(), wanted = match && match.record.match.provider !== "hudl" ? match : undefined;
  const now = useQuery({ queryKey: ["match-players-version", wanted?.id], enabled: !!wanted, retry: false, refetchInterval: EVERY_MS, staleTime: 0,
    queryFn: async () => { void qc.invalidateQueries({ queryKey: ["match-player-names", wanted!.id] }); return JSON.stringify(await getAnalysed<unknown>(`${analysedBase(wanted!.record.id)}/players`)); } });
  const seen = useRef<string | null>(null);
  useEffect(() => {
    if (!now.data) return;
    if (seen.current !== null && seen.current !== now.data) void qc.invalidateQueries({ queryKey: ["match-players", "shared", wanted?.id] });
    seen.current = now.data;
  }, [now.data, wanted?.id, qc]);
}
