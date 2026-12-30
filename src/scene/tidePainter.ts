import type { TidePhase } from "../game/rules/tides";

export type TideSky = { phase: TidePhase; strong: boolean };
export const tidePassSeconds = 1.26;

const { sin, cos, PI } = Math;
const tau = 2 * PI;
const wrap = (n: number) => n - Math.floor(n);
const wash = {
  wilds:    { sky: "#659fac", shade: "#315779", light: "#fff4c2", foam: "#acedea" },
  home:     { sky: "#ffaa49", shade: "#984316", light: "#fff2aa", foam: "#ffbe68" },
  forest:   { sky: "#11895a", shade: "#064136", light: "#ffff84", foam: "#abf894" },
  mountain: { sky: "#628af1", shade: "#343f9f", light: "#d9f7ff", foam: "#a6d5ff" },
  cradle:   { sky: "#8ee4d0", shade: "#158591", light: "#ffec90", foam: "#77f6dc" },
};

// Normalised centres and speeds stay in register across camera movement,
// canvas resizes, previews and replay. Never touch the game's random stream.
function scatter() {
  let seed = 39364;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  return Array.from({ length: 128 }, () => ({
    x: random(), y: random(), size: random(), speed: random(), tilt: random() * tau,
  }));
}
const motes = scatter();

const maple = "M0 9L-3 6L-10 7L-9 4L-16 -1L-13 -2L-14 -9L-8 -7L-7 -10L-3 -4L-5 -14L-2 -12L0 -19L3 -12L6 -14L4 -4L8 -10L9 -6L15 -8L13 -2L16 -1L8 5L10 7L3 6Z";
const ginkgo = "M0 11Q-5 1 -15 -2Q-16 -8 -11 -10L-10 -9Q-6 -15 -2 -14L0 -7L1 -15Q6 -16 9 -10Q14 -10 15 -4Q5 0 0 11Z";

function crystal() {
  const arm = new Path2D("M0 0V-12M-4 -10L0 -6L4 -10M-2 -5L0 -3L2 -5");
  const path = new Path2D();
  for (let i = 0; i < 6; i++) path.addPath(arm, new DOMMatrix().rotate(i * 60));
  return path;
}

// Two boughs are enough to break up the patches of sun without painting
// the same round rosette everywhere. Reuse the silhouettes while they sway.
function bough(variant: number) {
  const twig = new Path2D("M-126 -12Q-34 14 70 -9Q-30 20 -126 -6Z");
  const leaf = new Path2D("M0 0Q14 -23 60 0Q31 25 0 0Z");
  for (let j = 0; j < 12; j++) {
    const m = motes[variant*12+j];
    const x = -106 + 15*j, y = 4 - ((x+30)/27)**2;
    const angle = (j%2 ? 1 : -1)*(30 + m.x*52) - x*.17;
    twig.addPath(leaf, new DOMMatrix().translate(x,y).rotate(angle).scale(.64+m.size*.65));
  }
  return twig;
}

