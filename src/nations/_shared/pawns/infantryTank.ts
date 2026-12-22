import { soldier } from "./body";
import { SOLE_Y, ellipse, enamel, gilt, glint, ink, iron, sides, silver, type Figure, type Point } from "./sculpt";

const rubber = "#202534", steel = "#566477", rim = "#91a4af";
const shoeDepth = .006;

// Outline of the track in side elevation, starting on the ground. The
// raised idler at the nose and the smaller tail wheel give it a direction.
const profile = [
  [.25,0],[-.222,0],[-.267,.013],[-.372,.092],[-.393,.128],[-.394,.178],
  [-.377,.214],[-.34,.242],[-.296,.25],[.292,.25],[.349,.228],[.378,.187],
  [.38,.123],[.365,.084],[.307,.019],
];

function runningGear(f: Figure, s: number) {
  const contour = (x: number) => profile.map(([z,y]): Point => [x,y+shoeDepth,z]);
  const left = s*.259-.068, right = s*.259+.068;
  const a = contour(left), b = contour(right);
  f.band(rubber,a,b);
  f.facet(ink,b);
  f.facet(ink,a.reverse());
  // Shallow steel shoes follow the same loop, including the two curved ends.
  for (const [i,[z,y]] of profile.entries()) {
    const [nextZ,nextY] = profile[(i+1)%profile.length];
    const dz = nextZ-z, dy = nextY-y;
    const length = Math.hypot(dz,dy);
    const count = Math.max(1,Math.round(length/.059));
    for (let j=0;j<count;j++) {
      const shoe = (t: number, x: number, depth: number): Point => {
        const u = (j+t)/count;
        return [x,y+dy*u+shoeDepth+depth*dz/length,z+dz*u-depth*dy/length];
      };
      const p = shoe(.12,left,shoeDepth), q = shoe(.88,left,shoeDepth);
      const r = shoe(.88,right,shoeDepth), t = shoe(.12,right,shoeDepth);
      f.facet(steel,[p,q,r,t]);
      f.facet(iron,[shoe(.04,left,0),p,t,shoe(.04,right,0)]);
      f.facet(iron,[q,shoe(.96,left,0),shoe(.96,right,0),r]);
    }
  }
  for (const [z,y,r] of [[-.304,.155,.066],[.294,.15,.064],
    [-.21,.079,.055],[-.072,.079,.055],[.066,.079,.055],[.204,.079,.055]]) {
    f.rod(steel,[s*.318,y,z],[s*.331,y,z],r*2,10);
    f.rod(ink,[s*.329,y,z],[s*.334,y,z],r*1.5,10);
    f.rod(rim,[s*.334,y,z],[s*.339,y,z],r*.85);
  }
}

// Match the badge on each country's service cap. All five fit the same
// space on the forward shoulder of the turret.
function badge(f: Figure, s: number) {
  f.at([s*.184,.385,-.088],() => {
    const { trim, shade, scarf } = f.colors;
    f.rod(shade,[0,0,.026],[0,0,-.011],.109,14);
    switch (f.nation) {
      case "imperia":
        for (const k of sides) f.rod(trim,[0,-.022,-.016],[k*.064,.019,-.013],.023,5);
        f.bead(gilt,0,0,-.018,.068,.077,.033);
        f.bead(scarf,0,0,-.033,.042,.047,.021);
        break;
      case "determia":
        f.rod("#bd753e",[0,0,-.011],[0,0,-.017],.099,12);
        f.rod(trim,[0,0,-.016],[0,0,-.022],.079,4);
        break;
      case "nosta":
        f.bead(gilt,0,0,-.017,.058,.085,.031);
        f.bead(trim,0,0,-.031,.03,.056,.016);
        break;
      case "ida":
        f.rod(trim,[-.015,-.03,-.015],[.024,.044,-.015],.038,6);
        f.bead(gilt,-.014,-.018,-.022,.041);
        break;
      case "rina":
        for (const k of sides) f.rod(trim,[0,-.019,-.019],[k*.039,.018,-.019],.025,5);
        f.bead(gilt,0,-.016,-.024,.038);
    }
  },[.36,-s*.962,0]);
}

