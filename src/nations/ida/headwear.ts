import { enamel, gilt, pearl, type Figure } from "../_shared/pawns/sculpt";

// Sunburst cockade, pleated velvet and two windswept egret feathers.
export function ida(f: Figure) {
  f.drum(f.colors.shade,0,.012,0,.392,.049,.354,20);
  f.drum(gilt,0,.023,0,.394,.012,.36,20);
  f.at([0,.016,0], () => {
    f.loft(enamel,[[-.004,.192,.17],[.024,.236,.194,-.024],[.049,.247,.209,-.023],
      [.081,.239,.201,-.018],[.112,.201,.178,-.011],[.139,.121,.104,.009],[.149,.032,.026,.015]],20);
    for (const a of [.62,1.13,1.76,2.08,4.27,4.76,5.33]) {
      f.at([-.012,.061,0], () => {
        f.facet("#dc1a41",[[-.021,-.022,.211],[.009,.027,.20],[.043,.046,.18],[.009,.006,.21]],true);
      },[0,a,0]);
    }
    f.bead(f.colors.shade,.016,.151,0,.041,.024);
  },[0,0,.201]);
  for (let i=0;i<2;i++) {
    const h = .219-i*.062;
    f.at([.147,.057,-.12],() => {
      f.loft(i ? gilt : pearl,[[0,.014,.011],[h*.43,.035,.026,.003],[h*.71,.031,.019,.008],
        [h,.002,.003,.047]],8);
      f.rod(i ? "#eb7033" : gilt,[0,.007,-.012],[.011,h*.74,-.022],.009,4);
    },[.32,.55,-.33-i*.34]);
  }
  f.bead(f.colors.shade,.142,.069,-.134,.105,.11,.08);
  for (let i=0;i<8;i++) {
    const a=i*Math.PI/4;
    f.bead(gilt,.152+Math.sin(a)*.037,.079+Math.cos(a)*.037,-.163+Math.sin(a)*.011,.029);
  }
  f.bead(pearl,.164,.08,-.178,.058,.056,.049);
  f.bead(f.colors.scarf,.171,.08,-.199,.027,.027,.021);
}
