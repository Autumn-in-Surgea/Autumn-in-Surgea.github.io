import type { HeroId } from "../../../game/types";
import { bob, fringe, lock, temple } from "./hair";
import { flower } from "./storyCostume";
import { gilt, glint, ink, pearl, sides, type Figure, type Point } from "./sculpt";

// The heads use the army's curved face and pose. With the regulation hats
// removed, the parted hair now continues over the crown to the nape.
function crown(f: Figure) {
  const rows = [
    [.11,.205,.183],[.15,.197,.176],[.188,.17,.149],
    [.213,.129,.117],[.233,.079,.069],[.24,.023,.022],[.241,.001,.001],
  ].map(([y,x,z]) => Array.from({ length: 48 }, (_,j): Point => {
    const a = j*Math.PI/24, ridge = .0045*Math.sin(j*Math.PI/4);
    return [Math.sin(a)*x,y + ridge*x*4,Math.cos(a)*z + .004];
  }));
  f.hairPanel(rows,(i,j) => .07 + .18*Math.sin(i*.8) - (j%8 === 0 ? .28 : 0),true);
}

function longHair(f: Figure, s: number, end: number) {
  for (const index of [-1,0,1]) {
    const reach = end + Math.abs(index)*.036;
    lock(f, [
      [s*.18,.115,.052+index*.062,.035,.021,-.15],
      [s*.203,.068,.079+index*.071,.062,.041,.04],
      [s*.226,-.025,.081+index*.076,.066,.044,.25],
      [s*.228,-.097,.102+index*.071,.061,.046,.06],
      [s*.221,-.179,.145+index*.072,.068,.039,-.06],
      [s*.226,reach+.082,.194+index*.074,.052,.032,.11],
      [s*.257,reach+.021,.218+index*.073,.032,.024,-.05],
      [s*.291,reach,.231+index*.075,.002,.003,-.31],
    ],s*1.27);
  }
}

function headband(f: Figure, color: string, width: number, high: number) {
  const arch = (z: number, lift: number) => Array.from({length: 29},(_,i): Point => {
    const a = (i/28-.5)*Math.PI;
    return [(.241+lift)*Math.sin(a),(high+lift)*Math.cos(a),z];
  });
  f.panel(color,[arch(width*.5,.002),arch(0,.012),arch(-width,.002),arch(-width,-.019)]);
  f.panel(pearl,[arch(-width*.63,.008),arch(-width*.78,.006)]);
}

function glasses(f: Figure) {
  for (const s of sides) {
    const rim = (i: number): Point => {
      const a = i*Math.PI/10;
      return [s*(.086+.073*Math.cos(a)),-.032+.062*Math.sin(a),-.207+.006*Math.cos(a)];
    };
    for (let i=0;i<20;i++) f.rod(gilt,rim(i),rim(i+1),.009,6);
    f.rod(gilt,rim(0),[s*.217,-.019,-.118],.012);
    f.bead(glint,s*.153,-.056,-.205,.011,.013,.013);
  }
  f.rod(gilt,[-.016,-.022,-.21],[.016,-.022,-.21],.009,6);
}

function maidBonnet(f: Figure) {
  headband(f,f.colors.shade,.052,.244);
  for (let i=-6;i<=6;i++) {
    const angle = i*.203;
    f.at([.234*Math.sin(angle),.255*Math.cos(angle),-.016],() => {
      f.loft("#fffaff",[[-.033,.033,.032],[.024,.043,.028],[.047,.026,.017]],8);
      f.bead("#e6daf0",0,.023,-.025,.012,.041,.012);
    },[.23,0,-angle]);
  }
  for (const s of sides) {
    for (const v of sides) f.bead(f.colors.scarf,s*.247,.076+v*.026,-.04,.055,.069,.079);
    f.bead(gilt,s*.263,.076,-.075,.03);
    f.rod(f.colors.scarf,[s*.249,.055,-.039],[s*.266,-.04,-.021],.026,4);
  }
}

