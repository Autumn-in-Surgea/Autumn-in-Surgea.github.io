import { easeInOut, pickUpPulse } from "./motion";
import { exchangePause, riseSeconds, sinkSeconds, type ModelExchange } from "../store/structurePlayback";

function riseProgress(phase: ModelExchange, elapsed: number) {
  const start = phase === "replace" ? sinkSeconds + exchangePause : 0;
  return phase === "sink" ? 0 : (elapsed - start) / riseSeconds;
}

export function structureStretch(phase: ModelExchange, elapsed: number) {
  const progress = riseProgress(phase,elapsed);
  if (progress <= .32 || progress >= 1) return 0;
  return -.155 * pickUpPulse((progress-.32)*.38/.68);
}

/** Fraction of a model's height above the tile, sampled on a shared action clock. */
export function exposedHeight(phase: ModelExchange, incoming: boolean, elapsed: number, spring = false) {
  // Seat the base before the crest rebounds. Roads keep the full rise.
  if (incoming) return easeInOut(riseProgress(phase,elapsed) / (spring ? .64 : 1));
  return phase === "rise" ? 0 : 1 - easeInOut(elapsed / sinkSeconds);
}
