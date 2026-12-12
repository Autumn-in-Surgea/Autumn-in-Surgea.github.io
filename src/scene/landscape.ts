import type { Resource, Tile } from "../game/types";
import type { NationId } from "../nations/types";
import { Miniature } from "./miniature";
import { persimmons, mineral, sheaf, stag } from "./provisions";
import { crag, foothills } from "./highlands";
import { woodlandTree } from "./woodland";
import { fishShoal, seaStar } from "./tidalResources";

type Site = "forestEdge" | "forestShrine" | "quarry" | "ridge";
type LandscapePart = "developed" | "standing" | "removed" | "worked";
type Point = [number, number, number];

// Keep the same cut of the hillside before, during and after construction.
export function terrainLayout(tile: Pick<Tile, "id" | "x" | "y">) {
  return Math.imul(tile.id ^ (tile.x * 313 + tile.y * 617), 0x9e3779b1) >>> 30;
}

// Ground and tree forms belong to the region. Paint on man-made objects follows
// the owner. Neither requires an extra roll of the game RNG.
const woods = {
  imperia: ["#17615b", "#23805b", "#57aa53", "#ec8d29", "#ffc448"],
  determia: ["#254869", "#247182", "#53abb1", "#92d5d4", "#ecfcff"],
  nosta: ["#275650", "#39836b", "#7ba150", "#e38b23", "#ffcf4a"],
  ida: ["#275942", "#5a9734", "#99c743", "#db5433", "#ff9451"],
  rina: ["#105460", "#128465", "#47b969", "#86d063", "#b4e172"],
};
const trunks = "#75442b";
const trees = [
  [.275,-.254], [-.092,-.26], [.28,.042],
  [.002,.015], [-.302,-.035], [.116,.278],
];

const canopySizes = [
  [.81,.94,.73,.79,.66,.52],
  [.93,.63,.88,.52,.77,.71],
  [.64,.91,.58,.89,.52,.75],
  [.89,.71,.90,.70,.80,.41],
];
function tree(m: Miniature, id: NationId, index: number, simple: boolean, layout: number) {
  const [x,z] = trees[index];
  const s = canopySizes[layout][index];
  const c = woods[id];
  const autumn = index === [1,2,4,3][layout] || (layout === 0 && index === 5);
  // A round lower crown at the front anchors the grove at board zoom.
  // Behind it the region keeps its own firs, layered cedars or palm fronds.
  const kind = index === 5 ? "maple" : id === "rina" ? "cedar" :
    id === "ida" ? (autumn ? "maple" : "palm") :
    id === "determia" || (!autumn && (index % 2 === 0 || id === "nosta")) ? "fir" : "maple";
  if (!simple) {
    woodlandTree(m, x, z, s, index*.72 + layout*1.42, kind, c, autumn, id === "determia");
    return;
  }
  function foliage(shape: Parameters<Miniature["part"]>[0], paint: string, h: number, w: number, tall: number,
    dx = 0, dz = 0, d = w) {
    m.part(shape, paint, x + dx*s, h*s, z + dz*s, w*s, tall*s, d*s, 0, index * .72);
  }
  if (kind === "fir") {
    foliage("spire4", c[0], .232, .35, .30);
    foliage("spire4", c[id === "determia" ? 4 : 2], .428, .238, .26);
  } else if (kind === "maple") {
    foliage("gem", c[autumn ? 3 : 1], .29, .417, .36);
    foliage("gem", c[autumn ? 4 : 2], .43, .31, .239, .025, -.024);
  } else if (kind === "cedar") {
    for (let i = 0; i < 3; i++) {
      const dx = i === 1 ? -.056 : .026;
      foliage("gem", c[autumn ? 2 + i : i], .203+i*.127, .41-i*.068, .186, dx, 0, .33-i*.035);
    }
  } else {
    m.beam(trunks, [x,0,z], [x+.019,.405*s,z], .04*s);
    for (let i = 0; i < 4; i++) {
      const a = index + i * Math.PI * 2 / 4;
      m.part("gem", c[1+i%2], x+.099*s*Math.sin(a), .373*s, z+.099*s*Math.cos(a),
        .146*s, .094*s, .24*s, .24, a, 0);
    }
    foliage("gem", c[2], .45, .148, .195);
  }
}

// These slots are reused in the outgoing, stationary and incoming layers so
// construction removes exactly the crowns that occupied the clearing.
function thicket(m: Miniature, id: NationId, simple: boolean, layout: number, part: LandscapePart | "native", shrine = false) {
  for (const [i,[x,z]] of trees.entries()) {
    const cut = i === 3 || (i === 5 && !shrine);
    if (part === "native" || (cut ? part === "removed" : part === "standing" || part === "developed")) {
      tree(m, id, i, simple, layout);
    } else if (cut && !simple && (part === "developed" || part === "worked")) {
      const s = canopySizes[layout][i];
      m.part("octagon", trunks, x, .038*s, z, .135*s, .076*s, .135*s);
      m.part("octagon", "#ffcd80", x, .077*s, z, .108*s, .006, .108*s);
    }
  }
}

