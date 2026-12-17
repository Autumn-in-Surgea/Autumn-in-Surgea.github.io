import type { HeroId } from "../../../game/types";
import type { Hands } from "./body";
import { enamel, gilt, glint, ink, pearl, sides, silver, type Figure, type Point } from "./sculpt";

export function flower(f: Figure, x: number, y: number, z: number, radius: number, petal = "#fff9ec") {
  for (let i=0;i<5;i++) {
    const a = i*Math.PI*.4;
    f.bead(petal,x+radius*Math.sin(a),y+radius*Math.cos(a),z, radius*1.51,radius*1.51,radius*.8);
  }
  f.bead(gilt,x,y,z-radius*.5,radius*1.24);
}

function skirt(f: Figure, color: string, trim: string) {
  f.loft(color,[[.158,.175,.146],[.179,.185,.15],[.237,.16,.131],[.27,.142,.116]],20);
  f.loft(trim,[[.163,.18,.149],[.174,.185,.152]],20);
}

function cape(f: Figure) {
  const { shade, trim } = f.colors;
  f.loft(shade,[[.193,.244,.096,0,.156],[.273,.226,.121,0,.119],
    [.361,.198,.094,0,.092],[.397,.136,.07,0,.073]],20);
  f.loft(trim,[[.201,.243,.098,0,.152],[.217,.245,.102,0,.148]],20);
  for (const s of sides) {
    f.bead(shade,s*.15,.372,.008,.164,.087,.213);
    f.rod(trim,[s*.209,.355,-.067],[s*.088,.38,-.115],.016);
  }
}

// Turn the wrist slightly toward the camera without swapping hands. The
// paired figures already stand nearly face-on under their shared transform.
function wristTurn(f: Figure) {
  if (f.paired || f.facing === "front") return 0;
  return f.facing === "left" ? .36 : -.36;
}

function notebook(f: Figure, cover: string, plum = false) {
  f.at([.07,.282,-.183],() => {
    f.block(pearl,0,0,0,.128,.161,.043);
    f.block(cover,.058,0,0,.026,.175,.054);
    for (const s of sides) {
      f.block(cover,0,0,s*.024,.142,.177,.01);
      f.block(gilt,s*.061,0,-.031,.005,.165,.003);
    }
    if (plum) flower(f,0,.038,-.032,.016);
    else f.block(pearl,0,.037,-.03,.071,.026,.004);
  },[.23,wristTurn(f),-.26]);
}

function foldedLinen(f: Figure) {
  f.at([.024,.28,-.241], () => {
    for (let i=0;i<3;i++) {
      f.block(i === 1 ? "#ecdae2" : "#fff8f4",0,i*.035,0,.248-i*.007,.042,.139);
      f.block("#f7e9e5",0,i*.035,-.07,.19,.023,.008);
    }
    f.block(f.colors.scarf,.054,.032,-.074,.027,.105,.009);
    f.block(f.colors.scarf,.054,.092,0,.027,.009,.152);
    f.rod(gilt,[-.082,.093,-.053],[-.053,.093,.011],.008,5);
    f.at([-.048,.094,.019],()=>flower(f,0,0,0,.016,"#eebb64"), [Math.PI/2,0,0]);
    f.bead("#dc9935",-.079,.094,-.012,.021,.008,.015);
    f.bead("#dc9935",-.048,.094,-.022,.02,.008,.014);
    for (const s of sides) {
      f.bead(f.colors.scarf,.054+.021*s,.101,.018,.045,.019,.037);
    }
    f.bead(gilt,.054,.106,.018,.017);
  },[.089,.04,-.047]);
}

function lapels(f: Figure) {
  for (const s of sides) {
    f.rod(f.colors.trim,[s*.118,.393,-.063],[0,.289,-.135],.031,4);
    f.rod(f.colors.shade,[s*.137,.379,-.068],[s*.024,.282,-.13],.025,4);
  }
}

function pocketWatch(f: Figure, worn = false) {
  const caseColor = worn ? "#d2a65f" : gilt;
  const chain: Point[] = worn
    ? [[.099,.36,-.119],[.087,.298,-.142],[.051,.284,-.156],[.021,.307,-.145]]
    : [[.049,.342,-.149],[.06,.239,-.176],[.117,.218,-.191],[.195,.241,-.191],[.195,.315,-.19]];
  for (let i=1;i<chain.length;i++) f.rod(caseColor,chain[i-1],chain[i],.012,6);
  f.at(worn ? [.026,.265,-.163] : [.195,.32,-.224],() => {
    f.bead(caseColor,0,.074,0,.039);
    f.rod(caseColor,[0,0,0],[0,0,-.033],.138,20);
    f.rod(pearl,[0,0,-.031],[0,0,-.037],.112,20);
    for (const s of sides) {
      f.block("#874426",0,s*.046,-.04,.008,.014,.005);
      f.block("#874426",s*.046,0,-.04,.014,.008,.005);
    }
    f.rod(ink,[0,0,-.04],[.025,.022,-.04],.008,4);
    f.rod(ink,[0,0,-.04],[-.03,.013,-.04],.008,4);
  },[.42,wristTurn(f),.11],worn ? .63 : 1);
}

