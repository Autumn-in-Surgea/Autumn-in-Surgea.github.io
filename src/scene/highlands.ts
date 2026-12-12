import type { NationId } from "../nations/types";
import type { Miniature } from "./miniature";

type Point = [number, number, number];

/** An irregular ribbed outcrop. All ledges follow the same creases so the
 * side faces continue into the snow, even after cutting back the foreground. */
export function crag(m: Miniature, country: NationId, paint: readonly string[], x: number, z: number,
  r: number, height: number, lean: number, cut: number) {
  const table = country === "rina" || country === "ida";
  const ice = country === "determia";
  const snow = ice ? .48 : country === "nosta" ? .605 : .701;
  const teeth = [1,.76,.91,.67,.97,.72,.85,.68,.94,.86,.9,.67,.93,.69];
  const turn = lean + cut*.024;
  const circle = teeth.map((rib,i) => {
    const a = Math.PI*2*(i/teeth.length+turn);
    return { u: Math.cos(a), v: Math.sin(a), rib, fault: Math.sin(i*17.36+cut+.58) };
  });
  function ledge(y: number, scale: number, rough: number, fluting: number) {
    return circle.map(({u,v,rib,fault},i):Point => {
      const line = y + rough*(fault+(i%2 ? -.32 : .32));
      const reach = r*scale*(1-(1-rib)*fluting);
      return [x+reach*u+r*line*lean, height*line, z+reach*v*.86-line*r*.16];
    });
  }
  const rows = [
    ledge(0,1,0,.64),
    ledge(.119,.952,.031,.82),
    ledge(.19,.809,.035,.96),
    ledge(.202,.84,.035,.96),
    ledge(.347,table ? .805 : .75,.058,1),
    ledge(snow-.037,table ? .668 : .43,.098,1.23),
    ledge(snow,table ? .666 : .454,.098,1.23),
    ledge(.832,table ? .58 : .264,.059,1.13),
    ledge(.98,table ? .378 : .079,.017,.75),
  ];
  for (let layer=1;layer<rows.length;layer++) {
    const lo=rows[layer-1], hi=rows[layer];
    for(let i=0;i<circle.length;i++) {
      const j=(i+1)%circle.length;
      const face = layer <= 1 ? 0 : layer <= 3 ? 1 : layer <= 5 ? 2 : 3;
      const dark = (i%3===cut%3 || layer===3) && layer !== 8;
      const pigment = paint[dark ? Math.max(0,face-1) : face];
      m.face(pigment,[lo[i],hi[i],hi[j]]);
      m.face(layer===3 ? paint[0] : paint[face],[lo[i],hi[j],lo[j]]);
    }
  }
  const cliff = rows.at(-1)!;
  const cap: Point = [x+lean*r,height*1.013,z-r*.16];
  for(let i=0;i<cliff.length;i++){
    m.face(country==="rina" ? "#5baf71" : paint[3],[cliff[(i+1)%cliff.length],cliff[i],cap]);
  }
}

export function foothills(m: Miniature, paint: readonly string[], country: NationId, cut: number) {
  const white = country === "determia";
  const needles = white ? "#dff8ff" : country === "ida" ? "#9a9a38" : "#4b9473";
  const dark = white ? "#297381" : country === "ida" ? "#606136" : "#22565b";
  // Breezy saddle with a narrow band of scree on the low side.
  for(const [x,z,d] of [[-.335,.105,.92],[-.299,.173,.57],[.286,.094,.81],[.358,.073,.59]]) {
    const scale = d * (.98+.105*Math.cos(cut+x*11));
    m.part("octagon","#734629",x,.063*scale,z,.028*scale,.114*scale,.028*scale);
    m.part("spire",dark,x,.107*scale,z,.125*scale,.13*scale,.127*scale);
    m.part("spire",needles,x,.154*scale,z,.107*scale,.126*scale,.107*scale);
  }
  for(const [x,z,s] of [[.34,.171,.096],[.312,.238,.062],[-.331,.178,.092],[-.25,.16,.072],[-.348,-.12,.146]]) {
    m.part("crown",paint[1],x,s*.28,z,s,.65*s,s,.14,cut);
    m.part("gem",paint[2],x-.034,s*.12,z+.043,s*.59,.52*s,s*.59);
    m.part("gem",paint[1],x-.051,s*.12,z+.067,s*.31,.24*s,s*.32);
  }
}
