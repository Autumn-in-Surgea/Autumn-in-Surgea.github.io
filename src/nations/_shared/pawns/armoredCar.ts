import { soldier } from "./body";
import { SOLE_Y, ellipse, enamel, gilt, glint, ink, iron, sides, silver, wood, type Figure } from "./sculpt";

const bronze = "#bd753e", leather = "#743b2e";

// Coach wheels with an open, eight-spoke face. The tyre and the shoe
// soles of a dismounted figure touch the same plane.
function wheel(f: Figure, side: number, z: number) {
  const radius = .137;
  f.at([side*.22,SOLE_Y+radius,z],() => {
    const ring = (y: number, r: number) => ellipse(0,y,0,r,r,16);
    const outer = ring(.025,radius);
    f.band(ink,ring(-.035,radius),outer);
    f.band("#303041",outer,ring(.043,.123));
    f.band(ink,ring(.043,.123),ring(.043,.097));
    f.band(bronze,ring(.043,.097),ring(.043,.082));
    f.band(wood,ring(.043,.082),ring(-.035,.082));
    f.band(ink,ring(-.035,.082),ring(-.035,radius));
    const spokes = ring(.021,.093);
    for (let i=0;i<8;i+=2) f.rod(wood,spokes[i],spokes[i+8],.022,5);
    f.drum(enamel,0,.02,0,.082,.065);
    f.drum(gilt,0,.059,0,.059,.019);
  },[0,0,-side*Math.PI/2]);
  // Short wings leave the rims visible under the two separate mudguards.
  f.block(iron,side*.218,.411,z,.131,.029,.21);
  for (const k of sides) f.at([side*.218,.388,z+k*.134],() =>
    f.block(iron,0,0,0,.13,.028,.088),[k*.60,0,0]);
}

export function armoredCar(f: Figure) {
  const factory = f.nation === "determia";
  const trim = factory ? bronze : gilt;
  // The old low, cut-corner chassis carries a long bonnet and a raised cab.
  f.loft(f.colors.shade,[[.224,.166,.28],[.316,.197,.362],[.412,.18,.324]],"cut");
  f.block(iron,0,.285,-.013,.344,.066,.78);
  f.loft(enamel,[[.316,.144,.179,0,-.222],[.461,.139,.18,0,-.222],
    [.497,.104,.172,0,-.222]],"cut");
  f.block(trim,0,.501,-.242,.018,.012,.291);
  f.block(trim,0,.393,-.404,.215,.192,.032);
  f.block(ink,0,.39,-.422,.177,.151,.013);
  for (const x of [-.06,-.03,0,.03,.06]) f.block(silver,x,.39,-.431,.013,.146,.011);
  f.bead(glint,0,.496,-.394,.046);
  f.block(iron,0,.273,-.437,.44,.038,.042);

  f.loft(enamel,[[.333,.202,.208,0,.128],[.477,.203,.21,0,.128],
    [.59,.171,.174,0,.123]],"cut");
  f.drum(f.colors.shade,0,.586,.116,.353,.043,.306,16);
  f.drum(trim,0,.608,.116,.349,.014,.3,16);
  for (const s of sides) {
    wheel(f,s,-.254);
    wheel(f,s,.223);
    f.block(wood,s*.224,.26,-.016,.115,.039,.187);
    f.block(trim,s*.281,.263,-.016,.015,.022,.184);
    f.rod(trim,[s*.18,.443,-.322],[s*.18,.443,-.395],.1,12);
    f.bead(glint,s*.18,.443,-.398,.083,.083,.033);
    f.bead("#fffde0",s*.173,.453,-.412,.042,.04,.016);
    f.block(ink,s*.193,.52,.101,.021,.041,.15);
    f.block(silver,s*.195,.529,.101,.021,.013,.115);
    f.block(trim,s*.207,.456,.121,.014,.015,.298);
    for (const z of [0,.084,.168,.252]) f.bead(trim,s*.205,.443,z,.024);
    if (factory) {
      f.block(leather,s*.209,.468,.232,.073,.097,.143);
      f.block(wood,s*.209,.501,.232,.082,.037,.15);
      for (const end of sides) f.block(gilt,s*.209,.47,.232+end*.046,.085,.103,.015);
    }
  }
  f.rod(iron,[0,.551,-.038],[0,.582,-.271],.081);
  f.rod(trim,[0,.577,-.233],[0,.583,-.279],.092);
  f.rod(ink,[0,.582,-.275],[0,.586,-.293],.061);
  f.at([0,.399,.109],() =>
    soldier(f,"giant",[[-.146,.32,-.149],[.146,.32,-.149]],true),[0,0,0],.589);
}
