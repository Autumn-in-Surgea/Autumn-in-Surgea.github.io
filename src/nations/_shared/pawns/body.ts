import type { UnitType } from "../../../game/types";
import { head } from "./head";
import { storyCostume } from "./storyCostume";
import { enamel, gilt, glint, ink, pearl, sides, silver, type Figure, type Point } from "./sculpt";

const gloves = "#ffdfbc";
export type Hands = [left: Point, right: Point];

function collar(f: Figure, type: UnitType) {
  const { shade, trim, scarf } = f.colors;
  if (f.nation === "determia") {
    // Dark stand collar, enamel tabs and the brass button of each shoulder strap.
    const afloat = type === "raft" || type === "dinghy";
    const edging = type === "mindBender" || afloat ? enamel : trim;
    f.loft(afloat ? pearl : shade,[[.351,.139,.123],[.374,.149,.132],[.407,.111,.107]],16);
    f.loft(edging,[[.35,.141,.125],[.361,.148,.13]],16);
    for (const s of sides) {
      f.bead(shade,s*.158,.366,.004,.125,.045,.113);
      f.bead(edging,s*.158,.374,.004,.119,.033,.099);
      f.bead(enamel,s*.158,.381,.004,.113,.028,.069);
      f.bead(gilt,s*.188,.39,.002,.028,.014,.028);
      f.rod(afloat ? shade : enamel,[s*.111,.382,-.091],[s*.027,.355,-.129],.034,4);
    }
    f.bead(gilt,0,.355,-.13,.039,.042,.019);
    return;
  }
  f.loft(type === "knight" ? silver : scarf, [
    [.356,.137,.124],[.373,.153,.134],[.4,.148,.127],[.419,.114,.114],
  ],16);
  if (f.nation === "nosta") {
    for (let i = 0; i < 12; i++) {
      const a = Math.PI * i / 6;
      f.bead(trim,.141*Math.cos(a),.38,.117*Math.sin(a),.087,.079);
    }
  } else if (f.nation === "ida" || type === "dagger") {
    // Doubled satin ribbons catch the light along the upper edge.
    for (const s of sides) {
      const edge: Point[] = [[s*.115,.4,.07],[s*.183,.391,.212],
        [s*.213,.369+s*.02,.299],[s*.263,.402+s*.064,.373]];
      const lower: Point[] = [[s*.109,.334,.074],[s*.178,.305,.21],
        [s*.204,.296+s*.022,.286],[s*.243,.298+s*.056,.333]];
      for (let i=1;i<edge.length;i++)
        f.facet(type === "dagger" ? enamel : scarf,[edge[i-1],edge[i],lower[i],lower[i-1]],true);
      f.rod(glint,edge[2],edge[3],.009,4);
    }
  } else if (f.nation === "rina") {
    for (const s of sides) {
      f.rod(trim,[s*.129,.385,-.08],[0,.311,-.135],.04,4);
      f.rod(shade,[s*.127,.368,-.082],[0,.3,-.135],.014,4);
    }
    f.bead(scarf,0,.321,-.146,.052,.072,.033);
  } else {
    for (const s of sides) {
      f.bead(trim,s*.153,.377,.01,.115,.057,.169);
      f.bead(shade,s*.151,.39,.01,.101,.039,.137);
      for (const z of [-.042,0,.042])
        f.bead(trim,s*.204,.363,z,.021,.046,.023);
    }
  }
  f.bead(gilt,0,.359,-.136,.048,.06,.029);
  f.bead(f.colors.shade,0,.358,-.15,.028,.035,.019);
}

function breastplate(f: Figure) {
  const { shade } = f.colors;
  f.loft(silver,[[.263,.132,.117],[.307,.151,.132],[.344,.157,.135],[.367,.136,.114]],"cut");
  f.rod(gilt,[0,.267,-.119],[0,.359,-.144],.019,4);
  for (const s of sides) {
    f.facet("#82a1bd",[[0,.267,-.122],[s*.104,.275,-.121],[s*.116,.334,-.133],[0,.306,-.143]],true);
    f.rod(pearl,[s*.082,.337,-.138],[0,.316,-.146],.012,4);
    f.rod(shade,[s*.092,.31,-.135],[0,.294,-.141],.013,4);
    f.loft(silver,[[.326,.059,.076,s*.177,.014],[.364,.056,.08,s*.178,.014],
      [.386,.038,.049,s*.164,.014]],8);
    f.drum(gilt,s*.175,.324,.014,.125,.013,.162,8);
  }
}

// The hem is at .185 and the soles at .119, on top of the enamel base.
export function soldier(f: Figure, type: UnitType, hands: Hands, seated = false) {
  const { shade, trim } = f.colors;
  if (!seated) {
    for (const s of sides) {
      const x = s*.075, z = s*.022;
      f.loft(ink,[
        [.119,.056,.084,x,z-.036],[.125,.064,.095,x,z-.036],[.139,.067,.098,x,z-.036],
      ],16);
      f.loft("#433455", [
        [.138,.067,.098,x,z-.036],[.153,.069,.099,x,z-.036],
        [.173,.065,.092,x,z-.031],[.183,.06,.079,x,z-.022],
        [.197,.056,.063,x,z-.005],[.224,.054,.058,x,z],
      ],16);
      f.bead("#866283",x,.168,z-.121,.055,.011,.014);
    }
    f.loft(shade,[[.182,.142,.118],[.191,.158,.126],[.22,.151,.125]],16);
    f.loft(trim,[[.194,.158,.129],[.205,.159,.13]],16);
  }
  if (f.paired && f.heroId === "oriha") {
    // Bow from the waist, leaving the feet and the train planted.
    f.at([0,.2,0], () => f.at([0,-.2,0], () => torso(f,type,hands)), [-.126,0,0]);
  } else torso(f,type,hands);
}

