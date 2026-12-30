import { CanvasTexture, SRGBColorSpace } from "three";
import type { NationId } from "../../nations/types";
import { east, south, west, north } from "../sceneryContinuity";
import { peak, tree } from "./land";
import { wheat } from "./goods";
import { Pen } from "./pen";

// One sheet for the whole board. Ground patches use world coordinates.
// North is up, east is right, one square spans 100 units.
export const columns = 9, rows = 9, padding = 4, cell = 152;
const nations: NationId[] = ["imperia", "determia", "nosta", "ida", "rina"];
export const treeInk = (nation: NationId) => 48 + nations.indexOf(nation);
export const rockInk = (nation: NationId) => 53 + nations.indexOf(nation);
export const ink = {
  farm: 0, crop: 16, fruit: 32, wood: 58, ridge: 59, fish: 60, shoal: 61,
  ore: 62, meadow: 63, cut: 64, paving: 65, yard: 66, quay: 67, garden: 68,
  ears: 69, leaf: 70, timber: 71,
  grass: 72, scree: 73, courtyard: 74, clearing: 75, pool: 76, grain: 77, orchard: 78,
} as const;

// Pairwise masks leave exposed margins intact. A two-sided inside corner
// fills the whole plot right up to the corner, with no diagonal lookup.
function field(p: Pen, mask: number) {
  const c = p.ctx;
  const side = (flag: number, start: number) => mask & flag ? 52 : start;
  const n = -side(north,35), e = side(east,36), s = side(south,35), w = -side(west,36);
  c.save();
  c.beginPath();
  c.rect(w,n,e-w,s-n);
  c.clip();
  // Keep a common furrow phase all the way through the shared sides.
  const ridges = [-50,-34,-12,1,18,34,50];
  for (let j=0; j<ridges.length-1; j++) {
    const z = ridges[j];
    c.fillStyle = ["#f7cd61","#eab347","#f6c658","#ffc34f","#edb846","#f6cf64"][j];
    c.fillRect(-52, j ? z-.4 : -52,104,ridges[j+1]-z+2.5);
    c.fillStyle = "#df9b38";
    c.fillRect(-52,z-.68,104,1.2);
    c.fillStyle = "#ffe990";
    c.fillRect(-52,z+.52,104,1.32);
  }
  // Small drifts of stubble break the long strips between windmills.
  p.path("M-49 -30H-27L-37 -27H-49Z M20 20H43L24 24Z M7 -9H29L18 -6H7Z M-42 7H-18L-31 9Z", "#ffe99092");
  if (!(mask & north)) p.line("M-52 -35H52", "#ffe798", 4);
  if (!(mask & south)) p.line("M-52 35H52", "#b6782d", 5);
  if (!(mask & west)) p.line("M-36 -52V52", "#d49336", 4);
  if (!(mask & east)) p.line("M36 -52V52", "#ffeb96", 4);
  c.restore();
}

function softGround(p: Pen, center: string, edge: string) {
  const c=p.ctx;
  const gradient=c.createRadialGradient(0,0,3,0,0,48);
  gradient.addColorStop(0,center);
  gradient.addColorStop(.65,edge);
  gradient.addColorStop(1,edge.slice(0,7)+"00");
  c.fillStyle=gradient;
  c.fillRect(-50,-50,100,100);
}

function undergrowth(p:Pen, variant:number, fruit:boolean) {
  commonCorner(p,fruit ? ink.orchard : ink.grain);
  p.at(0,0,1,()=>{
    p.path("M-33 -7L-19 -17L-8 -13L6 -18L26 -8L18 0L35 8L5 10L-6 21L-24 14L-18 5Z",
      fruit?"#85b34822":"#ffdb5f38");
    if (!fruit) {
      for (const [x,y] of [[-33,2],[-23,-5],[-4,19],[14,-18]])
        p.oval(x,y,2.1,1,"#ffe58bc9",-.44);
    }
  },variant*.62,variant%2===0);
}

function wash(p: Pen, top: string, shadow: string) {
  p.path("M-49 -12L-32 -36L-9 -30L8 -35L29 -28L47 -5L39 19L19 31L3 27L-15 34L-36 25Z", top);
  p.path("M-46 -6L-27 -23L-4 -15L13 -26L42 -4L31 13L18 14L8 22L-15 17L-27 20Z", shadow);
}

// A four-way junction carries only the underlying colour. Keep all
// silhouettes and texture accents on the original tiles and edges.
function commonCorner(p: Pen, index: number) {
  switch (index) {
    case ink.grain: return softGround(p,"#ecb73986","#ffc63550");
    case ink.orchard: return softGround(p,"#63993e56","#77ab473e");
    case ink.grass: return softGround(p,"#41864658","#69995036");
    case ink.scree: return softGround(p,"#76868a86","#87939846");
    case ink.clearing: return softGround(p,"#b29574bc","#c9a87c68");
    case ink.courtyard: return softGround(p,"#debb85ab","#dfc89862");
    case ink.pool: return softGround(p,"#3d96aa30","#3d96aa1c");
  }
}