function detectiveHat(f: Figure) {
  const brown = "#884a31";
  f.loft(brown,[[.104,.188,.091,0,-.172],[.118,.199,.109,0,-.172],[.128,.188,.101,0,-.172]],24);
  f.loft("#4b2f2c",[[.109,.242,.229],[.171,.243,.23]],24);
  f.loft(brown,[[.162,.243,.232],[.18,.264,.238],[.212,.244,.218],
    [.251,.207,.186],[.282,.132,.106],[.303,.025,.021]],16);
  for (let j=0;j<8;j++) {
    const a = j*Math.PI/4;
    const top: Point = [.132*Math.sin(a),.283,.108*Math.cos(a)];
    f.rod("#a56a50",[0,.303,0],top,.009,4);
    const mid: Point = [.208*Math.sin(a),.252,.188*Math.cos(a)];
    f.rod("#a56a50",top,mid,.009,4);
    f.rod("#a56a50",mid,[.246*Math.sin(a),.214,.22*Math.cos(a)],.009,4);
  }
  f.bead("#6b3c28",0,.305,0,.046,.024);
  f.block(gilt,.147,.141,-.179,.044,.04,.036);
  f.block(brown,.147,.141,-.183,.029,.025,.035);
  for (const s of sides) {
    f.bead(gilt,s*.248,-.048,-.075,.031);
    f.loft("#13ccc7",[[-.138,.004,.004,s*.259,-.083],[-.105,.026,.028,s*.258,-.081],
      [-.067,.007,.009,s*.25,-.076]],6);
  }
}

function busby(f: Figure) {
  const { shade } = f.colors;
  f.loft("#221e2b",[[.137,.193,.168],[.17,.212,.187],[.297,.209,.189],[.326,.182,.163]],24);
  for (let j=0;j<20;j++) {
    const a = j*Math.PI/10;
    f.at([.201*Math.sin(a),.229,.18*Math.cos(a)],() => {
      f.loft(j%2 ? "#382b3b" : "#292335",[[-.086,.022,.012],[-.018,.035,.023],
        [.055,.037,.025],[.09-(j%3)*.008,.019,.013]],8);
    },[0,a,0]);
  }
  f.drum(shade,0,.324,0,.351,.013,.309,24);
  f.drum(gilt,0,.328,0,.295,.01,.254,20);
  f.drum(shade,0,.335,0,.268,.012,.231,20);
  f.loft(shade, [[.037,.021,.053,.222,.06],[.182,.027,.078,.219,.046],
    [.286,.039,.068,.199,.016],[.327,.036,.061,.156,0]],10);
  for (const s of sides) {
    f.rod(gilt,[0,.181,-.213],[s*.111,.203,-.172],.017,6);
    f.rod(glint,[s*.111,.203,-.172],[s*.173,.255,-.119],.014,6);
  }
  f.bead(gilt,0,.199,-.206,.077,.094,.03);
  f.bead(shade,0,.203,-.225,.039,.047,.017);
  // Three curls of the plume droop over one edge of the fur cap.
  for (let j=-1;j<=1;j++) {
    const z = j*.043;
    f.loft(j === 1 ? "#ede1fa" : "#fff9e9",[
      [.273+z*.37,.004,.008,-.312,-.03+z],[.326,.032,.031,-.289,-.04+z],
      [.365,.048,.04,-.256,-.05+z],[.404,.041,.037,-.212,-.068+z],
      [.411+z*.16,.014,.019,-.208,-.068+z]],10);
    f.loft("#fff9e9",[[.264,.011,.012,-.164,-.12+z],[.345,.04,.036,-.175,-.105+z],
      [.393,.03,.031,-.19,-.085+z],[.409,.015,.018,-.21,-.069+z]],10);
  }
  f.bead(gilt,-.17,.278,-.121,.052);
  f.bead(gilt,.221,.052,.05,.052,.026,.114);
}

