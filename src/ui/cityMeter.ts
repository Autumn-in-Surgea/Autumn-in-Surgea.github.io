export const cityMeterColors = {
  development: "#f0bc59",
  empty: "#89a6ba",
  track: "#102331",
  deficit: "#ff9580",
  dot: "#102331",
  rim: "#fff9e7",
} as const;

/** Development paints the background. Each regular home unit adds a dot
 * even on empty or damaged cells. Both the board and panels use this grid. */
export function cityMeter(development: number, needed: number, units: number) {
  // Wrap large cities. For extreme imported levels show an exact count
  // alongside a proportional track instead of allocating a cell per level.
  const compressed = needed > 24;
  const slots = compressed ? 12 : Math.max(1, needed);
  const rows = slots > 12 ? 2 : 1;
  const columns = Math.ceil(slots / rows);
  const stride = Math.max(19, 140 / columns);
  const gap = Math.min(5, stride * .19);
  const width = Math.round(columns * stride);
  const height = rows * 29 + 2;
  const filled = Math.abs(development) * (compressed ? slots / needed : 1);
  const cells = Array.from({ length: slots }, (_, index) => ({
    x: index % columns * stride + gap / 2,
    y: Math.floor(index / columns) * 29 + 3,
    width: stride - gap,
    height: 25,
    fill: Math.max(0, Math.min(1, filled - index)),
    occupied: !compressed && index < units,
  }));
  return {
    cells, width, height, compressed, overLimit: units > needed,
    color: development < 0 ? cityMeterColors.deficit : cityMeterColors.development,
    radius: Math.min(7.5, (stride - gap) * .31),
  };
}
