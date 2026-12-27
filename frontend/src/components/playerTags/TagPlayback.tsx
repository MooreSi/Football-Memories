import { type RefObject, useEffect, useState } from "react";
import { Button } from "../ui/Button";

const SPEEDS = [[0.25, "Quarter speed", "¼×"], [0.5, "Half speed", "½×"], [1, "Normal speed", "1×"]] as const;
const small = "px-2 py-1 text-xs";

/** App spec 1720: slow motion and five-second steps under the Player Tags video, for telling two players apart.
 *  `view` is which film is showing: each is its own video, so the speed is set again when it changes. */
export function TagPlayback({ video, view, onTime }: { video: RefObject<HTMLVideoElement | null>; view: string; onTime: (t: number) => void }) {
  const [speed, setSpeed] = useState(1);
  useEffect(() => {
    const player = video.current;
    if (!player) return;
    const set = () => { player.playbackRate = speed; };
    set();
    // A film that has just been swapped in starts at normal speed once it loads.
    player.addEventListener("loadedmetadata", set);
    return () => player.removeEventListener("loadedmetadata", set);
  }, [video, speed, view]);
  const step = (by: number) => {
    const player = video.current;
    if (!player) return;
    player.currentTime = Math.max(0, player.currentTime + by);
    onTime(player.currentTime);
  };
  return <span role="group" aria-label="Speed and steps" className="flex flex-wrap items-center gap-1">
    <Button className={small} aria-label="Back 5 seconds" title="Back 5 seconds" onClick={() => step(-5)}>−5 s</Button>
    <Button className={small} aria-label="Forward 5 seconds" title="Forward 5 seconds" onClick={() => step(5)}>+5 s</Button>
    {SPEEDS.map(([rate, name, label]) => <Button key={rate} className={small} variant={speed === rate ? "primary" : undefined} aria-pressed={speed === rate} aria-label={name} title={name} onClick={() => setSpeed(rate)}>{label}</Button>)}
  </span>;
}
