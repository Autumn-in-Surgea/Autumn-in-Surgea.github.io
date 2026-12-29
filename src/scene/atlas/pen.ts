// All drawings use the same isometric projection. One world unit measures
// 100 drawing units, with the tile centre at (60,60). Paths stay editable
// and are rasterised only once per shared plate, never once per frame.
export const paper = "#fff4d6", straw = "#edbc61", clay = "#bd6040", timber = "#884c36";
export const ink = "#334f54", slate = "#597483", jade = "#32796e";

export class Pen {
  constructor(readonly ctx: CanvasRenderingContext2D) {
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
  }
  path(d: string, fill: string, stroke?: string, weight = 1) {
    const path = new Path2D(d);
    const c = this.ctx;
    c.fillStyle = fill;
    c.fill(path);
    if (stroke) {
      c.lineWidth = weight;
      c.strokeStyle = stroke;
      c.stroke(path);
    }
  }
  line(d: string, color: string, width = 1) {
    const c = this.ctx;
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke(new Path2D(d));
  }
  oval(x: number,y: number,rx: number,ry: number,fill: string, angle=0) {
    const c=this.ctx;
    c.beginPath();
    c.ellipse(x,y,rx,ry,angle,0,2*Math.PI);
    c.fillStyle=fill;
    c.fill();
  }
  transform(a:number,b:number,c:number,d:number,x:number,y:number,draw:()=>void) {
    this.ctx.save();
    this.ctx.transform(a,b,c,d,x,y);
    draw();
    this.ctx.restore();
  }
  at(x: number,y: number,scale: number,draw: () => void, angle = 0, mirror = false) {
    this.ctx.save();
    this.ctx.translate(x,y);
    this.ctx.rotate(angle);
    this.ctx.scale(mirror ? -scale : scale,scale);
    draw();
    this.ctx.restore();
  }
}

export function pin(p: Pen, color: string, x: number, y: number) {
  // A gold edge disappears against yellow enamel at board scale.
  const bright = parseInt(color.slice(1, 3), 16) > 215 && parseInt(color.slice(3, 5), 16) > 190;
  p.path(`M${x-4} ${y-3}h8v5l-4 3l-4 -3Z`,color,bright ? "#825224" : "#f9da8c",1.35);
}
