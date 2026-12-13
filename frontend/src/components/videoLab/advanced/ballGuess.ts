import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BASE, csrfToken, useLabBase } from "../useLabData";

/** Spec 1130: whether the Lab draws the worker's guessed ball in gaps. Off until the admin turns it
 * on; saved by the gateway (`/ball-guess`). Unreadable or missing reads as off. */
const KEY = ["video-lab-ball-guess"];
const isGuess = (v: unknown): v is { show: boolean } => !!v && typeof v === "object" && typeof (v as { show?: unknown }).show === "boolean";

export function useBallGuess() {
  const base = useLabBase();
  const query = useQuery({
    queryKey: base === BASE ? KEY : [...KEY, base], retry: false, staleTime: 60_000,
    queryFn: async () => {
      const r = await fetch(`${base}/ball-guess`, { credentials: "same-origin", cache: "no-store" });
      if (!r.ok) throw new Error("Guessed ball setting unavailable");
      const value: unknown = await r.json();
      if (!isGuess(value)) throw new Error("Guessed ball setting invalid");
      return value;
    },
  });
  return { ...query, show: query.data?.show ?? false };
}

export function useSaveBallGuess() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (show: boolean) => {
      const r = await fetch(`${BASE}/ball-guess`, {
        method: "PUT", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": await csrfToken() },
        body: JSON.stringify({ show }),
      });
      if (r.status === 403) throw new Error("Only the admin can change these settings.");
      if (!r.ok) throw new Error("The setting could not be saved.");
      const value: unknown = await r.json();
      if (!isGuess(value)) throw new Error("The setting could not be saved.");
      return value;
    },
    onSuccess: data => client.setQueryData(KEY, data),
  });
}
