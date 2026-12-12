import { controlBand, getCityControl } from "../game/story/control";
import type { City, GameState } from "../game/types";
import { boardColorForOwner } from "./factionModels";

export interface CityControlMark {
  status: "动摇" | "失联";
  flag?: string;
  tax: number;
}

// The mark shares the existing city title. It must also work on foreign
// cities and when the player hides the extra population and income rows.
export function cityControlMark(game: GameState, city: City): CityControlMark | undefined {
  if (!game.story || city.owner === null || !city.control) return;
  const status = controlBand(city.control.value);
  if (status === "稳固") return;
  // A saved claim can cease to pay immediately on retreat or peace.
  const report = city.control.recipient === null ? null : getCityControl(game, city);
  if (report?.recipient == null || report.tax <= 0) return { status, tax: 0 };
  return { status, flag: boardColorForOwner(game.players, report.recipient), tax: report.tax };
}

export function cityMarkWidth(mark?: CityControlMark, hasDetails = false) {
  if (!mark) return 0;
  return mark.flag && !hasDetails ? 159 : 74;
}

export function drawCityControlMark(
  ctx: CanvasRenderingContext2D,
  mark: CityControlMark,
  left: number,
  titleHeight: number,
  font: string,
  hasDetails: boolean,
) {
  const isolated = mark.status === "失联";
  ctx.save();
  ctx.translate(left, titleHeight / 2);
  ctx.fillStyle = isolated ? "#933431" : "#80501c";
  ctx.beginPath();
  ctx.roundRect(0,-19,68,38,6);
  ctx.fill();
  ctx.fillStyle = isolated ? "#ffede3" : "#ffe9a3";
  ctx.font = `700 29px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(mark.status,34,1);
  if (mark.flag && !hasDetails) drawCityTax(ctx,mark.flag,103,0,"税");
  ctx.restore();
}

// The tax arrow terminates at the receiving player's flag. The label can
// live beside the city name or share the existing income row.
export function drawCityTax(ctx: CanvasRenderingContext2D, flag: string, x: number, y: number, text: string) {
  ctx.save();
  ctx.translate(x,y);
  ctx.fillStyle = "#ffdf98";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText(text,-2,1);
  ctx.strokeStyle = "#ffdf98";
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(2,0);
  ctx.lineTo(18,0);
  ctx.moveTo(11,-8);
  ctx.lineTo(19,0);
  ctx.lineTo(11,8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(27,15);
  ctx.lineTo(27,-14);
  ctx.lineTo(51,-14);
  ctx.lineTo(51,4);
  ctx.lineTo(27,4);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#fffbec";
  ctx.fillStyle = flag;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