function skirt(f: Figure, s: number) {
  // Rounded, cast armoured pannier with a row of inset maintenance doors.
  const x = s*.264;
  f.loft(enamel,[
    [.112,.069,.237,x],[.154,.085,.28,x],[.231,.085,.304,x],
    [.265,.082,.321,x],[.281,.057,.283,x],
  ],"cut");
  for (const z of [-.16,0,.16]) f.at([s*.338,.19,z],() => {
    f.loft(f.colors.shade,[[0,.056,.064],[.016,.056,.064]],"cut");
    f.loft(enamel,[[.015,.043,.053],[.024,.039,.05]],"cut");
    f.rod(steel,[-s*.05,.017,-.033],[-s*.05,.017,.033],.023);
  },[0,0,-s*Math.PI/2]);
  // The recognition band is visible on top of the fender at board zoom.
  f.block(f.colors.trim,x,.28,-.213,.135,.012,.06);
  f.block(f.colors.shade,x,.278,.175,.12,.024,.145);
  for (const z of [.135,.176,.217])
    f.loft(steel,[[.289,.052,.011,x,z],[.299,.05,.009,x,z]],"cut");
  f.rod(iron,[x,.266,-.269],[x,.269,-.336],.1,12);
  f.rod(gilt,[x,.269,-.336],[x,.27,-.351],.091,12);
  f.bead(glint,x,.27,-.354,.064,.064,.027);
}

function turret(f: Figure) {
  const { shade, trim } = f.colors;
  f.drum(iron,0,.272,.054,.468,.044,.475,20);
  f.drum(shade,0,.294,.054,.456,.018,.466,20);
  f.loft(enamel,[
    [.3,.212,.237,0,.047],[.312,.235,.247,0,.045],
    [.365,.226,.239,0,.046],[.426,.203,.204,0,.057],
    [.446,.174,.173,0,.07],[.451,.133,.136,0,.081],
  ],16);
  f.drum(shade,0,.453,.097,.304,.028,.288,16);
  f.drum(trim,0,.465,.097,.299,.013,.281,16);
  for (const s of sides) {
    f.block(shade,s*.218,.366,.073,.028,.061,.116);
    f.block(silver,s*.235,.374,.073,.009,.015,.081);
    badge(f,s);
  }
  // Traverse the short gun away from the camera so the bore clears the
  // nose from either diagonal, without turning the commander's face.
  const turn = f.facing === "left" ? -1 : 1;
  f.at([0,.375,-.148],() => {
    f.loft(shade,[[0,.111,.081],[.047,.108,.082],[.068,.102,.075]],"cut");
    f.loft(iron,[[.061,.094,.069],[.095,.087,.064],[.109,.072,.053]],"cut");
    f.drum(iron,0,.109,0,.141,.067,.141,16);
    f.loft(steel,[[.132,.061,.061],[.147,.05,.05],[.309,.046,.046]],16);
    f.drum(gilt,0,.283,0,.106,.023,.106,16);
    const ring = (h: number,r: number) => ellipse(0,h,0,r,r,16);
    f.band(iron,ring(.294,.054),ring(.338,.054));
    f.band(rim,ring(.338,.054),ring(.338,.036));
    f.band(ink,ring(.338,.036),ring(.314,.036));
    f.facet(ink,ring(.314,.036));
  },[-Math.PI/2+.206,0,turn*.32]);
}

export function infantryTank(f: Figure) {
  f.at([0,SOLE_Y,0],() => {
    f.loft(iron,[[.041,.177,.272],[.16,.222,.356],[.241,.226,.33]],"cut");
    f.loft(enamel,[
      [.157,.202,.354],[.182,.214,.36],[.244,.216,.286],
      [.268,.187,.254,0,.021],
    ],"cut");
    f.block(f.colors.shade,0,.235,-.32,.241,.087,.06);
    f.block(ink,0,.25,-.353,.188,.041,.02);
    f.block(silver,0,.256,-.365,.151,.012,.008);
    for (const s of sides) {
      f.rod(iron,[s*.134,.109,-.288],[s*.134,.109,-.35],.068);
      f.rod(rim,[s*.134,.109,-.344],[s*.134,.109,-.36],.04);
      runningGear(f,s);
      skirt(f,s);
    }
    turret(f);
    f.at([0,.278,.097],() =>
      soldier(f,"giant",[[-.18,.339,-.161],[.18,.339,-.161]],true),[0,0,0],.589);
  });
}
