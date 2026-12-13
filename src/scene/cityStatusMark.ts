import type { getCityStats } from "../game";

type Access = Pick<ReturnType<typeof getCityStats>, "blockaded" | "roadId">;
export type CityStatusMark = "断路" | "被围";

export function cityStatusMark(stats: Access, own: boolean, visibleSiege: boolean): CityStatusMark | undefined {
  if (visibleSiege) return "被围";
  if (own ? stats.blockaded : stats.roadId !== undefined) return "断路";
}

export const cityMarkWidth = (mark?: CityStatusMark) => mark ? 42 : 0;

// Keep the same small footprint with or without the city data row.
export function drawCityStatusMark(ctx: CanvasRenderingContext2D, mark: CityStatusMark, left: number, titleHeight: number) {
  ctx.save();
  ctx.translate(left + 17, titleHeight / 2);
  ctx.fillStyle = mark === "被围" ? "#b42e31" : "#f1bd58";
  ctx.beginPath();
  ctx.roundRect(-18, -18, 36, 36, 8);
  ctx.fill();
  if (mark === "被围") {
    ctx.fillStyle = "#fff2cb";
    ctx.beginPath();
    ctx.moveTo(-3, -14);
    ctx.bezierCurveTo(2, -12, 6, -6, 5, -1);
    ctx.lineTo(9, -5);
    ctx.bezierCurveTo(15, 6, 8, 13, 0, 13);
    ctx.bezierCurveTo(-12, 13, -14, 3, -8, -4);
    ctx.lineTo(-6, 0);
    ctx.bezierCurveTo(-2, -4, -1, -9, -3, -14);
    ctx.fill();
  } else {
    // Two visibly separated links, aligned with the Unlink icon in the panel.
    ctx.rotate(-Math.PI / 4);
    ctx.strokeStyle = "#402b14";
    ctx.lineWidth = 4.5;
    ctx.lineCap = "round";
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.moveTo(4, -6);
      ctx.lineTo(9, -6);
      ctx.arc(9, 0, 6, -Math.PI / 2, Math.PI / 2);
      ctx.lineTo(4, 6);
      ctx.stroke();
      ctx.rotate(Math.PI);
    }
  }
  ctx.restore();
}
