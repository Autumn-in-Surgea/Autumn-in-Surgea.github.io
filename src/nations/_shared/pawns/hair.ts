import { enamel, gilt, pearl, sides, type Figure, type Point } from "./sculpt";

// A lock runs from the scalp to its tip. Twist its cross-section round the
// cheek, keeping both the highlight and the dark edges tangent to the strand.
type Strand = [x: number, y: number, z: number, width: number, depth: number, shine: number];
const section = Array.from({length: 12}, (_,j) => {
  const a = j*Math.PI/6;
  return { across: Math.sin(a), out: Math.cos(a) };
});

export function lock(f: Figure, path: Strand[], turn = 0) {
  const u = Math.cos(turn), v = Math.sin(turn);
  const rows = path.map(([x,y,z,w,d]) => section.map(({across, out}): Point => [
    x + u*w*across + v*d*out, y, z + v*w*across - u*d*out,
  ]));
  f.hairPanel(rows, (i,j) => {
    const face = Math.max(0,section[j].out);
    const shine = path[i][5];
    return Math.min(0,shine) + Math.max(0,shine)*face**5 - .62*(1-face)**2;
  },true);
  f.facet(f.colors.root,[...rows[0]].reverse());
  f.facet(f.colors.root,rows[rows.length-1]);
}

// The centreline sweeps across the forehead. A rounded ridge just below
// the hat leads into a flatter, curved point clear of the upper lashes.
export function fringe(f: Figure, start: number, mid: number, tip: number, width: number, end: number, lift = 0) {
  const profile: Strand[] = [];
  if (f.heroId) {
    const curve = .04*(Math.abs(start)/.19)**2;
    profile.push(
      [start*.18,.235,-.026,width*.3,.012,-.21],
      [start*.39,.228,-.064+curve*.66,width*.54,.017,.04],
      [start*.63,.21,-.106+curve,width*.73,.026,.22],
      [start*.86,.185,-.139+curve-lift*.5,width*.9,.03,.08],
      [start,.156,-.159+curve-lift,width,.029,.02],
    );
  }
  for (const [t,w,d,offset,shine] of [
    [0,.8,.019,.014,-.28],[.22,1,.029,.002,-.18],
    [.38,1,.032,-.001,.04],[.46,.97,.032,-.002,.48],
    [.54,.93,.03,-.003,.09],[.69,.8,.026,-.004,.02],
    [.83,.56,.02,-.007,-.03],[.94,.26,.012,-.009,-.14],[1,.025,.002,-.012,-.27],
  ]) {
    if (f.heroId && !t) continue;
    const x = start*(1-t)**2 + 2*mid*t*(1-t) + tip*t*t;
    const y = .156 + (end-.156)*t;
    const z = -.172 + .044*(Math.abs(x)/.19)**3 + offset - lift;
    profile.push([x,y,z,width*w,d,shine]);
  }
  lock(f,profile,(start+tip)*1.42);
}

