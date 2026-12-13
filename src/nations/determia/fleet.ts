import { enamel, gilt, ink, pearl, sides, type Figure } from "../_shared/pawns/sculpt";

const brass = "#ce8136", teak = "#874729", glass = "#33425b";

export function pennant(f: Figure) {
  f.block(enamel,0,0,.091,.014,.127,.179);
  f.block(pearl,0,0,.025,.02,.127,.023);
  f.rod(pearl,[-.012,0,.107],[.012,0,.107],.099,4);
  f.rod(gilt,[-.015,0,.107],[.015,0,.107],.06,4);
}

function chimney(f: Figure) {
  f.drum(ink,0,.084,0,.091,.173,.099,14);
  f.drum(brass,0,.077,0,.098,.107,.106,14);
  f.drum(gilt,0,.13,0,.1,.018,.108,14);
  f.drum(ink,0,.172,0,.106,.023,.112,14);
  f.drum("#11192a",0,.185,0,.074,.009,.079,14);
}

// Glazed cabin and small coal funnel under a triangular foresail.
export function surveyBoat(f: Figure) {
  f.block(teak,0,.236,.111,.203,.117,.139);
  f.block(glass,0,.257,.111,.209,.056,.143);
  for (const s of sides) {
    for (const z of [.055,.111,.167]) f.block(pearl,s*.102,.258,z,.019,.063,.013);
    f.block(pearl,s*.038,.258,.039,.013,.063,.017);
  }
  f.block(pearl,0,.293,.111,.226,.028,.152);
  f.block(enamel,0,.307,.111,.24,.013,.16);
  f.at([0,.227,.238],() => chimney(f),[.105,0,0]);
}

export function sternLights(f: Figure) {
  for (const s of sides) {
    const x = s*.113;
    f.drum(brass,x,.257,.212,.053,.056);
    f.drum(pearl,x,.302,.212,.049,.054);
    f.drum(ink,x,.333,.212,.064,.014);
    f.bead(gilt,x,.344,.212,.03);
  }
}

export function launch(f: Figure) {
  f.block(teak,0,.114,-.021,.118,.055,.123);
  f.block(glass,0,.148,-.021,.112,.029,.113);
  f.block(pearl,0,.17,-.021,.128,.021,.127);
  f.block(enamel,0,.183,-.021,.135,.016,.136);
  f.at([0,.103,.1],() => chimney(f),[.135,0,0],.68);
  for (const s of sides) f.block(gilt,s*.056,.146,-.021,.008,.031,.011);
}

// Brass-framed chronometers face both sides of the bridge. Flattening
// the dials keeps them readable from either isometric board heading.
export function deckhouse(f: Figure) {
  f.block(teak,0,.042,0,.201,.092,.138);
  f.block(glass,0,.055,0,.203,.06,.139);
  for (const s of sides) {
    f.block(pearl,s*.096,.05,-.067,.014,.078,.017);
    f.block(pearl,s*.035,.05,-.067,.014,.078,.017);
    f.at([s*.104,.054,0],() => {
      f.drum(brass,0,0,0,.134,.022,.134,16);
      f.drum(gilt,0,.012,0,.118,.012,.118,16);
      f.drum(pearl,0,.019,0,.097,.007,.097,16);
      f.rod(ink,[0,.024,0],[s*.03,.024,-.022],.011,5);
      f.rod(ink,[0,.024,0],[-s*.02,.024,-.018],.011,5);
    },[0,0,-s*Math.PI/2]);
  }
  f.block(pearl,0,.101,0,.229,.03,.161);
  f.block(enamel,0,.12,0,.245,.019,.177);
  f.block(brass,0,.134,0,.112,.017,.09);
}
