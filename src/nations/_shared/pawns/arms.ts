import { Vector3 } from "three";
import { type Figure, type Paint, type Point } from "./sculpt";

interface Arm {
  shoulder: Point;
  hand: Point;
  cloth: Paint;
  cuff: Paint;
  trim: Paint;
  glove: Paint;
  pose?: "fold";
}

// Solve once when baking the sculpt. The hand is pinned to its prop, while
// the elbow swings down and out. A long reach straightens the sleeve.
function relaxedElbow(shoulder: Point, hand: Point): Point {
  const start = new Vector3(...shoulder);
  const axis = new Vector3(...hand).sub(start);
  const reach = axis.length();
  axis.normalize();
  const bend = new Vector3(Math.sign(shoulder[0])*.52,-1,.25);
  bend.addScaledVector(axis,-axis.dot(bend)).normalize();
  const upper = reach*.46;
  const depth = Math.sqrt(Math.max(.017**2,.102**2-upper**2));
  return start.addScaledVector(axis,upper).addScaledVector(bend,depth).toArray();
}

export function arm(f: Figure, { shoulder, hand, cloth, cuff, trim, glove, pose }: Arm) {
  const elbow = relaxedElbow(shoulder,hand);
  f.along(shoulder,elbow,h => {
    f.loft(cloth,[[-.037,.028,.029],[-.018,.053,.054],[.008,.059,.056],
      [h*.68,.052,.05],[h,.048,.047],[h+.021,.038,.037]],10);
  });
  f.along(elbow,hand,h => {
    const wrist = h-.026, seam = wrist-Math.min(.041,h*.32);
    f.loft(cloth,[[-.031,.032,.031],[-.013,.048,.049],[.008,.05,.048],
      [seam,.042,.04]],10);
    f.loft(cuff,[[seam-.006,.044,.043],[seam,.048,.047],[wrist,.045,.044]],10);
    f.drum(trim,0,seam+.006,0,.097,.011,.095,10);
    if (pose !== "fold") {
      f.loft(glove,[[h-.034,.031,.029],[h-.012,.044,.04],[h+.019,.042,.038],
        [h+.038,.027,.024]],10);
    }
  });
  const side = Math.sign(shoulder[0]);
  if (pose === "fold") {
    f.at(hand,() => {
      f.bead(glove,0,0,0,.113,.058,.063);
      f.bead(glove,side*.01,.021,-.017,.047,.028,.03);
    },[0,0,side*.28]);
  } else {
    f.bead(glove,hand[0]-.025*side,hand[1]+.022,hand[2]-.018,.038,.043,.041);
  }
}