/** Draw a transparent film. It never reads back or copies the WebGL board. */
export function createTidePainter(canvas: HTMLCanvasElement) {
  const c = canvas.getContext("2d")!;
  const leaves = [new Path2D(maple), new Path2D(ginkgo)];
  const veins = [new Path2D("M-11 -5L0 5L11 -5M-6 -6L0 1L6 -6M0 15V-14"),
    new Path2D("M0 16Q2 6 -9 -8M0 8Q1 5 4 -10M0 7Q1 4 11 -6")];
  const flake = crystal();
  const tuft = new Path2D("M-10 0Q-5 2 6 0M0 1Q4 -2 6 -8M0 1Q5 -2 11 -5M0 1Q5 1 12 0M0 1Q5 1 11 4M0 1Q6 3 7 7");
  const boughs = [bough(0), bough(1)];
  const seed = new Path2D("M0 0C-5 5 5 9 0 15");
  let w = 0, h = 0, u = 1, density = 1;
  // These lights move with the drawing transform. Their local shape and
  // colours only depend on the viewport, not on time or opacity.
  const gradients = new Map<string, CanvasGradient>();
  const samples: number[] = [];

  function dot(x: number, y: number, r: number, ink: string, opacity: number) {
    c.globalAlpha = opacity;
    c.fillStyle = ink;
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fill();
  }

  function glow(x: number, y: number, radius: number, ink: string, opacity: number, key?: string) {
    let gradient = key ? gradients.get(key) : undefined;
    if (!gradient) {
      gradient = c.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, ink);
      gradient.addColorStop(1, ink + "00");
      if (key) gradients.set(key, gradient);
    }
    c.globalAlpha = opacity;
    c.fillStyle = gradient;
    c.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }

  function light(t: number, phase: TidePhase, strength: number) {
    const { sky, shade, light } = wash[phase];
    const sun = phase === "mountain" ? .85 : .16;
    const shadeMix = strength * (phase === "cradle" ? .42 : 1);
    let lens = gradients.get(phase);
    if (!lens) {
      lens = c.createRadialGradient(.5*w, .5*h, 0, .5*w, .5*h, .55*Math.hypot(w, h));
      lens.addColorStop(0, sky+"17");
      lens.addColorStop(.57, sky+"27");
      lens.addColorStop(1, shade+"5f");
      gradients.set(phase, lens);
    }
    c.globalAlpha = shadeMix;
    c.fillStyle = lens;
    c.fillRect(0, 0, w, h);
    glow(sun*w, h*.03, w*.63, light, (.19 + .037*sin(.83*t))*strength, phase+"-light");
    glow((1-sun)*w, .84*h, w*.49, shade, (.13 + .032*cos(.72*t))*shadeMix, phase+"-shade");
    if (phase === "cradle") return;
    c.save();
    c.transform(1, 0, phase === "mountain" ? -.42 : .53, 1, 0, 0);
    for (let i = 0; i < 7; i++) {
      const { x, size, tilt } = motes[i];
      const start = (x*1.4 - .3 + .082*sin(.26*t + tilt))*w, span = w*(.028 + size*.14);
      const beam = c.createLinearGradient(start, 0, start + span, 0);
      beam.addColorStop(0, light + "00");
      beam.addColorStop(.35, light);
      beam.addColorStop(1, light + "00");
      c.globalAlpha = strength*(.062 + .024*cos(.68*t + tilt));
      c.fillStyle = beam;
      c.fillRect(start, 0, span, h);
    }
    c.restore();
  }

  function clouds(t: number, alpine: boolean) {
    // Long, high cirrus in the open air, low overlapping banks of valley mist.
    for (let i = 0; i < 11; i++) {
      const { x, y, size, speed } = motes[i + 60];
      c.save();
      const dx = wrap(x + t*(alpine ? -.013 : .042)*(.7+speed));
      c.translate(w*(dx*1.8-.4), h*(alpine ? .52+.43*y : .36*y));
      c.scale(1, alpine ? .26 : .083);
      const span = w*(.24 + .13*size);
      glow(0, 0, span, "#f3ffff", alpine ? .22 : .14, "cloud"+i);
      glow(span*.43, -span*.23, span*.49, "#fdffff", .12, "mist"+i);
      c.restore();
    }
  }

  function wilds(t: number, count: number) {
    clouds(t, false);
    for (let i = 0; i < count*2; i++) {
      const { x, y, speed, size, tilt } = motes[i];
      const gust = t*(.071 + speed*.094);
      const roll = sin(9*gust+tilt);
      const X = wrap(x+gust+.025*roll)*(w+70*u)-35*u;
      const Y = h*(y+.025*roll+.018*sin(t+tilt));
      if (i % 5) {
        dot(X, Y, u*(.7+1.7*size), i%2 ? "#fcf7d0" : "#d4f6ff", .35+.44*size);
        continue;
      }
      c.save();
      c.translate(X,Y);
      c.rotate(.36*roll-.08);
      c.scale(u*(.5+size*.85),u*(.5+size*.85));
      c.lineWidth = 1.2;
      c.strokeStyle = "#fffdeb";
      c.globalAlpha = .8;
      c.stroke(tuft);
      c.fillStyle = "#aa783d";
      c.beginPath();
      c.ellipse(-9, 0, 3.8, 1.3, 0, 0, tau);
      c.fill();
      c.restore();
    }
    for (let i = 0; i < 5; i++) {
      const { x, y } = motes[85+i], age = wrap(x+t*.15);
      c.save();
      c.translate((age*1.5-.28)*w,(i+.2+.6*y)*h/5);
      c.scale(u, u);
      c.lineWidth = 1.5;
      c.globalAlpha = .48*sin(age*PI);
      c.strokeStyle = "#f0ffff";
      c.beginPath();
      c.moveTo(-144, 3);
      c.bezierCurveTo(-72, -12, -24, 17, -5, 2);
      c.bezierCurveTo(14, -16, -22, -22, -18, -7);
      c.bezierCurveTo(-12, 7, 16, -6, 46, -10);
      c.moveTo(-80, 8);
      c.quadraticCurveTo(-36, 12, -26, 9);
      c.stroke();
      c.restore();
    }
  }

  function home(t: number, count: number) {
    for (let i = 0; i < count*.8; i++) {
      const { x, y, size, speed, tilt } = motes[i];
      const age = t*(.52+speed*.74), sway = age*1.71+tilt;
      const z = (.34+.75*size*size)*u, shape = i%2;
      const X = wrap(x+.043*age+.033*sin(sway))*(w+80*u)-40*u;
      const Y = wrap(y+.086*age+.012*cos(2*sway))*(h+80*u)-40*u;
      c.save();
      c.translate(X, Y);
      c.rotate(.87*sin(sway)+tilt);
      c.scale(z*(.15+.85*Math.abs(cos(sway))), z);
      c.globalAlpha = .6+size*.28;
      c.fillStyle = ["#dc4923","#ffbe25","#ac3013","#f59411"][i%4];
      c.fill(leaves[shape]);
      c.save();
      c.clip(leaves[shape]);
      c.fillStyle = "#ffe18a90";
      c.fillRect(-20,-20,20,40);
      c.restore();
      c.strokeStyle = "#89320e94";
      c.lineWidth = 1;
      c.stroke(veins[shape]);
      c.restore();
    }
  }

  function canopy(t: number) {
    for (let i = 0; i < 15; i++) {
      const { x, y, size, tilt } = motes[76+i];
      c.save();
      c.translate(w*(i+x)/15, h*(i%2 ? .31*y : 1-.28*y));
      c.rotate(tilt+.14*sin(t*.86+tilt));
      c.scale(u*(1+size),u*(1+size));
      glow(0,0,134,"#07392f",.095,"canopy");
      c.fillStyle = "#164735";
      c.globalAlpha = .093;
      c.fill(boughs[i%2]);
      c.translate(-55,4);
      c.rotate(.78+.1*cos(t+tilt));
      c.scale(.67,.67);
      c.globalAlpha = .065;
      c.fill(boughs[1-i%2]);
      c.restore();
    }
  }

  function lights(t: number, count: number, spores: boolean) {
    if (spores) {
      const breath = .5+.5*sin(t*1.34);
      glow(w*.5,h*.54,w*(.31+.15*breath),"#fff599",.06+.111*breath);
    } else canopy(t);
    for (let i = 0; i < count; i++) {
      const { x, y, speed, size, tilt } = motes[i];
      const age = wrap(y+t*(.04+.045*speed));
      const X = (x+.026*sin(t+tilt))*w;
      const Y = h*(spores ? 1-age : y+.045*cos(t*1.52+tilt));
      const pulse = spores ? sin(age*PI) : .12+.88*sin(t*1.5+tilt)**4;
      const r = u*(1.22+size*size*2.3);
      const color = spores && i%2 ? "#61ffe7" : spores ? "#ffd427" : "#deff29";
      c.save();
      c.translate(X,Y);
      glow(0,0,6*r,color,.68*pulse,color+i);
      c.restore();
      dot(X,Y,r,"#fffedb",.93*pulse);
      if (spores) {
        c.save();
        c.translate(X,Y);
        c.rotate(.54*sin(t+tilt));
        c.scale(r*.48,r*.48);
        c.strokeStyle = "#fffce2";
        c.globalAlpha = pulse*.84;
        c.lineWidth = 1.1;
        c.stroke(seed);
        c.restore();
      }
    }
  }

  function mountain(t: number, count: number) {
    clouds(t, true);
    for (let i = 0; i < count*1.57; i++) {
      const { x, y, size, speed, tilt } = motes[i];
      const X = wrap(x-.021*t+.021*sin(t*1.35+tilt))*(w+32*u)-16*u;
      const Y = wrap(y+t*(.045+speed*.061))*(h+32*u)-16*u;
      if (size < .68) {
        dot(X, Y, u*(1+size*2.5), "#fbffff", .47+.5*size);
        continue;
      }
      c.save();
      c.translate(X,Y);
      c.rotate(.47*t+tilt);
      c.scale(u*size**3, u*size**3);
      c.strokeStyle = "#f6ffff";
      c.globalAlpha = .85;
      c.lineWidth = 1.6;
      c.stroke(flake);
      c.restore();
    }
  }

  function paint(t: number, sky: TideSky, still: boolean) {
    const strength = sky.strong ? 1.24 : 1;
    const count = Math.round(42*density*strength);
    const now = still ? 0 : t * (sky.strong ? 1.24 : 1);
    light(now, sky.phase, strength);
    if (still) return;
    switch (sky.phase) {
      case "wilds": return wilds(now, count);
      case "home": return home(now, count);
      case "forest": return lights(now, count, false);
      case "mountain": return mountain(now, count);
      case "cradle": return lights(now, count, true);
    }
  }

  return (t: number, sky: TideSky, previous: TideSky | null = null, progress = 1, still = false) => {
    if (w !== canvas.width || h !== canvas.height) gradients.clear();
    w = canvas.width; h = canvas.height;
    if (!w || !h) return;
    u = Math.max(.48,Math.min(w/920,h/620));
    density = Math.min(1,Math.max(.55,Math.sqrt(w*h/650000)));
    c.lineJoin = "round";
    c.clearRect(0,0,w,h);
    if (!previous || progress >= 1 || still) return paint(t,sky,still);
    if (progress <= 0) return paint(t,previous,false);
    const p = .52*progress+.24*(1-cos(PI*progress));
    const front = (y: number) => w*(1.64*p-.32+.106*sin(y/h*3.4+.13)+.027*sin(10*y/h+3*progress)+.04-.06*y/h);
    // The mask and every crest follow the same front. Sample it only once,
    // and skip the invisible sky at either end of the crossing.
    const line = new Path2D();
    const start = front(-4);
    samples.length = 0;
    let left = start, right = start;
    line.moveTo(start,-4);
    for (let y = 0; y <= h+6; y += 5) {
      const x = front(y);
      samples.push(x);
      line.lineTo(x,y);
      left = Math.min(left,x);
      right = Math.max(right,x);
    }
    // Replace both tint and particles behind the front. Stacking two tints
    // would leave a dark band as the new sky enters the frame.
    // The level II wash inherits the outgoing sky's alpha, even after it
    // fills the screen, so keep the original composite for those frames.
    if (left >= w + 2 && !sky.strong) paint(t,sky,false);
    else {
      paint(t,previous,false);
      if (right > -2) {
        const mask = new Path2D(line);
        mask.lineTo(-2,h+6); mask.lineTo(-2,-4); mask.closePath();
        c.save();
        c.clip(mask);
        c.clearRect(0,0,w,h);
        paint(t,sky,false);
        c.restore();
      }
    }
    const { foam } = wash[sky.phase];
    c.strokeStyle = foam;
    for (const [width, alpha] of [[130,.09],[74,.14],[36,.24],[15,.42],[6,.8]]) {
      c.lineWidth = width*u; c.globalAlpha = alpha; c.stroke(line);
    }
    c.strokeStyle = "#fffbe1";
    for (let i = -5; i <= 3; i++) {
      c.lineWidth = u*(i ? 1.28 : 2.7);
      c.globalAlpha = i ? .72-.1*Math.abs(i) : .98;
      if (!i) { c.stroke(line); continue; }
      const shift = (i*Math.abs(i)*4+i*6)*u, curl = i*3*u;
      c.beginPath();
      c.moveTo(start+shift,-4);
      for (let j = 0; j < samples.length; j++) {
        const y = j*5;
        c.lineTo(samples[j]+shift+curl*sin(14*y/h+9*progress+shift),y);
      }
      c.stroke();
    }
    for (let i = 0; i < 120*density; i++) {
      const {x,y,size,speed} = motes[i], Y = h*wrap(y+progress*.13);
      const X = front(Y)+(31-x*x*165)*u;
      dot(X,Y,(.7+size*2.6)*u,speed>.5 ? foam : "#fffceb",.95-size*.42);
    }
  };
}