function torso(f: Figure, type: UnitType, hands: Hands) {
  const { shade, trim } = f.colors;
  const medic = type === "mindBender", covert = type === "dagger" || type === "cloak";
  const wool = f.heroId ? shade : medic ? pearl : covert ? shade : enamel;
  f.loft(wool,[[.202,.155,.13],[.21,.162,.132],[.27,.133,.109],
    [.314,.148,.126],[.354,.146,.119],[.391,.093,.092]],16);
  f.loft(ink,[[.238,.154,.125],[.274,.146,.115]],16);
  f.block(gilt,0,.255,-.118,.059,.041,.015);
  f.block(shade,0,.255,-.127,.034,.019,.007);
  if (f.heroId) hands = storyCostume(f,f.heroId);
  else if (type === "knight" || (type === "swordsman" && f.nation !== "determia")) breastplate(f);
  else if (f.nation === "determia") {
    // Russet leather across a double-breasted tunic.
    f.rod("#723c2d",[.128,.373,-.097],[-.112,.257,-.089],.045,6);
    f.rod("#b8703f",[.122,.37,-.12],[-.098,.263,-.116],.022,6);
    for (const s of sides) {
      f.bead(gilt,s*.049,.294,-.125,.025);
      f.bead(gilt,s*.049,.331,-.125,.025);
      f.block("#69342a",s*.106,.247,-.098,.063,.056,.043);
      f.block("#a25936",s*.106,.259,-.109,.064,.034,.029);
      f.bead(gilt,s*.106,.254,-.121,.014);
    }
  }
  else {
    f.rod(covert ? enamel : medic ? shade : trim,[.116,.379,-.099],[-.086,.267,-.116],.038,4);
    for (const x of [-.056,.046]) {
      f.bead(gilt,x,.292,-.122,.023);
      f.bead(gilt,x,.333,-.122,.023);
    }
  }
  const cuff = f.heroId === "myoukin" ? pearl : f.heroId ? trim : medic || covert ? enamel : shade;
  const glove = f.heroId ? f.heroId === "batu" ? "#6a4438" : f.heroId === "tangxu" ? pearl : gloves
    : covert ? ink : gloves;
  for (const s of sides) {
    const grip = hands[s < 0 ? 0 : 1], elbow: Point = [s*.174,.298,.014];
    f.loft(wool,[[.254,.046,.039,s*.178,.015],[.294,.067,.067,s*.173,.017],
      [.329,.07,.076,s*.161,.014],[.364,.066,.068,s*.146,.009],[.385,.036,.041,s*.135,.007]],12);
    // The same round cuff and glove follow each grip without flattening the
    // fist, even for an almost fully extended arm.
    f.along(elbow,grip,h => {
      const wrist = Math.max(h-.032,h*.56);
      f.loft(wool,[[-.048,.034,.036],[-.027,.061,.059],[.008,.07,.069],
        [wrist-.023,.066,.064],[wrist,.054,.054]],12);
      f.loft(cuff,[[wrist-.029,.066,.065],[wrist-.009,.069,.068],
        [wrist+.002,.061,.06]],12);
      f.drum(trim,0,wrist-.025,0,.139,.013,.137,12);
    });
    if (f.paired && f.heroId === "oriha") {
      f.at(grip,() => {
        f.bead(glove,0,0,0,.139,.078,.08);
        f.bead(glove,s*.011,.028,-.02,.06,.036,.036);
      },[0,0,s*.28]);
    } else {
      f.bead(glove,...grip,.116,.118,.116);
      f.bead(glove,grip[0]-.035*s,grip[1]+.032,grip[2]-.018,.05,.057,.056);
    }
  }
  if (!f.heroId) collar(f,type);
  head(f,type);
}

// The rendered yaw is either 90° or 180°. Undo its ±45° deviation from the
// camera diagonal so the attendant stays on screen right on either heading.
export function pairedCrew(f: Figure, type: UnitType, floor: number, afloat = false) {
  const side = f.facing === "left" ? 1 : -1;
  const lead = afloat ? .67 : .816, attendant = afloat ? .61 : .745;
  const foot = afloat ? .17 : .119;
  const hands: Hands = [[0,0,0],[0,0,0]];
  f.at([0,0,0], () => {
    f.person("myoukin",[lead*.272,floor-foot*lead,-.018],-side*.336,lead,() => soldier(f,type,hands,afloat));
    f.person("oriha",[-attendant*.328,floor-foot*attendant,.036],-.369,attendant,() => soldier(f,type,hands,afloat));
  },[0,side*Math.PI/4,0]);
}