function foldingCamera(f: Figure): Hands {
  const yaw = wristTurn(f);
  const grip = (s: number): Point => [.023+s*.125,.291,-.206-s*.122*Math.sin(yaw)];
  f.at([.023,.296,-.218],() => {
    f.block("#88442b",0,0,0,.217,.153,.067);
    for (const s of sides) {
      f.block(gilt,s*.093,0,-.03,.016,.148,.013);
      f.block(gilt,0,s*.069,-.034,.194,.012,.012);
    }
    for (let i=0;i<3;i++) f.block(ink,0,0,-.037-i*.019,.156-.014*i,.122-.01*i,.023);
    f.block("#a55c33",0,0,-.094,.123,.104,.023);
    f.rod(gilt,[0,0,-.1],[0,0,-.13],.092,16);
    f.rod(ink,[0,0,-.126],[0,0,-.14],.075,16);
    f.bead("#1d6779",0,0,-.14,.056,.056,.014);
    f.bead(pearl,.011,.012,-.149,.014);
  },[.39,yaw,0]);
  return [grip(-1),grip(1)];
}

function clockworkBird(f: Figure): Point {
  // Reach past the mane on the far side. On the near side, carry the
  // little bird out from the shoulder, clear of Tang Xu's cheek.
  const far = f.facing === "left";
  const hand: Point = far ? [.268,.266,-.297] : [.307,.326,-.074];
  f.at([hand[0],hand[1]+.088,hand[2]],() => {
    f.bead("#bd622b",0,0,0,.132,.091,.092);
    f.bead(gilt,-.049,.047,0,.078,.077,.069);
    f.bead(ink,-.058,.056,-.032,.019);
    f.rod(glint,[-.075,.042,0],[-.111,.044,0],.023,5);
    f.rod(gilt,[.026,0,0],[.099,.042,.003],.034,5);
    f.bead(gilt,.015,.002,-.041,.076,.058,.018);
    f.bead("#186572",.017,.002,-.049,.052,.035,.013);
    f.rod(gilt,[.022,.01,0],[.022,.079,0],.013);
    for (const s of sides) {
      f.bead(gilt,.022+s*.019,.083,0,.042,.041,.015);
      f.bead("#824521",.022+s*.019,.083,-.008,.019,.018,.004);
    }
  },[.45,far ? .52 : -.52,0],1.19);
  return hand;
}

function fountainPen(f: Figure): Point {
  const far = f.facing === "left";
  const hand: Point = far ? [.197,.261,-.221] : [.216,.285,-.171];
  f.at(hand,() => {
    f.drum("#263853",0,.022,0,.032,.204);
    f.drum(gilt,0,.113,0,.037,.018);
    f.loft(silver,[[.122,.013,.011],[.139,.018,.012],[.169,.003,.003]],6);
  },[far ? -.38 : .37,0,far ? -.46 : -.52]);
  return hand;
}

function musicBox(f: Figure) {
  f.at([0,.291,-.21],() => {
    // A punched paper roll feeds into the brass cylinder of a walnut box.
    f.block("#854426",0,-.035,0,.229,.105,.098);
    for (const s of sides) {
      f.block(gilt,0,-.035+s*.048,0,.238,.012,.106);
      f.block("#522d27",s*.094,.026,-.006,.025,.046,.083);
    }
    f.rod(gilt,[-.096,.025,-.031],[.096,.025,-.031],.051,14);
    f.rod(pearl,[-.068,.113,.013],[.068,.113,.013],.033,12);
    f.block("#ffe6ae",0,.071,.006,.136,.095,.008);
    for (const [i,y] of [0,1,0,2,1].entries()) {
      f.block("#563736",i*.024-.048,.054+y*.02,.001,.013,.016,.004);
    }
    f.bead(gilt,0,-.036,-.05,.034,.034,.016);
    f.rod(gilt,[.104,.026,0],[.134,.026,0],.014);
    f.rod(gilt,[.134,.026,0],[.134,.072,0],.012);
    f.bead("#713828",.147,.072,0,.043,.022,.022);
  },[.35,0,.1]);
}