export function grove(simple: boolean, layout = 0, region: NationId = "imperia") {
  const m = new Miniature();
  thicket(m, region, simple, layout, "native");
  return m.finish();
}

// A mountain is a stack of broken facets with one continuous, asymmetrical
// snow line. Different cuts give the five regions visibly different ridges.
const stone = {
  imperia: ["#58647c", "#85899a", "#aea8a4", "#fff6df"],
  determia: ["#435b84", "#7089ac", "#a9d2e3", "#f7ffff"],
  nosta: ["#6a6577", "#9b8691", "#ccad97", "#fff8e4"],
  ida: ["#785460", "#b06d58", "#e7a16b", "#ffd597"],
  rina: ["#395872", "#637e85", "#8da596", "#cedfc7"],
};
function ridge(m: Miniature, id: NationId, simple: boolean, layout: number, part: LandscapePart | "native") {
  const palette = stone[id];
  function peak(x: number, z: number, r: number, height: number, lean: number) {
    if (!simple) {
      crag(m, id, palette, x, z, r, height, lean, layout);
      return;
    }
    const count = 5;
    const broad = id === "rina" || id === "ida";
    const snow = id === "determia" ? .49 : id === "nosta" ? .59 : .68;
    const row = (y: number, width: number, rough: number): Point[] => Array.from({length: count}, (_,i) => {
      const a = (i / count + lean) * 2 * Math.PI;
      const y1 = y + (i%2 ? rough : -rough);
      const b = r * (width + (y-y1) * .76);
      return [x + Math.cos(a)*b + y1*lean*r, height*y1, z + Math.sin(a)*b*.86 - .05*y1];
    });
    const rows = [
      row(0,1,0),
      row(snow,broad ? .63 : .414,.097),
      row(1,broad ? .324 : .087,.015),
    ];
    for (let layer = 1; layer < rows.length; layer++) {
      const lo = rows[layer-1], hi = rows[layer];
      const ink = layer === rows.length-1 ? 3 : 1;
      for (let i = 0; i < count; i++) {
        const j = (i+1)%count;
        m.face(palette[ink], [lo[i], hi[i], hi[j]]);
        m.face(palette[ink], [lo[i], hi[j], lo[j]]);
      }
    }
    m.face(broad && id === "rina" ? woods[id][1] : palette[3], rows.at(-1)!.reverse());
  }
  if (part === "native" || part === "standing" || part === "developed") {
    const [left,right,turn,x,z,r] = [
      [.588,.361,.118,-.093,-.147,.317], [.384,.566,-.054,-.166,-.098,.255],
      [.518,.251,.144,-.045,-.179,.303], [.583,.464,.03,-.139,-.138,.292],
    ][layout];
    peak(x,z,r,left,turn);
    peak(.218,-.125,layout === 1 ? .249 : .223,right,-turn);
    if (!simple) {
      peak(-.329,-.022,.136,layout === 2 ? .382 : .245,.15);
      foothills(m,palette,id,layout);
    }
  }
  if (part === "native" || part === "removed") {
    peak(-.113,.135,.157,.204,-.11);
  }
}
export function mountain(simple: boolean, layout = 0, region: NationId = "imperia") {
  const m = new Miniature();
  ridge(m, region, simple, layout, "native");
  return m.finish();
}

export function siteLandscape(tile: Tile): Site | null {
  if (!tile.building || tile.cityId || tile.lighthouse) return null;
  if (tile.terrain === "forest") return tile.building === "forestTemple" ? "forestShrine" : "forestEdge";
  if (tile.terrain === "mountain") return tile.building === "mine" ? "quarry" : "ridge";
  return null;
}

export function developedLandscape(kind: Site, simple: boolean, part: LandscapePart = "developed", layout = 0, region: NationId = "imperia") {
  const m = new Miniature();
  if (kind === "forestEdge" || kind === "forestShrine") thicket(m, region, simple, layout, part, kind === "forestShrine");
  else ridge(m, region, simple, layout, part);
  return m.finish();
}

export function resourceTurn(kind: Resource, tile: Tile) {
  return kind === "fruit" || kind === "starfish" ? terrainLayout(tile) * Math.PI / 2 : 0;
}

