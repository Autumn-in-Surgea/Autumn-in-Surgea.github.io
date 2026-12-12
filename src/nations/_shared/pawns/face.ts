import { CanvasTexture, SRGBColorSpace } from "three";
import type { NationId } from "../../types";

// The sixth column stays white for the rest of each miniature. The two rows
// carry the same painting with open and closed lids, sharing the same UVs.
const columns = 6;
const faces = {
  imperia:  { column: 0, iris: "#8464ff", light: "#f7adff", hair: "#342447", slope: -3 },
  determia: { column: 1, iris: "#198ee5", light: "#74fff2", hair: "#675d81", slope: -8 },
  nosta:    { column: 2, iris: "#46ae89", light: "#ffe793", hair: "#a55234", slope: 4 },
  ida:      { column: 3, iris: "#f4553a", light: "#ffd744", hair: "#76243b", slope: 3 },
  rina:     { column: 4, iris: "#059aaf", light: "#8affd8", hair: "#1c344a", slope: 0 },
} satisfies Record<NationId, unknown>;

export const blankUV = [(columns - .5) / columns, .75] as const;
export function portraitUV(nation: NationId, x: number, y: number) {
  return [(faces[nation].column + .5 + x / .44) / columns, .75 + y / .72] as const;
}

type Painter = CanvasRenderingContext2D;
type Swatch = string | CanvasGradient;
function oval(c: Painter, fill: Swatch, x: number, y: number, w: number, h = w, tilt = 0) {
  c.beginPath();
  c.ellipse(x,y,w,h,tilt,0,2*Math.PI);
  c.fillStyle = fill;
  c.fill();
}

function stroke(c: Painter, color: string, width: number, points: string) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke(new Path2D(points));
}

function fill(c: Painter, color: string, points: string) {
  c.fillStyle = color;
  c.fill(new Path2D(points));
}

// Artwork in a 440 × 360 coordinate system. Eyelashes and irises keep a strong
// outline at board zoom. Specular dots face the same light across both eyes.
function paint(c: Painter, nation: NationId, blink: boolean) {
  const look = faces[nation], lash = "#20182f";
  c.lineCap = "round";
  const flesh = c.createRadialGradient(220,221,61,220,217,192);
  flesh.addColorStop(0,"#fff5df");
  flesh.addColorStop(.65,"#ffdec6");
  flesh.addColorStop(1,"#e6987f");
  c.fillStyle = flesh;
  c.fillRect(0,0,440,360);
  for (const s of [-1,1]) {
    c.save();
    c.translate(220,184);
    c.scale(s,1);

    const blush = c.createRadialGradient(124,76,0,124,76,47);
    blush.addColorStop(0,"#fd777a99");
    blush.addColorStop(1,"#ff878b00");
    oval(c,blush,124,76,49,29);
    for (const dx of [0,11,22]) {
      c.beginPath();
      c.strokeStyle = "#eb7172bb";
      c.lineWidth = 3;
      c.moveTo(109+dx,82);
      c.lineTo(116+dx,73);
      c.stroke();
    }
    c.translate(85,25);
    c.rotate(look.slope / 140);
    stroke(c,look.hair,6,"M-32 -61 Q-8 -80 27 -65");
    if (blink) {
      stroke(c,lash,10,"M-41 16 Q-1 -20 41 11 L50 6");
      c.restore();
      continue;
    }

    fill(c,"#fffdf7","M-47 1 Q-42 -40 5 -39 Q40 -40 49 -11 C51 27 32 45 0 46 Q-44 45 -47 1");
    c.save();
    c.clip(new Path2D("M-48 -42 H47 V1 Q39 47 -3 47 Q-45 47 -48 1Z"));
    oval(c,lash,-1,1,40,48);
    const iris = c.createLinearGradient(0,-29,0,43);
    iris.addColorStop(0,lash);
    iris.addColorStop(.31,"#31214f");
    iris.addColorStop(.71,look.iris);
    iris.addColorStop(1,look.light);
    oval(c,iris,-1,2,35,42);
    oval(c,"#211733",-1,-6,19,32);
    oval(c,look.light,1,34,17,5);
    oval(c,"#ffffff",s*16-2,-16,11,12);
    oval(c,"#fffde4",-s*19-2,16,5.8);
    fill(c,"#fffde1","M-5 20 L-2 25 L4 27 L-2 29 L-5 35 L-7 29 L-13 27 L-7 25Z");
    c.restore();

    fill(c,lash,"M-49 6 C-44 -38 -16 -54 25 -45 Q45 -42 56 -51 L48 -38 L63 -39 L49 -26 Q54 1 37 22 C48 -10 24 -33 -2 -32 Q-36 -32 -49 6Z");
    stroke(c,"#723846",3,"M-20 43 Q9 53 28 39");
    c.restore();
  }
  // A reserved smile, a level line or an open grin reflect the five courts.
  c.translate(0,2);
  if (nation === "ida") {
    fill(c,"#84394f","M193 276 Q220 281 247 276 Q243 304 220 303 Q199 302 193 276");
    oval(c,"#ff8590",220,295,14,6);
  } else if (nation === "determia") {
    oval(c,"#843951",220,282,11,8);
    oval(c,"#f78c92",220,285,7,4);
  } else {
    stroke(c,"#84394f",5,nation === "nosta" ? "M196 277 Q220 301 244 277" : "M197 279 Q220 296 243 279");
  }
}

let textures: [CanvasTexture, CanvasTexture] | undefined;
export function portraitTexture(blink = false) {
  if (!textures) {
    const surface = document.createElement("canvas");
    const width = 320;
    surface.width = width * columns;
    surface.height = width * 2;
    const context = surface.getContext("2d")!;
    context.fillStyle = "white";
    context.fillRect(0,0,surface.width,surface.height);
    for (const id of Object.keys(faces) as NationId[]) {
      for (const row of [0,1]) {
        context.save();
        context.translate(faces[id].column*width, row*width);
        context.scale(width/440,width/360);
        paint(context,id,row === 1);
        context.restore();
      }
    }
    const eyes = new CanvasTexture(surface);
    eyes.colorSpace = SRGBColorSpace;
    eyes.anisotropy = 4;
    const closed = eyes.clone();
    closed.offset.y = -.5;
    textures = [eyes,closed];
  }
  return textures[blink ? 1 : 0];
}
