import type { UnitType } from "../../../game/types";
import { imperia } from "../../imperia/headwear";
import { determia } from "../../determia/headwear";
import { nosta } from "../../nosta/headwear";
import { ida } from "../../ida/headwear";
import { rina } from "../../rina/headwear";
import { serviceHats } from "./serviceHats";
import { hair } from "./hair";
import { storyHead } from "./storyHead";
import { enamel, gilt, sides, type Figure, type Point } from "./sculpt";

const milliners = { imperia, determia, nosta, ida, rina };

// One face mould for all five nations, from chin to crown. The flatter front
// of the temples keeps the far eye visible when turned to either diagonal.
const cheekSections = [
  [-.167,.024,.034,-.073],[-.156,.083,.075,-.049],[-.139,.133,.111,-.031],
  [-.117,.165,.142,-.019],[-.092,.188,.16,-.011],[-.062,.202,.172,-.004],
  [-.028,.208,.179,0],[.009,.209,.179,0],[.052,.206,.176,0],
  [.093,.189,.163,0],[.128,.144,.134,0],[.16,.058,.052,0],
];

function porcelain(f: Figure) {
  const rings = cheekSections.map(([y,x,z,d]) => Array.from({ length: 32 }, (_,i): Point => {
    const a = i * Math.PI / 16, u = Math.sin(a), v = Math.cos(a);
    return [x*u,y,d + z*(v > 0 ? v : -Math.sqrt(Math.max(0,1-Math.abs(u)**3.4)))];
  }));
  f.faceSurface(() => {
    f.facet("#ffffff", [...rings[0]].reverse());
    f.panel("#ffffff",rings,true);
    f.facet("#ffffff", rings[rings.length-1]);
  });
}

function accessories(f: Figure, type: UnitType) {
  if (type === "dagger" || type === "cloak") {
    // A cowl follows the same broad curve as the cheeks and rolls underneath
    // the jaw. Its seam stops below the blush and lower lashes.
    const fold = (y: number, x: number, z: number, rise: number): Point[] =>
      Array.from({length:19}, (_,i) => {
        const u = i/9-1, v = Math.abs(u);
        return [x*u,y+rise*v*v,z+.076*v**3.3];
      });
    const hem = fold(-.103,.173,-.181,.005);
    f.panel(f.colors.shade,[
      fold(-.177,.069,-.123,.014),fold(-.162,.114,-.152,.01),
      fold(-.14,.15,-.171,.009),fold(-.118,.167,-.181,.006),hem,
    ].reverse());
    f.panel(enamel,[fold(-.097,.175,-.18,.006),hem]);
    for (const s of sides)
      f.rod(enamel,[0,-.145,-.17],[s*.05,-.123,-.179],.013);
  }
  if (type === "archer") {
    // A hollow brass monocle leaves the illustrated iris visible.
    for (let i=0; i<14; i++) {
      const rim = (j: number): Point => [.084+.065*Math.cos(j*Math.PI/7),-.033+.064*Math.sin(j*Math.PI/7),-.203];
      f.rod(gilt,rim(i),rim(i+1),.009,5);
    }
    f.rod(gilt,[.143,-.04,-.204],[.197,-.038,-.14],.009,5);
  }
}

export function head(f: Figure, type: UnitType) {
  // Settle the head over the collar. Turn towards the camera first, then
  // lift the gaze and counter the projected slant of the eyes on diagonals.
  const turn = f.facing === "left" ? 1 : f.facing === "right" ? -1 : 0;
  f.rigid([0,.397,-.004], () => f.at([0,.18,.014], () => f.at([0,0,0], () => {
    porcelain(f);
    if (f.heroId) return storyHead(f, f.heroId, type === "raft" || type === "dinghy");
    hair(f);
    accessories(f,type);
    const hat = serviceHats[type] ?? milliners[f.nation];
    f.at([0,.141,.008],() => hat(f,type),[0,0,0],1.145);
  }, [.406,0,f.paired ? (f.heroId === "oriha" ? -.073 : -.129*turn) : -.149*turn]),
  [0,f.paired ? 0 : .392*turn,0]));
}
