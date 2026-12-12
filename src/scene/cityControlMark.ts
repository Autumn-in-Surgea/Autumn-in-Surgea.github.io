import { getCityControl } from "../game/story/control";
import type { RoadCuts } from "../game/story/roadCuts";
import type { City, GameState } from "../game/types";
import { boardColorForOwner } from "./factionModels";

export interface CityControlMark {
  status: "动摇" | "失联" | "断路" | "被围";
  flag?: string;
  tax: number;
}

// The mark shares the existing city title. It must also work on foreign
// cities and when the player hides the extra population and income rows.
export function cityControlMark(game: GameState, city: City, cuts?: RoadCuts): CityControlMark | undefined {
  // Show the cause of an imposed cap before its resulting control band.
  const report = getCityControl(game, city, cuts);
  if (!report) return;
  if (report.blockaded) {
    if (report.recipient === null) return { status: "断路", tax: 0 };
    return { status: "断路", flag: boardColorForOwner(game.players, report.recipient), tax: report.tax };
  }
  if (report.besieged) return { status: "被围", tax: 0 };
  if (report.band === "动摇" || report.band === "失联") return { status: report.band, tax: 0 };
}

const taxDigitsWidth = (mark: CityControlMark) => String(mark.tax).length * 19;

export function cityMarkWidth(mark?: CityControlMark, hasDetails = false) {
  if (!mark) return 0;
  return mark.flag && !hasDetails ? 159 + taxDigitsWidth(mark) : 74;
}

export function drawCityControlMark(
  ctx: CanvasRenderingContext2D,
  mark: CityControlMark,
  left: number,
  titleHeight: number,
  font: string,
  hasDetails: boolean,
) {
  const warning = mark.status !== "动摇";
  ctx.save();
  ctx.translate(left, titleHeight / 2);
  ctx.fillStyle = warning ? "#933431" : "#80501c";
  ctx.beginPath();
  ctx.roundRect(0,-19,68,38,6);
  ctx.fill();
  ctx.fillStyle = warning ? "#ffede3" : "#ffe9a3";
  ctx.font = `700 29px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(mark.status,34,1);
  if (mark.flag && !hasDetails) drawCityTax(ctx, mark.flag, 103 + taxDigitsWidth(mark), 0, `税${mark.tax}`);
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
