import { Miniature } from "../../scene/miniature";
import { lighthouseModel, ruinModel } from "../../scene/architecture";
import { tileCap, tilePlinth } from "../../scene/BoardFrame";
import { developedLandscape, grove, mineSeams, mountain, resourceModel } from "../../scene/landscape";
import type { TerrainAssets } from "../terrainAssets";
import type { NationId } from "../types";

// Folded leaves have a sunlit midrib and a darker underside. Use the same
// batch for distant patches of each regional pasture.
function grassPatch(ink: string, country: NationId) {
  const m = new Miniature();
  for (const [x,z,d] of [[0,0,1],[.089,.039,.54],[-.069,-.074,.36]]) {
    for (let i=0;i<5;i++) {
      const a=i*2.399, lean=.35+.11*i;
      const h=(.105+.023*Math.sin(i*1.13))*d;
      m.part("gem",ink,x+d*.033*Math.sin(a),h*.44,z+d*.033*Math.cos(a),.033*d,h,.019*d,lean,a);
    }
    m.part("gem",ink,x,.006,z,.102*d,.014,.075*d);
  }
  const flower = country === "nosta" ? "#ffe3a0" : country === "determia" ? "#ddfbff" : "#ffedba";
  for (const i of [-1,1]) {
    m.part("gem",flower,.035*i,.095,-.018,.033,.029,.036);
    m.part("gem",ink,-.094,.006,.035*i,.041,.021,.028);
  }
  return m.finish();
}

function makeWaves() {
  const m = new Miniature();
  for (const [x,z,r] of [[0,0,.157],[.086,.065,.078],[-.107,-.068,.046]]) {
    for (let i=-3;i<3;i++){
      const t=(i+.5)/3;
      const width = r*(1-t*t)*.14;
      m.part("gem","#ffffff",x+r*t,.004,z+.032*t*t,.46*r,.008,width,.06,-.39*t);
    }
  }
  return m.finish();
}
const waves = makeWaves();
const shell = { cap: tileCap, plinth: tilePlinth, plinthColor: "#bc9061" };
function landscape(id: NationId, plain: string, forest: string, rock: string, grassInk: string): TerrainAssets {
  return {
    shells: {
      plain: { ...shell, color: plain },
      forest: { ...shell, color: forest },
      mountain: { ...shell, color: rock, plinthColor: "#818299" },
      shallow: { ...shell, color: "#41bcca", plinthColor: "#207fa0" },
      deep: { ...shell, color: "#2575b3", plinthColor: "#224c86" },
    },
    details: id === "imperia" ? { forest: grove, mountain } : {
      forest: (simple,layout) => grove(simple,layout,id),
      mountain: (simple,layout) => mountain(simple,layout,id),
    },
    developed: id === "imperia" ? developedLandscape :
      (site, simple, part, layout) => developedLandscape(site, simple, part, layout, id),
    resource: resourceModel,
    mineSeams,
    ruin: ruinModel,
    lighthouse: lighthouseModel,
    inlays: {
      plain: { geometry: grassPatch(grassInk, id), color: "#ffffff" },
      shallow: { geometry: waves, color: "#9ee9e4" },
      deep: { geometry: waves, color: "#509ed2" },
    },
  };
}

export const imperialTerrain = landscape("imperia", "#a3c774", "#75af69", "#9ba5a1", "#779949");
export const determiaTerrain = landscape("determia", "#a7cbbb", "#79ada4", "#a6b4c9", "#70a08e");
export const nostaTerrain = landscape("nosta", "#d3cc83", "#a9b164", "#b3aa94", "#a29752");
export const idaTerrain = landscape("ida", "#bdcf71", "#84b768", "#c0a392", "#91a343");
export const rinaTerrain = landscape("rina", "#89d09b", "#5db788", "#86b6ac", "#56a77a");
