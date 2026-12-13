export const cityMeterColors = {
  development: "#f0bc59",
  population: "#80ddc8",
  empty: "#7893a6",
  track: "#102331",
  deficit: "#ff9580",
} as const;

/** Only development fills this track. Compress very high imported levels
 * proportionally instead of drawing subpixel dividers or allocating huge arrays. */
export function cityMeter(development: number, needed: number) {
  const slots = Math.min(12, Math.max(1, Math.trunc(needed)));
  const filled = Math.abs(development) / Math.max(1, needed) * slots;
  return {
    cells: Array.from({ length: slots }, (_, index) => Math.max(0, Math.min(1, filled - index))),
    deficit: development < 0,
  };
}
