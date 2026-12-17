import { soldier, type Hands } from "./body";
import { SOLE_Y, enamel, gilt, glint, ink, pearl, sides, silver, wood, type Figure, type Point } from "./sculpt";

const handles: Hands = [[-.146,.32,-.149],[.146,.32,-.149]];
const leather = "#743b2e";

// A gold arch and overlapping ivory feathers rise from each side of the saddle.
// The coloured folds under the vanes stay readable against a snowfield.
function wing(f: Figure, s: number) {
  const spine = (t: number): Point => [s*(.13+.19*t),.43+.53*t,.148+.23*t-.17*t*t];
  for (let i = 0; i < 6; i++) {
    const t = i/6;
    const start = spine(t), end = spine(t+1/6);
    const [x,y,z] = start;
    const height = .067+.095*t+.162*t*t, spread = .178-.022*t;
    const tip: Point = [x+s*spread, y+height, z+.19+.048*t];
    const ridge: Point = [x+s*spread*.85,y+height*.56+.019,z+.115];
    const curl: Point = [x+s*spread*.66,y+height*.58-.032,z+.154];
    const upper: Point = [x+s*spread*.71,y+height*.6+.082,z+.164];
    const trim: Point = [x+s*.093,y+height*.29+.03,z+.018];
    f.facet("#736899",[start,curl,tip],true);
    f.facet(silver,[start,ridge,tip,curl],true);
    f.facet(pearl,[start,ridge,upper,end],true);
    f.facet(pearl,[ridge,tip,upper],true);
    f.rod("#adb4cf",start,ridge,.013,4);
    f.facet(enamel,[start,trim,end],true);
    f.rod(gilt,start,trim,.015,4);
    f.rod(gilt,start,end,.04);
    f.bead(glint,...end,.046);
  }
  f.bead(enamel,...spine(.03),.11,.135,.12);
}

function barding(f: Figure, s: number) {
  // The piped saddle cloth tapers down to a golden tassel behind the boot.
  const back: Point = [s*.125,.403,.205], corner: Point = [s*.156,.264,.16];
  const front: Point = [s*.151,.314,.026];
  f.facet(enamel,[[s*.109,.451,.03],back,corner,front],true);
  f.rod(gilt,back,corner,.021);
  f.rod(gilt,corner,front,.021);
  f.bead(glint,...corner,.042,.061,.042);
  f.bead(enamel,s*.119,.519,-.221,.054,.093,.091);
  f.rod(gilt,[s*.097,.493,-.351],[s*.123,.509,-.218],.019);
  f.rod(gilt,[s*.115,.527,-.226],[0,.603,-.34],.024);
  f.bead(gilt,s*.143,.519,-.222,.025,.056,.052);
  f.rod(gilt,[s*.101,.557,-.26],[s*.025,.592,-.355],.019);
  f.rod(gilt,[s*.079,.473,-.364],[0,.465,-.446],.017);
  f.bead(glint,s*.056,.477,-.418,.025);
  // Splay each wing away from the rider's crown in the overhead projection.
  if (s === (f.facing === "right" ? 1 : -1)) wing(f,s);
  else f.at([0,0,-.022],() => wing(f,s),[.02,-s*.483,0],.75);
}

// Both poses use the rider's right hand (+X). On the near side lower the
// pennon clear of the eyes. On the far side arc it past the horse's ear.
function ensign(f: Figure, hand: Point, near: boolean) {
  const tip: Point = near ? [-.185,.884,-.49] : [.472,1.044,-.484];
  const stem = (t: number): Point => [
    hand[0]+(tip[0]-hand[0])*t, hand[1]+(tip[1]-hand[1])*t, hand[2]+(tip[2]-hand[2])*t,
  ];
  f.rod(ink,stem(-.436),stem(.82),.037);
  f.rod(gilt,stem(-.436),stem(-.362),.049);
  f.rod(gilt,stem(.1),stem(.16),.061);
  for (const t of [.29,.45,.61,.77]) f.rod(gilt,stem(t),stem(t+.04),.042);
  f.along(stem(.755),tip,h => {
    f.loft(silver,[[0,.021,.021],[h*.28,.042,.042],[h,.003,.003]],6);
    f.loft(gilt,[[0,.049,.049],[h*.22,.045,.045],[h*.73,.007,.007]],4);
    f.drum(glint,0,0,0,.079,.023,.079,8);
  });
  const tail = (t: number, drape: number): Point => {
    const [x,y,z] = stem(t);
    return [x-(near ? .182 : .021)*drape,y-(near ? .254 : .314)*drape,
      z+(near ? -.096 : -.091)*drape-.037*Math.sin(drape*Math.PI)];
  };
  for (const [i,paint] of ([enamel,pearl] as const).entries()) {
    const t = .746-i*.151;
    const a = tail(t,0), b = tail(t,.53), c = tail(t-.151,.53), d = tail(t-.151,0);
    f.facet(paint,[a,b,c,d],true);
    f.facet(paint,[b,tail(t-i*.151,1),c],true);
    f.rod(gilt,a,b,.013);
  }
}

function sabre(f: Figure, hand: Point, near: boolean) {
  // A swept silver edge and a loop of gold, outside both cheek silhouettes.
  f.at(hand,() => {
    f.rod(ink,[0,-.113,0],[0,.065,0],.039);
    f.bead(gilt,0,-.104,0,.057);
    f.rod(gilt,[0,-.104,0],[0,-.057,-.073],.019);
    f.rod(gilt,[0,-.057,-.073],[0,.064,-.068],.02);
    f.block(gilt,0,.062,0,.061,.031,.159);
    f.loft(silver,[[.071,.025,.039],[.246,.022,.043,0,-.017],
      [.338,.019,.042,0,-.063],[.42,.003,.004,0,-.174]],"cut");
    for (const s of sides)
      f.facet(pearl,[[s*.026,.071,.004],[s*.025,.247,-.022],
        [s*.021,.338,-.067],[s*.002,.42,-.174],[s*.02,.337,-.027],[s*.023,.244,.018]],true);
  },near ? [.77,0,-.67] : [-.411,0,-.475]);
}

