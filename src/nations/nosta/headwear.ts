import { enamel, gilt, pearl, sides, type Figure } from "../_shared/pawns/sculpt";

// Folded ochre crown above a broad band of dark sable with split ear flaps.
export function nosta(f: Figure) {
  const fur = "#492337";
  f.loft(enamel,[[.04,.166,.143],[.152,.17,.156],[.18,.158,.149],
    [.203,.139,.121],[.218,.086,.079]],"cut");
  for (const s of sides) {
    for (const side of sides)
      f.rod(f.colors.scarf,[0,.22,0],[side*.124,.203,s*side*.091],.015,6);
    f.loft(fur,[[-.079,.028,.037,s*.187,.03],[-.056,.041,.064,s*.184,.026],
      [.01,.046,.092,s*.181,.026],[.094,.039,.095,s*.171,.028]],"cut");
    f.bead(gilt,s*.22,-.027,.018,.027,.042,.042);
    f.bead(pearl,s*.234,-.024,.017,.017,.026,.024);
  }
  f.loft(fur,[[-.012,.192,.163],[.004,.223,.19],[.112,.225,.191],[.137,.205,.176]],20);
  for (let i=0; i<20;i++) {
    const a = i*Math.PI/10;
    const x = Math.sin(a), z = Math.cos(a);
    f.at([x*.218,.064,z*.184],() => {
      f.loft(i%2 ? "#603143" : "#50263c", [
        [-.071+(i%3)*.008,.008,.008,-.011],[-.011,.038,.017],[.043,.036,.016],
        [.075-(i%3)*.007,.013,.009,.011],
      ],6);
    },[0,a,0]);
  }
  for (const s of sides) {
    f.rod(f.colors.trim,[s*.042,.058,-.205],[s*.093,.077,-.191],.024,4);
    f.rod(gilt,[s*.043,.045,-.208],[s*.08,.047,-.199],.016,4);
  }
  f.bead(gilt,0,.06,-.205,.091,.103,.042);
  f.bead(pearl,0,.059,-.224,.044,.072,.024);
  f.bead(f.colors.scarf,0,.22,0,.071,.044);
  f.bead(gilt,0,.24,0,.034,.014);
}
