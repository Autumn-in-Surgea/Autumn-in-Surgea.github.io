import { createContext, useContext, useLayoutEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";

// Combat, construction, movement, labels and playback barriers advance together.
export const actionRate = 1.52;
export interface PlaybackClock {
  time: number;
}
export const PlaybackContext = createContext<PlaybackClock>({ time: 0 });
export const usePlaybackClock = () => useContext(PlaybackContext);

/** An expensive map update must not consume a shot's entire flight before its first paint. */
export function useBoardClock(session: string, replayRate = 1) {
  const clock = useMemo(() => ({ time: 0 }), []);
  useLayoutEffect(() => {
    clock.time = 0;
  }, [clock, session]);
  useFrame((_, delta) => {
    if (!document.hidden) clock.time += Math.min(delta * actionRate, 0.078) * replayRate * 1000;
  }, -2);
  return clock;
}
