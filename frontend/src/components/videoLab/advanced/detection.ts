import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BASE, csrfToken, useLabBase } from "../useLabData";

/** Spec 1080: the Video Lab's Advanced switches, saved by the gateway. Everything is on by default. */
export type Detection = { ball_follows_player: boolean; new_ball_model: boolean; new_detector: boolean };
export const DETECTION_DEFAULTS: Detection = { ball_follows_player: true, new_ball_model: true, new_detector: true };
const KEY = ["video-lab-detection"];

const isDetection = (v: unknown): v is Detection => !!v && typeof v === "object"
  && (["ball_follows_player", "new_ball_model", "new_detector"] as const).every(k => typeof (v as Detection)[k] === "boolean");

/** The saved switches. Until they load, or where the gateway has none, the defaults (all on). */
export function useDetection() {
  const base = useLabBase();
  const query = useQuery({
    queryKey: base === BASE ? KEY : [...KEY, base], retry: false, staleTime: 60_000,
    queryFn: async () => {
      const r = await fetch(`${base}/detection`, { credentials: "same-origin", cache: "no-store" });
      if (!r.ok) throw new Error("Detection settings unavailable");
      const value: unknown = await r.json();
      if (!isDetection(value)) throw new Error("Detection settings invalid");
      return value;
    },
  });
  return { ...query, settings: query.data ?? DETECTION_DEFAULTS };
}

export function useSaveDetection() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (next: Detection) => {
      const r = await fetch(`${BASE}/detection`, {
        method: "PUT", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": await csrfToken() },
        body: JSON.stringify(next),
      });
      if (r.status === 403) throw new Error("Only the admin can change these settings.");
      if (!r.ok) throw new Error("The setting could not be saved.");
      const value: unknown = await r.json();
      if (!isDetection(value)) throw new Error("The setting could not be saved.");
      return value;
    },
    onSuccess: data => client.setQueryData(KEY, data),
  });
}