function listeningSet(f: Figure) {
  const leather = "#5a302c", copper = "#bd6629";
  headband(f,leather,.036,.256);
  f.at([.155,.087,-.183],()=> {
    f.rod(gilt,[-.057,-.021,0],[.059,.021,0],.01);
    flower(f,.017,.007,-.01,.024,"#f67058");
    flower(f,-.032,-.009,-.01,.014,"#ffb283");
  },[.23,-.48,.12]);
  for (const s of sides) {
    f.bead(leather,s*.25,-.016,-.023,.075,.156,.156);
    f.rod(gilt,[s*.265,-.016,-.023],[s*.287,-.016,-.023],.139,16);
    f.rod(copper,[s*.281,-.016,-.023],[s*.304,-.016,-.023],.117,16);
    f.bead(ink,s*.301,-.016,-.023,.039,.073,.073);
    f.bead(gilt,s*.319,-.016,-.023,.022);
    for (const k of sides) {
      f.rod(copper,[s*.233,.093,k*.017],[s*.264,.052,k*.019],.015);
      f.rod(gilt,[s*.264,.052,k*.019],[s*.277,.025,k*.036],.012);
    }
    f.rod(leather,[s*.277,-.069,-.023],[s*.299,-.139,-.051],.012,6);
    f.rod(leather,[s*.299,-.139,-.051],[s*.198,-.211,-.058],.012,6);
    f.rod(leather,[s*.198,-.211,-.058],[s*.063,-.227,-.012],.012,6);
    for (const dz of [-.099,.033]) {
      f.loft("#c54e34",[[-.15,.004,.005,s*.28,dz+.016],[-.131,.021,.02,s*.242,dz],
        [-.103,.026,.025,s*.22,dz],[-.075,.016,.017,s*.211,dz]],8);
    }
  }
}

function gentleman(f: Figure, inspector: boolean) {
  f.loft(f.colors.hair,[[-.114,.152,.091,0,.076],[-.02,.215,.134,0,.063],
    [.069,.222,.167,0,.033],[.144,.189,.132,0,.027]],20);
  f.at([0,.005,.024],()=>crown(f),[0,0,0],.925);
  for (const s of sides) {
    f.bead(inspector ? "#b7744e" : "#ffbc94",s*.203,-.036,-.056,.057,.082,.043);
    const grey = inspector ? "#b5aba2" : "#e5deea";
    f.loft(grey,[[-.054,.011,.017,s*.193,-.091],[.023,.036,.068,s*.193,-.089],
      [.094,.046,.076,s*.172,-.077],[.158,.018,.043,s*.14,-.084]],10);
    for (let i=0;i<3;i++) {
      const dy = i*.027;
      f.loft(i === 1 ? f.colors.hair : grey,[[.004+dy,.004,.006,s*.155,-.146],
        [.039+dy,.024,.03,s*.185,-.127],[.06+dy,.031,.046,s*.197,-.064],
        [.082+dy,.016,.013,s*.205,.011]],10);
    }
  }
  if (inspector) {
    for (let i=-4;i<=4;i++) {
      const u = i/4;
      const depth = -.155 + .029*Math.abs(u);
      lock(f,[
        [u*.158+.029,.251-Math.abs(u)*.058,depth+.089,.002,.004,-.03],
        [u*.148,.21-Math.abs(u)*.049,depth+.065,.045,.041,.12],
        [u*.168,.168-Math.abs(u)*.046,depth+.027,.047,.043,.17],
        [u*.171,.122-Math.abs(u)*.047,depth+.006,.034,.033,.05],
        [u*.175-.025,.089-Math.abs(u)*.061,depth+.005,.005,.008,-.26],
      ],u*.39);
    }
    return;
  }
  // Waves combed away from the part, leaving the entire brow visible.
  for (let i=0;i<6;i++) {
    const u = (i-2.5)/2.5;
    const depth = -.163 + .042*Math.abs(u);
    lock(f,[
      [u*.132,.229,depth+.08,.015,.015,-.17],
      [u*.173,.212,depth+.035,.047,.049,.24],
      [u*.183,.186,depth+.007,.059,.051,.29],
      [u*.128-.032,.161,depth-.003,.048,.046,.07],
      [u*.099-.046,.131,depth-.016,.042,.032,-.07],
      [u*.081-.044,.113,depth-.011,.018,.008,-.22],
    ],u*.65);
  }
  lock(f,[[.04,.189,-.175,.047,.034,.17],[.091,.148,-.177,.042,.027,.08],
    [.115,.097,-.157,.03,.018,-.17],[.105,.055,-.163,.017,.015,-.11],
    [.086,.043,-.169,.004,.006,-.26]]);
}