// A swept bob underneath the hat. Broad continuous side bands round the
// silhouette. A few raised, curling locks meet the same shell at the temples.
export function bob(f: Figure, fall: number) {
  const { root, hair } = f.colors;
  f.loft(root, [
    [fall+.032,.112,.065,0,.068],[-.112,.192,.11,0,.07],[-.046,.218,.138,0,.06],
    [.042,.223,.152,0,.042],[.093,.207,.149,0,.029],[.155,.158,.13,0,.026],
  ],22);
  if (!f.heroId) f.loft(hair, [
    [.09,.18,.168,0,-.009],[.121,.203,.183],[.159,.188,.162],[.197,.145,.143],
  ],20);
  for (const s of sides) {
    for (let i = 0; i < 5; i++) {
      const angle = s*(.19+i*.37);
      const tip = fall - .014*(i%3);
      const drift = (i%2 ? .058 : -.05) + (f.nation === "ida" ? -.129 : .02);
      const profile = [
        [.145,.183,.164,.22,0],[.096,.218,.19,.22,.015],
        [.042,.235,.206,.219,.031],[.001,.241,.211,.218,.029],
        [-.044,.24,.206,.212,.011], [(tip-.047)*.5,.229,.192,.201,drift*.3],
        [tip+.026,.204+(i%2)*.028,.173,.11,drift*.9],[tip,.19+(i%2)*.028,.162,.016,drift],
      ];
      const rows = profile.map(([y,rx,rz,w,d]) => [-1,-.81,-.38,.09,.56,.85,1].map((u): Point => {
        const theta = angle+(w*u+d)*s;
        const lift = Math.sqrt(Math.max(0,1-u*u))*.017;
        return [Math.sin(theta)*(rx+lift),y,.011+Math.cos(theta)*(rz+lift)];
      }));
      // Adjacent bands part towards the ends. Only the outer ridges catch light.
      const gloss = [-.36,-.16,.03,.16,.015,-.05,-.14,-.35];
      if (s>0) rows.reverse();
      f.hairPanel(rows,(r,j) => gloss[s>0 ? rows.length-1-r : r] - .54*((j-3)/3)**4);
    }
    if (f.heroId) continue;
    const x = .238*s;
    if (f.nation === "imperia") {
      // The ribbon clasps a tucked roll at the nape.
      f.at([x,-.026,.102],() => {
        for (const i of [-1,0,1]) {
          f.at([0,0,i*.04],() => {
            lock(f,[[0,.065,0,.012,.01,-.46],[.005*s,.036,0,.037,.026,.03],
              [.007*s,.014,0,.041,.031,.26],[.008*s,-.016,0,.042,.035,.04],
              [0,-.047,0,.037,.03,-.19],[0,-.069,0,.019,.013,-.42]],s*1.57);
          },[.35,0,0]);
        }
      });
      f.bead(gilt,x*1.13,-.031,.104,.036,.066,.076);
      f.bead(f.colors.scarf,x*1.16,-.031,.104,.029,.044,.053);
      for (const v of sides) {
        f.loft(f.colors.scarf, [[-.212,.009,.013,x,.12+v*.049],
          [-.149,.014,.031,x*1.06,.12+v*.032],[-.049,.012,.018,x*1.125,.11]],6);
      }
    } else if (f.nation === "determia") {
      for (const v of sides) {
        f.rod(f.colors.shade,[x*1.026,-.051+v*.016,.014],[x*1.045,-.027+v*.017,.072],.015,4);
        f.rod(f.colors.scarf,[x*1.048,-.051+v*.016,.016],[x*1.064,-.026+v*.017,.074],.007,4);
      }
    } else if (f.nation === "rina") {
      f.rod(gilt,[x*1.053,-.016,-.047],[x*.95,-.058,.095],.011);
      for (let i=0;i<3;i++) f.bead(pearl,x*(1.06-i*.031),-.022-i*.014,-.021+i*.043,.026);
    } else if (f.nation === "ida") {
      f.bead(gilt,x*1.067,-.047,.002,.03,.047,.043);
      f.rod(gilt,[x*1.067,-.047,.002],[x*1.031,-.07,.086],.013,6);
    }
  }
}

// Two nested cheek locks. Short cuts kick out below the ear, longer cuts
// curve back in along the jaw. The inner wisp leaves the cheek visible.
export function temple(f: Figure, s: number, short: boolean) {
  const long = f.nation === "rina";
  const end = long ? -.184 : short ? -.109 : -.14;
  const endX = long ? .151 : short ? .202 : .163;
  if (short) {
    const kick = f.nation === "ida" ? .294 : .273;
    lock(f,[
      [s*.197,.075,-.041,.037,.032,-.29],
      [s*.216,.022,-.049,.042,.037,.19],
      [s*.215,-.041,-.053,.039,.036,.03],
      [s*.225,-.081,-.048,.033,.026,-.01],
      [s*.244,-.102,-.047,.027,.022,.08],
      [s*(kick-.012),-.104,-.046,.014,.008,-.07],
      [s*kick,-.09,-.045,.002,.002,-.24],
    ],s*1.15);
  }
  lock(f,[
    [s*.14,.149,-.103,.05,.04,-.36],
    [s*.169,.101,-.107,.056,.055,-.12],
    [s*.181,.062,-.108,.057,.058,.03],
    [s*.19,.029,-.111,.055,.055,.08],
    [s*.194,.009,-.113,.052,.053,.56],
    [s*.197,-.006,-.113,.05,.052,.1],
    [s*.2,-.043,-.11,.046,.049,.01],
    [s*.199,end*.61,-.11,.042,.04,-.03],
    [s*(short ? .203 : .186),end*.81,-.109,.029,.031,-.14],
    [s*(short ? .21 : endX+.012),end*.94,-.104,.016,.017,-.22],
    [s*endX,end,-.102,.003,.004,-.31],
  ],s*.85);
  lock(f,[
    [s*.141,.093,-.144,.021,.015,-.31],
    [s*.16,.051,-.151,.022,.023,.04],
    [s*.17,.019,-.16,.021,.024,.36],
    [s*.173,-.008,-.163,.019,.024,.06],
    [s*.17,end*.42,-.165,.014,.017,-.13],
    [s*.162,end*.62,-.164,.009,.011,-.37],
    [s*(long ? .142 : .152),end*.76,-.151,.002,.002,-.24],
  ],s*.45);
}

