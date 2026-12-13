import { cityMeter, cityMeterColors } from "../ui/cityMeter";
import type { getCityStats } from "../game";

export interface CityNameplateDetails {
  development: number;
  needed: number;
  units: number;
  capacity: number;
  income: number;
}

export function cityNameplateDetails(stats: ReturnType<typeof getCityStats>): CityNameplateDetails {
  const { population, needed, units, capacity, retained } = stats;
  return { development: population, needed, units, capacity, income: retained };
}

export interface CityNameplateMotion {
  previous: CityNameplateDetails;
  target: CityNameplateDetails;
  pulse: number;
}

export const cityDetailHeight = 61;
export const boardNumberFontSize = 31;
const iconSpace = 30;
const gap = 14;

export function measureCityDetails(ctx: CanvasRenderingContext2D, details: CityNameplateDetails, font: string) {
  const { development, needed, units, capacity, income } = details;
  const populationText = `${units}/${capacity}`;
  const incomeText = String(income);
  const meter = cityMeter(development, needed);
  const detailFont = `600 ${boardNumberFontSize}px ${font}`;
  ctx.font = detailFont;
  const incomeX = iconSpace + ctx.measureText(populationText).width + gap;
  const statsWidth = incomeX + iconSpace + ctx.measureText(incomeText).width;
  const meterWidth = Math.min(206, Math.max(140, statsWidth));
  return {
    populationText, incomeText, incomeX, overLimit: units > capacity,
    statsWidth, detailFont, meter, meterWidth, width: Math.max(meterWidth, statsWidth) + 20,
  };
}

function populationIcon(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  ctx.arc(12, -7, 6.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(0, 2, 24, 11, [9, 9, 2, 2]);
  ctx.fill();
}

function incomeIcon(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5;
    const radius = i % 2 ? 7.6 : 14.5;
    ctx.lineTo(13 + radius * Math.sin(angle), -radius * Math.cos(angle));
  }
  ctx.closePath();
  ctx.fill();
}

export function drawCityDetails(
  ctx: CanvasRenderingContext2D,
  row: ReturnType<typeof measureCityDetails>,
  titleHeight: number,
  width: number,
  motion?: CityNameplateMotion,
) {
  const { previous, target, pulse = 0 } = motion ?? {};
  const populationBounce = previous?.units !== target?.units || previous?.capacity !== target?.capacity ? pulse : 0;
  const incomeBounce = previous?.income !== target?.income ? pulse : 0;
  ctx.save();
  ctx.font = row.detailFont;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.translate((width - row.statsWidth) / 2, titleHeight + 40);
  ctx.save();
  ctx.translate(0, -populationBounce * 3);
  ctx.fillStyle = row.overLimit ? cityMeterColors.deficit : cityMeterColors.population;
  populationIcon(ctx);
  ctx.fillText(row.populationText, iconSpace, 1);
  ctx.restore();
  ctx.translate(row.incomeX, -incomeBounce * 3);
  ctx.fillStyle = "#ffdc89";
  incomeIcon(ctx);
  ctx.fillText(row.incomeText, iconSpace, 1);
  ctx.restore();

  const barLeft = (width - row.meterWidth) / 2;
  const height = 14;
  const top = titleHeight + 5;
  const { cells, deficit } = row.meter;
  const stride = row.meterWidth / cells.length;
  const divider = Math.min(6, stride * 0.24);
  const cellWidth = stride - divider;
  ctx.fillStyle = cityMeterColors.track;
  ctx.beginPath();
  ctx.roundRect(barLeft - 2, top - 3, row.meterWidth + 4, height + 6, 4);
  ctx.fill();
  for (const [index, fill] of cells.entries()) {
    const x = barLeft + stride * index + divider / 2;
    ctx.fillStyle = cityMeterColors.empty;
    ctx.fillRect(x, top, cellWidth, height);
    if (!fill) continue;
    const changing = previous && target && (previous.needed !== target.needed ||
      (index >= Math.min(previous.development, target.development) &&
        index < Math.max(previous.development, target.development)));
    const lift = changing ? pulse * 3 : 0;
    ctx.fillStyle = deficit ? cityMeterColors.deficit : cityMeterColors.development;
    ctx.fillRect(x, top - lift, cellWidth * fill, height + lift);
  }
}