function charts(f: Figure) {
  for (let i=-1;i<=1;i++) {
    f.at([i*.066,.286,-.211], () => {
      f.block(i ? "#ffe3a7" : pearl,0,0,0,.077,.139,.008);
      f.block("#47b3ba",0,.04-i*.021,-.006,.068,.024,.005);
      f.rod("#368f7d",[-.026,-.043,-.006],[.022,-.016,-.006],.009,4);
    },[.28,i ? -.39 : .39,.08]);
  }
  f.rod("#935526",[.187,.209,.078],[.187,.379,.162],.071,12);
  f.rod(pearl,[.187,.378,.162],[.187,.412,.179],.065,12);
}

// The gloves follow the prop, including when the same person sits on a raft.
export function storyCostume(f: Figure, id: HeroId): Hands {
  const { shade, trim, scarf } = f.colors;
  const collar = id === "oriha" || id === "eugene" ? pearl : scarf;
  if (id === "myoukin" || id === "oriha")
    f.loft(collar,[[.365,.111,.106],[.382,.125,.111],[.414,.11,.079]],16);
  else f.loft(collar,[[.36,.139,.117],[.383,.14,.118],[.411,.11,.092]],16);
  f.bead(enamel,0,.34,-.132,.036,.046,.018);
  switch (id) {
    case "myoukin":
      skirt(f,shade,pearl);
      cape(f);
      f.loft("#fff5fa",[[.173,.084,.028,0,-.137],[.252,.048,.023,0,-.124],
        [.357,.068,.034,0,-.111],[.398,.043,.023,0,-.101]],14);
      for (const s of sides) {
        f.rod(trim,[s*.081,.177,-.142],[s*.04,.278,-.136],.009,5);
        f.bead("#413775",s*.038,.373,-.161,.083,.055,.031);
        f.rod(shade,[0,.378,-.159],[s*.039,.294,-.157],.029,4);
      }
      f.bead("#292649",0,.373,-.181,.049,.042,.036);
      f.rod(gilt,[-.052,.334,-.144],[-.081,.312,-.132],.008,5);
      f.rod(gilt,[-.081,.312,-.132],[-.124,.361,-.131],.008,5);
      flower(f,-.118,.365,-.135,.023);
      notebook(f,shade,true);
      // The lenses turn with the head even on solo pieces. Keep the thumb
      // just outside the rim on either heading.
      return [f.paired ? [-.179,.552,-.239] : f.facing === "left"
        ? [-.239,.527,-.135] : [-.131,.515,-.278], [.113,.239,-.207]];
    case "oriha":
      skirt(f,shade,pearl);
      f.loft("#fffcf6",[[.188,.185,.022,0,-.137],[.252,.132,.023,0,-.116],
        [.278,.089,.026,0,-.124],[.365,.104,.029,0,-.12]],12);
      for (const s of sides) {
        f.rod(pearl,[s*.12,.38,-.091],[s*.078,.266,-.126],.041,6);
        f.bead(scarf,s*.034,.357,-.146,.07,.054,.034);
        if (f.paired) {
          f.rod(scarf,[0,.351,-.159],[s*.038,.302,-.16],.023,5);
          for (let i=0;i<5;i++)
            f.bead("#fff4f0",s*(.09+.013*i),.293+.024*i,-.118+.006*i,.046,.048,.034);
        }
      }
      f.bead(gilt,0,.357,-.163,.031);
      for (let i=-4;i<=4;i++) f.bead(pearl,i*.036,.19,-.145,.05,.041,.02);
      if (f.paired) {
        foldedLinen(f);
        return [[-.054,.243,-.256],[.104,.242,-.251]];
      }
      for (let i=0;i<3;i++) {
        f.block(i%2 ? "#f1e1e9" : "#fff9f6",0,.259+i*.033,-.239,.193,.034,.116);
        f.block(gilt,.055,.259+i*.033,-.299,.012,.03,.006);
      }
      return [[-.113,.238,-.207],[.113,.238,-.207]];
    case "batu":
      cape(f);
      lapels(f);
      for (const s of sides) {
        f.block("#3a573f",s*.078,.244,-.119,.082,.071,.029);
        f.block(trim,s*.078,.27,-.141,.083,.014,.014);
        f.bead(gilt,s*.16,.381,-.019,.049,.021,.047);
      }
      f.at([.147,.293,-.17],() => {
        f.block("#c2a17c",0,0,0,.128,.162,.026);
        f.block("#e2c298",0,.057,-.019,.129,.048,.009);
        f.bead(gilt,0,.029,-.024,.025,.025,.016);
      },[.23,wristTurn(f),.12]);
      return [[-.209,.254,-.104],[.181,.232,-.168]];
    case "linling":
      lapels(f);
      return foldingCamera(f);
    case "eugene":
      cape(f);
      lapels(f);
      f.loft(pearl,[[.264,.018,.007,0,-.131],[.36,.064,.022,0,-.126]],8);
      for (const s of sides) f.bead(pearl,s*.037,.355,-.154,.089,.066,.046);
      f.bead(gilt,0,.355,-.173,.044);
      f.bead(scarf,0,.355,-.19,.029);
      pocketWatch(f);
      return [[-.177,.257,-.106],[.199,.321,-.171]];
    case "yuqian":
      for (const s of sides) {
        f.bead(trim,s*.165,.377,.001,.069,.027,.085);
        for (const y of [.28,.316,.35]) f.bead(gilt,s*.041,y,-.13,.026);
      }
      f.block("#744333",-.126,.259,-.188,.152,.183,.02);
      f.block(pearl,-.126,.258,-.2,.131,.161,.011);
      f.block(trim,-.126,.333,-.208,.071,.027,.012);
      for (let i=0;i<3;i++) f.block("#815c42",-.127,.306-i*.018,-.208,.093,.006,.005);
      f.rod("#e1b47b",[.11,.191,-.212],[.184,.367,-.214],.063,14);
      f.rod(ink,[.177,.351,-.214],[.184,.369,-.214],.051,14);
      f.rod(pearl,[.18,.359,-.214],[.186,.371,-.214],.034,14);
      return [[-.172,.215,-.187],[.151,.268,-.194]];
    case "tangxu":
      cape(f);
      for (const s of sides) {
        f.bead(gilt,s*.17,.392,.002,.121,.051,.164);
        for (const z of [-.045,0,.045]) f.bead(gilt,s*.217,.364,z,.027,.063,.028);
        for (const y of [.27,.311,.352]) {
          f.rod(gilt,[0,y,-.14],[s*.084,y+.013,-.109],.015);
          f.bead(glint,s*.084,y+.013,-.109,.023);
        }
      }
      return [[-.12,.29,-.174],clockworkBird(f)];
    case "eirin":
      skirt(f,"#363244","#69596b");
      f.loft(scarf,[[.33,.163,.131],[.356,.177,.156],[.389,.169,.148],[.409,.137,.12]],18);
      f.loft("#532738",[[.351,.176,.156],[.367,.177,.156]],18);
      f.loft("#f3b66b",[[.375,.173,.153],[.381,.173,.153]],18);
      for (const s of sides) {
        f.rod("#592945",[s*.062,.331,-.13],[s*.068,.395,-.14],.021,4);
        f.rod("#e1a66a",[s*.084,.336,-.118],[s*.089,.395,-.128],.008,4);
      }
      f.block(scarf,-.094,.276,-.125,.079,.175,.05);
      for (let i=0;i<4;i++) f.block(i%2 ? "#563349" : trim,-.093,.212+.029*i,-.152,.078,.011,.009);
      flower(f,-.096,.354,-.135,.017);
      notebook(f,"#845036");
      return [[-.164,.269,-.123],[.135,.251,-.196]];
    case "sera":
      f.loft(trim,[[.34,.123,.13],[.386,.144,.134],[.412,.119,.108]],16);
      lapels(f);
      f.bead(gilt,-.116,.354,-.091,.048,.048,.023);
      f.bead(scarf,-.116,.354,-.103,.033,.031,.012);
      f.at([-.115,.27,-.184],() => {
        f.block(shade,0,0,0,.14,.167,.035);
        f.block(pearl,0,0,-.021,.123,.151,.012);
        f.block(scarf,0,.045,-.028,.086,.014,.005);
        for (const y of [.017,-.004]) f.block(trim,0,y,-.028,.086,.008,.005);
      },[.27,wristTurn(f),.17]);
      pocketWatch(f,true);
      return [[-.156,.232,-.184],fountainPen(f)];
    case "mira":
      skirt(f,shade,trim);
      f.block(pearl,0,.308,-.126,.085,.116,.019);
      for (const s of sides) {
        f.rod(trim,[s*.198,.364,-.046],[s*.099,.371,-.109],.016,4);
        f.bead(scarf,s*.033,.357,-.144,.079,.056,.048);
        f.block(gilt,s*.093,.331,-.111,.029,.028,.021);
        f.block(scarf,s*.107,.318,-.111,.024,.021,.023);
      }
      musicBox(f);
      return [[-.135,.258,-.184],[.135,.263,-.179]];
    case "mio":
      skirt(f,shade,trim);
      cape(f);
      lapels(f);
      f.bead(gilt,0,.353,-.154,.062,.063,.018);
      f.bead(pearl,0,.353,-.165,.041,.043,.012);
      charts(f);
      return [[-.141,.272,-.182],[.142,.286,-.178]];
  }
}
