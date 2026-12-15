import { cityMeter, cityMeterColors } from "../ui/cityMeter";
import type { getCityStats, Tile } from "../game";

const street = { x: .5, y: 1 };
const raised = { x: .5, y: -.2 };
const besideGarrison = { x: .88, y: -1.08 };

/** The camera looks along the board diagonal. With a pawn immediately in
 * front of the town, keep the meter above its face. A garrison stands on
 * the right, so tuck the plate beside it, above the neighbouring figures. */
export function cityNameplateAnchor(tile: Pick<Tile, "id" | "x" | "y">, size: number, occupied: ReadonlySet<number>) {
  if (tile.x === 0 || tile.y === size - 1 || !occupied.has(tile.id + size - 1)) return street;
  return occupied.has(tile.id) ? besideGarrison : raised;
}

export interface CityNameplateDetails {
  development: number;
  needed: number;
  units: number;
  income: number;
}

export function cityNameplateDetails(stats: ReturnType<typeof getCityStats>): CityNameplateDetails {
  const { population, needed, units, retained } = stats;
  return { development: population, needed, units, income: retained };
}

export interface CityNameplateMotion {
  previous: CityNameplateDetails;
  target: CityNameplateDetails;
  pulse: number;
}

export const boardNumberFontSize = 31;
const iconSpace = 32;
const gap = 14;

export function measureCityDetails(ctx: CanvasRenderingContext2D, details: CityNameplateDetails, font: string) {
  const { development, needed, units, income } = details;
  const meter = cityMeter(development, needed, units);
  const incomeText = String(income);
  const detailFont = `600 ${boardNumberFontSize}px ${font}`;
  ctx.font = detailFont;
  const populationText = meter.compressed || meter.overLimit ? `${units}/${needed}` : "";
  const incomeX = populationText ? ctx.measureText(populationText).width + gap : 0;
  const statsWidth = incomeX + iconSpace + ctx.measureText(incomeText).width;
  return {
    populationText, incomeText, incomeX, statsWidth, detailFont, meter,
    titleInset: statsWidth + gap, width: meter.width + 14, height: meter.height + 7,
  };
}

function incomeIcon(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5;
    const radius = i % 2 ? 7.6 : 14.5;
    ctx.lineTo(13 + radius * Math.sin(angle), -radius * Math.cos(angle));
  }
  ctx.closePath();
  ctx.stroke();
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
  const { meter } = row;
  const incomeBounce = previous?.income !== target?.income ? pulse : 0;
  ctx.save();
  ctx.font = row.detailFont;
  ctx.lineWidth = 5;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#102331e6";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.translate(width - 11 - row.statsWidth, titleHeight / 2);
  if (row.populationText) {
    ctx.fillStyle = meter.overLimit ? cityMeterColors.deficit : cityMeterColors.rim;
    ctx.strokeText(row.populationText, 0, 1);
    ctx.fillText(row.populationText, 0, 1);
  }
  ctx.translate(row.incomeX, -incomeBounce * 3);
  ctx.fillStyle = "#ffdc89";
  incomeIcon(ctx);
  ctx.strokeText(row.incomeText, iconSpace, 1);
  ctx.fillText(row.incomeText, iconSpace, 1);
  ctx.restore();

  ctx.save();
  ctx.translate((width - meter.width) / 2, titleHeight + 1);
  ctx.fillStyle = cityMeterColors.track;
  ctx.beginPath();
  ctx.roundRect(-1, 0, meter.width + 2, meter.height, 5);
  ctx.fill();
  for (const [index, cell] of meter.cells.entries()) {
    const { x, y, width, height, fill, occupied } = cell;
    ctx.fillStyle = cityMeterColors.empty;
    ctx.fillRect(x, y, width, height);
    if (fill) {
      const changing = previous && target && (previous.needed !== target.needed ||
        (index >= Math.min(previous.development, target.development) &&
          index < Math.max(previous.development, target.development)));
      const lift = changing ? pulse * 3 : 0;
      ctx.fillStyle = meter.color;
      ctx.fillRect(x, y - lift, width * fill, height + lift);
    }
    if (occupied) {
      const radius = meter.radius * (previous && index >= previous.units ? 1 + .2 * pulse : 1);
      ctx.beginPath();
      ctx.arc(x + width / 2, y + height / 2, radius, 0, Math.PI * 2);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = cityMeterColors.rim;
      ctx.fillStyle = cityMeterColors.dot;
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}