export function storyHead(f: Figure, id: HeroId, afloat: boolean) {
  if (id === "batu" || id === "eugene") return gentleman(f, id === "batu");
  const short = id === "oriha" || id === "sera" || id === "mira" || id === "linling";
  bob(f,short ? -.135 : -.191);
  crown(f);
  for (const s of sides) {
    if (!short && id !== "yuqian")
      longHair(f,s,afloat ? -.224 : id === "myoukin" ? -.377 : id === "eirin" ? -.252 : -.297);
    temple(f,s,short);
    fringe(f,s*.141,s*.151,s*.163,.056,.003);
    fringe(f,s*.092,s*.106,s*.125,.055,.049);
  }
  if (id === "oriha") {
    for (const s of sides) {
      fringe(f,s*.053,s*.06,s*.073,.05,.048);
      fringe(f,s*.019,s*.022,s*.021,.043,.046,.005);
    }
  } else if (id === "sera") {
    fringe(f,.08,.121,.166,.056,-.029);
    fringe(f,.023,.109,.145,.039,.019,.011);
    fringe(f,-.009,-.011,-.113,.059,.047);
    fringe(f,.074,.013,-.036,.046,.017,.013);
  } else if (id === "myoukin" || id === "mio" || id === "yuqian") {
    fringe(f,.047,.042,.104,.054,.051);
    fringe(f,-.057,-.074,-.093,.068,.034);
    fringe(f,.009,.048,-.021,.073,id === "myoukin" ? -.007 : .012,.008);
    fringe(f,-.003,-.014,.043,.027,.025,.025);
  } else {
    fringe(f,-.065,-.114,-.143,.06,.047);
    fringe(f,.07,.036,-.073,.068,.04,.006);
    fringe(f,.013,-.037,-.115,.066,.05);
    fringe(f,.113,.095,.057,.05,.036);
    fringe(f,.047,.012,-.045,.021,.018,.022);
  }

  switch (id) {
    case "myoukin":
      headband(f,f.colors.shade,.053,.251);
      return glasses(f);
    case "oriha": return maidBonnet(f);
    case "linling": return detectiveHat(f);
    case "yuqian":
      f.bead(f.colors.hair,.101,-.062,.204,.184,.129,.174);
      f.bead(ink,.115,-.087,.235,.147,.067,.154);
      for (let i=-1;i<=1;i++) {
        const dz = i*.032;
        f.at([0,0,0],()=>lock(f,[
          [.119,-.075,.244+dz,.031,.028,-.14],
          [.177,-.121,.268+dz,.064,.037,.03],
          [.209,-.176,.274+dz,.071,.045,.34],
          [.225,-.234,.289+dz,.067,.038,.02],
          [.215,-.298,.294+dz,.041,.03,-.12],
          [.234,-.342+dz,.302+dz,.014,.019,-.26],
          [.28,-.358+dz,.311+dz,.004,.005,-.11],
        ],1.03),[0,0,0],afloat ? .74 : 1);
      }
      f.rod(f.colors.hair,[.039,.228,0],[.084,.264,-.031],.016);
      f.rod(f.colors.hair,[.084,.264,-.031],[.139,.25,-.043],.012);
      return;
    case "tangxu": return f.at([0,-.026,.009],()=> busby(f),[0,0,0],1.14);
    case "mira": return listeningSet(f);
    case "sera":
      for (const s of sides) for (const y of [.028,.056])
        f.rod(f.colors.scarf,[s*.248,y,-.127],[s*.246,y+.014,-.048],.014,5);
      return;
    case "eirin":
    case "mio":
      for (const s of sides) {
        for (let i=0;i<6;i++) {
          f.at([s*(.215+.035*Math.sin(i*.66)),.106-i*.018,-.116+i*.044],()=> {
            f.bead(f.colors.hair,0,0,0,.066,.076,.091);
          },[i%2 ? .8 : -.8,0,s*.26]);
        }
        const ribbon = id === "mio" ? "#188f93" : f.colors.scarf;
        f.bead(ribbon,s*.254,.019,.126,.065,.112,.061);
        f.bead(ribbon,s*.26,-.028,.19,.076,.057,.094);
        f.rod(ribbon,[s*.257,0,.149],[s*.314,-.188,.191],.042,4);
        if (id === "mio") {
          f.rod(ribbon,[s*.271,.052,.09],[s*.352,-.178,.124],.032,4);
          for (let i=0;i<5;i++) {
            const a = i*Math.PI*.4;
            f.bead(pearl,s*.281,.039+.028*Math.cos(a),.062+.028*Math.sin(a),.043);
          }
          f.bead(gilt,s*.299,.039,.062,.036);
          f.bead(gilt,s*.232,-.069,-.089,.026);
          f.bead(f.colors.scarf,s*.236,-.097,-.088,.026,.047,.029);
        } else f.bead(gilt,s*.272,-.01,.151,.038);
      }
      return;
  }
}