export function cavalry(f: Figure, type: "knight" | "rider") {
  const heavy = type === "knight", winter = f.heroId === "tangxu" || (heavy && f.nation === "nosta");
  const coat = winter ? pearl : heavy ? "#493046" : "#b95533";
  const mane = winter ? "#c49057" : ink;

  // Two advanced legs, arched neck, swept tail, and chamfron.
  f.loft(coat,[[.251,.084,.132],[.287,.113,.212],[.342,.124,.231],
    [.406,.113,.22],[.44,.093,.188]],14);
  f.loft(mane,[[.198,.013,.026,0,.308],[.242,.036,.039,0,.313],
    [.31,.049,.048,0,.284],[.374,.045,.052,0,.238],[.397,.036,.039,0,.179]],10);
  f.loft(coat,[[.315,.098,.098,0,-.148],[.401,.107,.116,0,-.182],
    [.507,.093,.098,0,-.211],[.55,.082,.079,0,-.219]],14);
  f.loft(mane,[[.411,.041,.067,0,-.067],[.536,.045,.086,0,-.145],
    [.585,.042,.084,0,-.179],[.619,.032,.071,0,-.206]],12);
  f.loft(coat,[[.438,.051,.05,0,-.333],[.467,.078,.093,0,-.316],
    [.518,.099,.126,0,-.29],[.562,.096,.113,0,-.287],
    [.593,.078,.088,0,-.274],[.607,.047,.058,0,-.267]],14);
  f.bead(winter ? "#f2c697" : "#d58657",0,.468,-.374,.166,.098,.148);
  f.loft(f.heroId ? f.colors.shade : enamel,[[.47,.083,.078,0,-.364],[.491,.087,.085,0,-.349]],14);
  f.loft(heavy ? silver : pearl,[[.538,.026,.034,0,-.379],[.587,.043,.07,0,-.317],
    [.608,.027,.053,0,-.283]],10);
  f.bead(gilt,0,.578,-.384,.034);
  for (const s of sides) {
    for (const end of sides) {
      const z = end*.132+s*.042;
      f.loft(coat,[[.168,.037,.039,s*.069,z],[.242,.043,.049,s*.072,z+.006],
        [.301,.052,.062,s*.071,end*.123],[.327,.047,.054,s*.073,end*.115]],10);
      f.loft(ink,[[SOLE_Y,.047,.058,s*.069,z-.014],[.145,.049,.06,s*.069,z-.014],
        [.183,.041,.048,s*.069,z]],10);
      f.drum(heavy ? gilt : pearl,s*.069,.188,z,.086,.015,.099,10);
    }
    f.loft(coat,[[.578,.031,.044,s*.05,-.233],[.614,.023,.026,s*.063,-.242],
      [.657,.006,.009,s*.075,-.244]],8);
    f.bead(ink,s*.092,.542,-.324,.032,.051,.048);
    f.bead(pearl,s*.104,.553,-.335,.013);
    f.bead(mane,s*.041,.455,-.435,.017,.016,.015);
    f.bead(gilt,s*.091,.481,-.349,.031,.042,.046);
    f.rod(f.colors.shade,[s*.091,.481,-.349],[s*.128,.503,-.014],.016);
    f.block(f.heroId ? f.colors.shade : enamel,s*.107,.395,.051,.064,.141,.258);
    f.block(gilt,s*.119,.335,.051,.048,.028,.258);
    if (f.nation === "determia" && !f.heroId) {
      f.block(leather,s*.14,.382,.147,.063,.111,.114);
      f.block(wood,s*.148,.404,.147,.069,.069,.114);
      f.block(gilt,s*.182,.387,.147,.012,.028,.031);
    }
    f.block(ink,s*.136,.369,.04,.074,.147,.083);
    f.bead(ink,s*.141,.314,.009,.095,.083,.142);
    f.bead(gilt,s*.179,.369,.031,.014,.029,.039);
    if (heavy) barding(f,s);
    if (winter && heavy) {
      f.loft(gilt,[[.526,.027,.039,s*.085,-.251],[.593,.03,.05,s*.117,-.233],
        [.701,.006,.005,s*.146,-.16]],6);
    }
  }
  const near = f.facing === "right";
  if (heavy) {
    f.loft(gilt,[[.52,.008,.016,0,-.409],[.555,.051,.026,0,-.377],
      [.612,.073,.03,0,-.324],[.635,.019,.025,0,-.286]],6);
    f.bead(enamel,0,.603,-.347,.083,.081,.056);
    f.bead(glint,0,.615,-.371,.028);
  }
  const saddle: Point = [0,.293,.061], scale = .78;
  let hands = handles;
  if (!f.heroId) {
    const hand: Point = heavy
      ? (near ? [.247,.494,-.017] : [.15,.518,-.068])
      : (near ? [.219,.548,-.029] : [.184,.57,-.095]);
    if (heavy) ensign(f,hand,near);
    else sabre(f,hand,near);
    // The ornament is full-size. Transform its grip back into saddle space.
    hands = [[-.146,.288,-.171],[hand[0]/scale,(hand[1]-saddle[1])/scale,(hand[2]-saddle[2])/scale]];
  }
  f.at(saddle,() => soldier(f,type,hands,true),[0,0,0],scale);
}
