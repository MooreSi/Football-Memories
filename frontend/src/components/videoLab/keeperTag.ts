import { KEEPER, type TagSeen } from "./squadNumbers";

type Ring = { team?: string | null; role?: string | null } | undefined;

/** App spec 2320: the numbers in the picture, with our goalkeeper's tag handed on. When the tracker gives him a new label the
 *  tag stays with the old one for a moment, which is in no picture, and he had none one look in thirty: then it is his who
 *  has his ring. With no tag about, a ring alone says nothing (it was a coach's in a grey coat), and two rings do not say which. */
export function withKeeper(tags: Map<number, TagSeen>, inPicture: number[], ring: (follow: number) => Ring): Map<number, TagSeen> {
  const here = new Set(inPicture), held = [...tags].filter(([, t]) => t.player === KEEPER);
  if (!held.length || held.some(([follow]) => here.has(follow))) return tags;
  const his = [...here].filter(f => { const r = ring(f); return r?.team === "own" && r.role === "goalkeeper"; });
  return his.length === 1 && !tags.has(his[0]) ? new Map([...tags, [his[0], held[0][1]]]) : tags;
}
