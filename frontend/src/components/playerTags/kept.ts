import { type Dispatch, type SetStateAction, useCallback, useState } from "react";

/* App spec 1850: Player Tags plays a match as one game, though it was analysed in stretches that each have their own
 * film and workspace. What somebody has chosen or typed (the view, the speed, a name half written) is held by the page,
 * so it is still there when the next stretch takes over. */
export type Kept = { values: Record<string, unknown>; set: Dispatch<SetStateAction<Record<string, unknown>>> };

/** Like useState, but held by the page where there is one to hold it. */
export function useKept<T>(kept: Kept | undefined, key: string, first: T): [T, Dispatch<SetStateAction<T>>] {
  const [own, setOwn] = useState<T>(first), set = kept?.set;
  const keep = useCallback<Dispatch<SetStateAction<T>>>(next => {
    if (!set) return setOwn(next);
    set(all => { const was = (key in all ? all[key] : first) as T; return { ...all, [key]: typeof next === "function" ? (next as (was: T) => T)(was) : next }; });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [set, key]);
  return [kept ? (key in kept.values ? kept.values[key] as T : first) : own, keep];
}