function orchard(m: Miniature, simple: boolean) {
  // A crescent of bright persimmons and two leaves on each.
  for (const [x,z,a] of [[-.123,-.168,-.25],[.12,-.177,.32],[-.095,.19,.17]]) {
    if (!simple) { persimmons(m, x, z, a); continue; }
    m.part("crown", "#24774a", x,.052,z,.206,.1,.204);
    for (const d of [-1,1]) {
      const ox = x + d*.044;
      m.part("crown", d === 1 ? "#ff7a1a" : "#ed3930",ox,.104,z+.017*d,.115,.108,.129);
      m.part("gem","#8cd14a",ox-.008,.157,z+.014*d,.092,.038,.057,0,a,.36);
    }
  }
}
export function standingWheat(m: Miniature, simple = false) {
  for (const [index,[x,z]] of [[-.146,-.15],[.132,-.14],[-.135,.123],[.119,.13]].entries()) {
    if (!simple) { sheaf(m,x,z,index); continue; }
    for (const i of [-1,0,1]) {
      const h = i === 0 ? .254 : .209, a = x+i*.084;
      m.beam("#bb7521", [x,.006,z], [a,h,z+.027*i], .026);
      m.part("crystal", i === 0 ? "#ffdd50" : "#efa322", a, h-.024, z+.027*i,.068,.163,.071,0,.24,-i*.42);
      m.part("gem", "#fff5a0", a+i*.018,h+.029,z+.032*i,.061,.062,.051,0,0,-i*.4);
      m.part("gem", "#ffcc36", x+.042*i,.103,z+.033,.042,.122,.046,.39,0,-i*.65);
    }
  }
}
export const orePigments = { bedrock: "#453e56", copper: "#ef782b", glint: "#ffca55" } as const;
const ores = [[-.147,.289,.83],[.077,.351,1],[.342,.176,.79]];
function vein(m: Miniature, i: number, simple: boolean) {
  const [x,z,s] = ores[i];
  if(!simple) return mineral(m,x,z,s,orePigments);
  m.part("crown", orePigments.bedrock,x,.045*s,z,.245*s,.093*s,.182*s);
  for (const d of [0,-1,1]) {
    m.part("crystal", d === 0 ? orePigments.glint : orePigments.copper,
      x+d*.062*s,(d ? .079 : .099)*s,z+.026*d,.088*s,.147*s,.085*s,0,.4,-d*.52);
  }
}
export function oreVein(m: Miniature, omitted?: number, simple = false) {
  for (let i = 0; i < ores.length; i++) if (i !== omitted) vein(m,i,simple);
}
export function mineSeams(section: "remaining" | "extracted", simple = false) {
  const m = new Miniature();
  if (section === "remaining") oreVein(m, 1, simple);
  else vein(m,1,simple);
  return m.finish();
}
function deer(m: Miniature, simple: boolean) {
  if (!simple) {
    stag(m,-.185,.294,.918,.145,true);
    stag(m,-.041,.384,.644,-.34,false);
    stag(m,.299,.207,.776,.33,true);
    stag(m,.357,.307,.568,.95,false);
    return;
  }
  for (const [x,z,s] of [[-.196,.26,1],[.256,.224,.78]]) {
    const coat = "#ce6a29", foot = "#62332a";
    const p = (dx:number, h:number, dz:number):Point => [x+dx*s,h*s,z+dz*s];
    m.part("bevel",coat,...p(0,.112,0),.158*s,.096*s,.086*s);
    m.part("crown","#ffebbc",...p(.081,.138,0),.047*s,.057*s,.076*s);
    for (const d of [-1,1]) {
      for (const a of [-1,1]) m.beam(foot,p(.059*d,0,.035*a), p(.049*d,.096,.031*a),.023*s);
      m.part("gem",coat,...p(-.078,.221,d*.039),.047*s,.057*s,.038*s,.46);
      m.part("box","#281c23",...p(-.119,.191,d*.037),.017*s,.018*s,.009*s);
    }
    m.part("bevel",coat,...p(-.087,.158,0),.064*s,.1*s,.06*s);
    m.part("bevel","#f79d42",...p(-.107,.19,0),.105*s,.076*s,.079*s);
    m.part("bevel","#fff1ca",...p(-.152,.17,0),.052*s,.043*s,.056*s);
    m.box(foot,...p(-.179,.179,0),.022*s,.021*s,.028*s);
    for (const a of [-.031,.017,.041]) m.part("gem","#fff3da",...p(a,.155,.019),.024*s,.023*s,.031*s);
  }
}
export function resourceModel(kind: Resource, simple = false) {
  if (kind === "fish") return fishShoal(simple);
  if (kind === "starfish") return seaStar(simple);
  const m = new Miniature();
  switch (kind) {
    case "fruit": orchard(m,simple); break;
    case "crop": standingWheat(m,simple); break;
    case "ore": oreVein(m,undefined,simple); break;
    case "animal": deer(m,simple); break;
  }
  return m.finish();
}
