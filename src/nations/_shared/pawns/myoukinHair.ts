import { lock } from "./hair";
import { gilt, glint, sides, type Figure, type Point } from "./sculpt";

// The curl reverses direction at its end. Interpolate the cross sections
// as well as their centres so the thin ends flow into the broad locks.
type Strand = Parameters<typeof lock>[1][number];
function curl(f: Figure, path: Strand[], turn: number) {
  const smooth: Strand[] = [];
  for (let i=0;i<path.length-1;i++) {
    const a = path[Math.max(0,i-1)], b = path[i], c = path[i+1], d = path[Math.min(i+2,path.length-1)];
    smooth.push(b,b.map((value,k) => (9*(value+c[k])-a[k]-d[k])/16) as Strand);
  }
  lock(f,[...smooth,path[path.length-1]],turn);
}

// Above the temples the velvet band follows both the dome and the parting.
// The last section tucks under the hair in front of each ear.
function band(f: Figure) {
  const arc = (h: number, depth: number) => Array.from({length:41},(_,i): Point => {
    const a = (i-20)*.067, t = Math.cos(a);
    return [.226*Math.sin(a),h*t+.005,-.055+(depth+.055)*t];
  });
  f.panel("#27224c",[
    arc(.223,-.081),arc(.23,-.114),arc(.211,-.164),arc(.191,-.186),arc(.177,-.165),
  ]);
  f.panel("#514675",[arc(.23,-.115),arc(.225,-.128)]);
  f.panel("#ffe5a9",[arc(.2,-.18),arc(.196,-.184)]);
}

function spectacles(f: Figure) {
  for (const s of sides) {
    const rim = (i: number): Point => {
      const a = i*Math.PI/12;
      return [s*(.087+.074*Math.cos(a)),-.031+.059*Math.sin(a),-.207+.009*Math.cos(a)];
    };
    for (let i=0;i<24;i++) f.rod(i < 13 ? "#dc8b32" : gilt,rim(i),rim(i+1),.0075,6);
    f.rod(gilt,rim(1),[s*.215,-.002,-.114],.008);
    f.bead(gilt,...rim(1),.014,.018,.021);
    f.rod(glint,rim(15),rim(17),.008,5);
    f.rod("#e5a033",[s*.013,-.022,-.216],[0,-.014,-.221],.008,6);
  }
}

// A broad S-shaped centre lock turns to a point between the lenses. The
// two neighbouring sections part high enough to expose both eyebrows.
function fringe(f: Figure) {
  for (const s of sides) {
    lock(f,[
      [s*.058,.22,-.093,.044,.021,-.3],
      [s*.079,.183,-.139,.062,.028,-.1],
      [s*.092,.145,-.154,.065,.034,.22],
      [s*.104,.126,-.157,.061,.036,.78],
      [s*.113,.099,-.159,.054,.032,.09],
      [s*.131,.071,-.16,.041,.025,-.04],
      [s*.147,.057,-.153,.023,.018,-.15],
      [s*.166,.043,-.14,.002,.002,-.23],
    ],s*.39);
  }
  lock(f,[
    [-.018,.219,-.115,.038,.019,-.23],
    [-.023,.183,-.15,.057,.023,-.19],
    [-.023,.153,-.17,.066,.029,.12],
    [-.021,.126,-.178,.067,.031,.82],
    [-.018,.098,-.182,.062,.029,.16],
    [-.008,.069,-.184,.052,.027,.04],
    [.009,.043,-.188,.036,.022,-.03],
    [.026,.021,-.19,.019,.016,-.1],
    [.051,.009,-.197,.002,.002,-.17],
  ]);
  lock(f,[
    [.041,.189,-.149,.026,.013,-.17],
    [.049,.149,-.176,.028,.021,.42],
    [.052,.122,-.184,.029,.022,.76],
    [.047,.095,-.185,.023,.023,.07],
    [.04,.067,-.19,.016,.019,.01],
    [.027,.044,-.195,.01,.013,-.17],
    [.006,.029,-.201,.002,.002,-.25],
  ],.064);
}