// Plait lobes alternate over a darker central cord. Their tips disappear
// under the next crossing and the last one tucks into the gold cuff.
function plait(f: Figure, s: number) {
  f.at([s*.239,-.062,-.017],() => {
    f.drum(f.colors.root,0,-.077,0,.054,.154,.052);
    for (let i=0;i<4;i++) {
      const a = i%2 ? -s : s;
      const y = -.034*i;
      lock(f,[
        [-a*.013,y+.013,.003,.017,.024,-.29],
        [a*.009,y,-.003,.032,.036,.04],
        [a*.015,y-.012,-.005,.034,.039,.24],
        [a*.009,y-.025,-.007,.032,.037,.02],
        [-a*.007,y-.04,-.008,.023,.032,-.09],
        [-a*.022,y-.052,-.004,.008,.017,-.31],
      ]);
    }
    f.loft(enamel,[[-.166,.03,.03],[-.162,.04,.039],[-.143,.04,.039],[-.139,.03,.03]],10);
    f.drum(gilt,0,-.153,0,.082,.007,.081);
    lock(f,[[0,-.16,0,.021,.023,-.26],[s*.006,-.18,-.003,.03,.024,.09],
      [s*.023,-.198,-.008,.022,.016,.04],[s*.05,-.209,-.013,.002,.003,-.19]]);
  },[0,-s*.55,s*.064]);
}

export function hair(f: Figure) {
  const short = f.nation === "ida" || f.nation === "determia";
  const fall = short ? -.136 : -.197;
  bob(f,fall);
  for (const s of sides) {
    f.loft("#ffbc9c", [[-.098,.013,.014,s*.211,-.058],[-.058,.029,.034,s*.212,-.053],
      [-.017,.021,.021,s*.209,-.042]],10);
    temple(f,s,short);
    if (f.nation === "nosta") {
      plait(f,s);
    } else if (f.nation === "rina") {
      f.bead(gilt,s*.234,-.069,-.094,.039);
      f.bead(pearl,s*.237,-.101,-.093,.033,.052,.032);
    } else if (f.nation === "imperia") {
      f.bead(gilt,s*.224,-.081,-.063,.029);
      f.loft(f.colors.scarf,[[-.158,.021,.018,s*.224,-.044],[-.089,.009,.01,s*.224,-.063]],8);
    }
  }
  if (f.nation === "ida") {
    fringe(f,-.146,-.153,-.152,.053,.006);
    fringe(f,.136,.154,.149,.051,.014);
    fringe(f,-.067,-.128,-.159,.056,.055);
    fringe(f,.083,.074,-.101,.074,.038,.008);
    fringe(f,.012,-.041,-.138,.062,.054);
    fringe(f,.127,.12,.046,.054,.045);
    fringe(f,.019,-.011,-.079,.022,.024,.016);
  } else if (f.nation === "determia") {
    for (const s of sides) {
      fringe(f,s*.147,s*.141,s*.171,.061,-.017);
      fringe(f,s*.071,s*.072,s*.116,.055,.058);
      fringe(f,s*.019,s*.032,s*.043,.046,.05);
    }
  } else if (f.nation === "nosta") {
    for (const s of sides) {
      fringe(f,s*.136,s*.122,s*.162,.056,.002);
      fringe(f,s*.087,s*.095,s*.134,.051,.044);
      fringe(f,s*.041,s*.039,s*.089,.054,.056);
    }
    fringe(f,.007,.004,-.024,.058,.019);
  } else if (f.nation === "rina") {
    fringe(f,-.133,-.148,-.164,.058,-.008);
    fringe(f,.129,.143,.168,.058,.006);
    for (const s of sides) {
      fringe(f,s*.097,s*.112,s*.128,.049,.042);
      fringe(f,s*.047,s*.05,s*.076,.049,.054,.003);
    }
    fringe(f,-.021,-.029,.027,.053,.033,.008);
  } else {
    fringe(f,-.145,-.156,-.165,.052,-.017);
    fringe(f,.142,.16,.153,.054,.009);
    fringe(f,-.079,-.079,-.113,.058,.054);
    fringe(f,.093,.092,.123,.05,.057);
    fringe(f,.059,.044,.08,.05,.049);
    fringe(f,-.044,.017,-.028,.071,-.006,.006);
    fringe(f,.052,.019,.049,.026,.023,.017);
  }
}