function detail(p: Pen, index: number) {
  if (index < 53) return p.at(0,23,1,()=>tree(p,nations[index-48],false));
  if (index < 58) return p.at(0,11,1,()=>peak(p,nations[index-53],true));
  switch (index) {
    case ink.wood: return wash(p, "#69995026", "#2f733c26");
    case ink.ridge: return wash(p, "#8d938940", "#68778238");
    case ink.meadow:
      wash(p,"#b4c95b85","#c6cf6b81");
      p.path("M-20 6L-30 -6L-13 0L-17 -13L-6 4Z M12 3L14 -7L21 1L31 -5L23 7Z","#719648a6");
      break;
    case ink.ore:
      wash(p,"#85684a43","#54586c58");
      p.path("M-30 4L-14 -2L-7 -9L3 -8L12 -16L32 -13L13 -9L6 -2L-5 -4L-12 3Z","#db9c39");
      p.path("M-13 -1L-4 -10L4 -8L-4 -6Z M13 -16L20 -17L15 -12L9 -12Z","#ffe480");
      break;
    case ink.cut:
      wash(p,"#ac946f8d","#95776080");
      p.path("M-40 5L-13 8L0 -2L31 2L42 -5L-6 -9L-17 1Z","#dbba89a1");
      p.path("M-15 -11L-6 -17L1 -13L-4 -9Z M12 14L16 8L30 12Z","#6e7173bd");
      break;
    case ink.fish: case ink.shoal: {
      const deep = index === ink.shoal;
      p.oval(0,0,43,15,deep ? "#83bfcf30" : "#348ba022",-.12);
      p.line("M-34 -10Q-29 -14 -17 -12M7 12Q18 12 28 7","#e3ffffa0",1.8);
      p.line("M-24 -17Q-19 -19 -11 -17M13 17L19 16","#d0fbf987",1.3);
      for (const [x,y,r] of [[-5,2,2],[4,-5,1.45],[13,-9,1]]) p.oval(x,y,r,r,"#dbffffa3");
      break;
    }
    case ink.timber:
      wash(p,"#a6844f52","#c2995792");
      p.path("M-20 7L-18 -9L-13 -10L-14 6Z M-9 5L-8 -11L-5 -10L-4 5Z","#9a693d");
      p.line("M-14 6V-9M-5 4V-8","#fbce7b",2);
      break;
    case ink.quay:
      p.path("M-50 -7H50V9H-50Z","#79533a");
      p.path("M-50 -7H50V4H-50Z","#e6ae67");
      for (let i=-41; i<50; i+=9) p.line(`M${i} -6v10`,"#b67a41",1);
      p.line("M-50 -6H50","#ffdd9d",1.5);
      for (const x of [-21,23]) {
        p.oval(x,6,3.5,3.5,"#374e57");
        p.oval(x,4,2.8,2.8,"#fff2c4");
      }
      break;
    case ink.yard:
      // A shallow goods court with pallets at one side, distinct from a road.
      p.path("M-50 -21H-20V-17H18V-24H50V23H15V14H-11V21H-50Z","#92917a86");
      p.path("M-31 -17H17V13H-17V18H-31Z M18 -20H41V15H18Z","#c2bc9dc7");
      p.path("M-16 -1V-13H-1V-1Z M1 -3V-14H12V-3Z","#836354");
      p.path("M-16 -4V-15H-1V-4Z M1 -6V-17H12V-6Z","#c58c57");
      p.line("M-12 -14V-5M-5 -14V-5M6 -16V-7","#fdd996",1.7);
      break;
    case ink.paving: case ink.garden: {
      p.path("M-49 -22H-26V-14H36V-25H49V24H16V19H-35V24H-49Z","#e1ba8594");
      p.path("M-50 -10H50V12H-50Z","#f4d9a2de");
      p.line("M-50 -10H50M-50 12H50","#bf965a73",1.5);
      for (const x of [-30,-12,6,24]) p.line(`M${x} -10v22`,"#bda47e88",.86);
      if (index === ink.garden) p.path("M-23 -24H21V-15H-23Z M-12 17H17V24H-12Z","#668d50");
      break;
    }
    case ink.ears:
      p.at(-8,19,.84,()=>wheat(p));
      p.at(6,11,.59,()=>wheat(p));
      p.at(11,21,.43,()=>wheat(p));
      break;
    case ink.leaf:
      p.path("M-38 12L-34 -8L-14 -26L9 -22L27 -13L38 4L20 19L-8 23L-31 17Z","#417d41");
      p.path("M-38 9L-32 -9L-12 -28L7 -24L18 -11L4 6L-12 13Z","#8abd42");
      p.path("M0 5L16 -13L30 -10L37 2L19 13L6 14Z","#68a73c");
      p.path("M-31 -8L-12 -28L-7 -16L-13 -9Z","#b3d651");
      p.oval(-6,-10,3.8,3.8,"#fff5be");
      p.oval(17,-1,2.5,2.5,"#fff5be");
  }
}

export function continuitySheet() {
  const canvas = document.createElement("canvas");
  canvas.width = columns*cell;
  canvas.height = rows*cell;
  const pen = new Pen(canvas.getContext("2d")!);
  for (let i = 0; i < rows*columns; ++i) {
    const x = (i%columns+.5)*cell, y = (Math.floor(i/columns)+.5)*cell;
    pen.at(x,y,(cell-2*padding)/100,() => {
      if (i >= ink.grass) commonCorner(pen,i);
      else if (i >= 48) detail(pen,i);
      else if (i>=16) undergrowth(pen,i%16,i>=32);
      else if (i) field(pen,i);
    });
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