function waves(f: Figure, s: number, afloat: boolean) {
  // Direct the long windswept ends outwards on the free side of the pair,
  // and behind the shoulder on the side next to Oriha.
  const inward = f.paired && s < 0;
  const width = inward ? .79 : 1;
  const length = afloat ? .67 : .95;
  for (const k of [-1,0,1]) {
    const tail = .383 - k*.045;
    const z = k*.063;
    curl(f,[
      [s*.109,.173,.024+z,.009,.007,-.23],
      [s*.168,.149,.073+z,.068,.046,-.04],
      [s*.201,.089,.081+z,.072,.057,.11],
      [s*.217,.024,.091+z,.076,.058,.47],
      [s*.22,-.047,.095+z,.073,.055,.18],
      [s*.221,-.111,.104+z,.071,.052,-.1],
      [s*(.223+.012*k)*width,-.185*length,.129+z,.069,.05,-.16],
      [s*(.249+.023*k)*width,-.238*length,.16+z,.058,.046,.06],
      [s*(.276+.01*k)*width,-tail*.749*length,.167+z,.053,.042,.31],
      [s*(.289+.008*k)*width,-tail*.844*length,.176+z,.046,.036,.19],
      [s*(.284+.006*k)*width,-tail*.928*length,.171+z,.033,.025,.01],
      [s*(.261+.002*k)*width,-tail*.982*length,.166+z,.017,.013,-.13],
      [s*(.223-.006*k)*width,-tail*length,.158+z,.002,.002,-.36],
    ],s*1.02);
  }

  // The half-up sections fold back over the longer hair.
  curl(f,[
    [s*.016,.234,-.02,.004,.002,-.32],
    [s*.042,.241,-.031,.035,.016,-.09],
    [s*.069,.237,-.039,.049,.02,.02],
    [s*.115,.219,-.052,.05,.024,.32],
    [s*.155,.19,-.061,.052,.026,.21],
    [s*.191,.149,-.062,.051,.031,.03],
    [s*.22,.104,-.045,.052,.035,.23],
    [s*.244,.073,-.014,.045,.033,.48],
    [s*.259,.048,.032,.039,.029,.17],
    [s*.267,.039,.079,.031,.026,.04],
    [s*.266,.038,.127,.021,.017,-.18],
    [s*.255,.046,.173,.002,.002,-.3],
  ],s*.89);
  // Framing strands cross in front of the band and follow the cheek.
  curl(f,[
    [s*.071,.211,-.056,.004,.002,-.22],
    [s*.095,.219,-.08,.034,.021,.14],
    [s*.121,.197,-.103,.049,.026,.27],
    [s*.153,.167,-.129,.05,.033,.11],
    [s*.178,.125,-.136,.049,.037,.72],
    [s*.196,.081,-.138,.045,.038,.22],
    [s*.207,.033,-.137,.042,.036,-.01],
    [s*.211,-.024,-.135,.037,.034,-.12],
    [s*.207,-.077,-.142,.032,.027,-.04],
    [s*.192,-.124,-.143,.026,.019,.08],
    [s*.173,-.159,-.137,.016,.012,-.13],
    [s*.145,-.187,-.142,.002,.002,-.28],
  ],s*.63);
  lock(f,[
    [s*.167,.147,-.144,.013,.012,-.14],
    [s*.196,.092,-.153,.018,.014,.23],
    [s*.215,.041,-.145,.018,.013,.54],
    [s*.23,-.018,-.131,.016,.012,.09],
    [s*.236,-.057,-.118,.011,.009,-.11],
    [s*.245,-.091,-.102,.007,.006,-.23],
    [s*.264,-.109,-.083,.001,.002,-.38],
  ],s*.66);
  if (!inward) curl(f,[
    [s*.241,.037,.057,.019,.012,-.14],
    [s*.25,-.021,.05,.024,.019,.17],
    [s*.263,-.092,.061,.026,.021,.71],
    [s*.291,-.139*length,.083,.024,.02,.11],
    [s*.325,-.178*length,.104,.023,.018,-.06],
    [s*.352,-.23*length,.11,.017,.015,.16],
    [s*.36,-.268*length,.111,.013,.011,.4],
    [s*.357,-.29*length,.107,.009,.007,.06],
    [s*.337,-.309*length,.097,.001,.001,-.19],
  ],s*.89);
}

export function myoukinHair(f: Figure, afloat: boolean) {
  fringe(f);
  band(f);
  for (const s of sides) waves(f,s,afloat);
  spectacles(f);
}
