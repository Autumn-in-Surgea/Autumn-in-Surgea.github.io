import { CanvasTexture, SRGBColorSpace } from "three";
import type { HeroId } from "../../../game/types";
import type { NationId } from "../../types";
import { storyPalette } from "./storyPalette";

// The last column stays white for the rest of each miniature. All three
// expressions share the same cheek projection and the original model UVs.
export type FaceExpression = "open" | "blink" | "defeated";
const faces = {
  imperia:  { iris: "#8464ff", light: "#f7adff", hair: "#342447", slope: -3 },
  determia: { iris: "#198ee5", light: "#74fff2", hair: "#675d81", slope: -8 },
  nosta:    { iris: "#46ae89", light: "#ffe793", hair: "#a55234", slope: 4 },
  ida:      { iris: "#f4553a", light: "#ffd744", hair: "#76243b", slope: 3 },
  rina:     { iris: "#059aaf", light: "#8affd8", hair: "#1c344a", slope: 0 },
} satisfies Record<NationId, unknown>;

const nations = Object.keys(faces) as NationId[];
const characters = Object.keys(storyPalette) as HeroId[];
const portraits = { ...faces, ...storyPalette };
export function portraitLayout(nation: NationId, heroId?: HeroId) {
  const columns = (heroId ? characters : nations).length + 1;
  const column = heroId ? characters.indexOf(heroId) : nations.indexOf(nation);
  return {
    blankUV: [(columns - .5) / columns, .75] as const,
    portraitUV: (x: number, y: number) =>
      [(column + .5 + x / .44) / columns, .75 + y / .72] as const,
  };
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
function paint(c: Painter, id: NationId | HeroId, expression: FaceExpression) {
  const look = portraits[id], lash = "#20182f";
  const mature = id === "batu" || id === "eugene";
  c.lineCap = "round";
  const flesh = c.createRadialGradient(220,221,61,220,217,192);
  flesh.addColorStop(0,id === "batu" ? "#ce8951" : "#fff5df");
  flesh.addColorStop(.65,id === "batu" ? "#aa603f" : "#ffdec6");
  flesh.addColorStop(1,id === "batu" ? "#74342c" : "#e6987f");
  c.fillStyle = flesh;
  c.fillRect(0,0,440,360);
  for (const s of [-1,1]) {
    c.save();
    c.translate(220,184);
    c.scale(s,1);

    c.save();
    if (mature) c.globalAlpha = .15;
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
    c.restore();
    if (id === "yuqian") {
      oval(c,"#80517662",88,57,53,28);
      stroke(c,"#975564",3,"M55 74 Q96 93 132 69");
    }
    if (mature) {
      stroke(c,"#61302b8c",4,"M118 57 L144 65 M119 66 L135 74");
      if (id === "batu") {
        stroke(c,"#622a268c",4,"M20 -10 L11 -35 M32 -16 L31 -28 M37 65 Q24 74 31 90");
        // The beard follows the jaw on the same UV surface as the eyes.
        fill(c,"#52454bde","M-1 120 Q101 125 180 70 L180 168 H-1Z");
        fill(c,"#b6a394","M-1 140 L9 125 L12 134 L30 122 L30 136 L64 120 L58 136 L89 123 L87 137 L132 115 V166 H-1Z");
        fill(c,"#544249","M0 83 Q34 71 54 107 L23 93 L27 99 L0 90Z");
        for (let i=0;i<7;i++) {
          const x = 4 + i*17, y = 125 - i*i*.47;
          stroke(c,"#e8d5bf88",3,`M${x} ${y} l-4 8`);
        }
      }
    }
    if (id === "myoukin") oval(c,"#69376d",137,65,4);
    c.translate(85,25);
    if (expression === "defeated") {
      // The X mirror turns this inward-pointing fold into the other eye.
      c.lineJoin = "round";
      stroke(c,lash,16,"M37 -31 L-35 0 L37 31");
      c.restore();
      continue;
    }
    if (mature || id === "yuqian") c.scale(1,id === "batu" ? .57 : .74);
    c.rotate(look.slope / 140);
    stroke(c,mature ? "#342032" : look.hair,mature ? 14 : 6,
      id === "batu" ? "M-38 -53 Q-8 -74 29 -86" : "M-32 -61 Q-8 -80 27 -65");
    if (expression === "blink") {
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

    if (mature || id === "yuqian")
      fill(c,lash,"M-50 -3 Q-36 -44 1 -42 L53 -45 L47 -30 Q-33 -34 -50 -3Z");
    else fill(c,lash,"M-49 6 C-44 -38 -16 -54 25 -45 Q45 -42 56 -51 L48 -38 L63 -39 L49 -26 Q54 1 37 22 C48 -10 24 -33 -2 -32 Q-36 -32 -49 6Z");
    stroke(c,"#723846",3,"M-20 43 Q9 53 28 39");
    c.restore();
  }
  if (expression === "defeated") {
    stroke(c,lash,11,"M191 269 H249");
    return;
  }
  // A reserved smile, a level line or an open grin reflect the five courts.
  c.translate(0,2);
  if (id === "ida" || id === "mira" || id === "linling") {
    fill(c,"#84394f","M193 276 Q220 281 247 276 Q243 304 220 303 Q199 302 193 276");
    oval(c,"#ff8590",220,295,14,6);
  } else if (id === "determia") {
    oval(c,"#843951",220,282,11,8);
    oval(c,"#f78c92",220,285,7,4);
  } else if (id === "batu" || id === "yuqian") {
    stroke(c,"#532639",6,"M197 285 Q219 276 243 285");
  } else if (id === "sera" || id === "myoukin") {
    stroke(c,"#813d52",5,"M207 282 H233");
  } else {
    stroke(c,"#84394f",5,id === "nosta" ? "M196 277 Q220 301 244 277" : "M197 279 Q220 296 243 279");
  }
}

// Allocate the extra sheet only when a named character is actually rendered.
const sheets = new Map<string, Record<FaceExpression, CanvasTexture>>();
export function portraitTexture(expression: FaceExpression = "open", story = false, alternate = false) {
  const key = alternate ? "alternating" : story ? "story" : "nation";
  let textures = sheets.get(key);
  if (!textures) {
    const surface = document.createElement("canvas");
    const width = story ? 224 : 320;
    const ids = story ? characters : nations;
    // Alternating expressions use the two named columns and a blank gutter.
    // Retain the normalised UVs, including the blank white area of the model.
    const count = alternate ? Math.max(characters.indexOf("myoukin"),characters.indexOf("oriha")) + 1 : ids.length;
    surface.width = width * (count + 1);
    surface.height = width * 3;
    const context = surface.getContext("2d")!;
    context.fillStyle = "white";
    context.fillRect(0,0,surface.width,surface.height);
    for (const [column,id] of ids.slice(0,count).entries()) {
      for (const [row, face] of (["open","blink","defeated"] as const).entries()) {
        context.save();
        context.translate(column*width, row*width);
        context.scale(width/440,width/360);
        paint(context,id,alternate && id === "oriha" && row < 2 ? (row ? "open" : "blink") : face);
        context.restore();
      }
    }
    const eyes = new CanvasTexture(surface);
    eyes.repeat.set((ids.length + 1)/(count + 1), 2/3);
    eyes.offset.y = 1/3;
    eyes.colorSpace = SRGBColorSpace;
    eyes.anisotropy = 4;
    const closed = eyes.clone();
    closed.offset.y = 0;
    const defeated = eyes.clone();
    defeated.offset.y = -1/3;
    textures = { open: eyes, blink: closed, defeated };
    sheets.set(key,textures);
  }
  return textures[expression];
}
