import { enamel, gilt, pearl, sides, type Figure, type Point } from "../_shared/pawns/sculpt";

// Two sweeping wave crests. The narrow white braid follows the curled ends.
export function rina(f: Figure) {
  f.loft(f.colors.shade,[[-.015,.194,.173],[.026,.215,.19],[.132,.108,.106]],20);
  f.loft(enamel,[[.099,.137,.122],[.137,.127,.109],[.162,.084,.062]],16);
  f.rod(gilt,[-.082,.159,0],[.082,.159,0],.017,6);
  for (const s of sides) {
    const edge: Point[] = [
      [-.295,.168,s*.01],[-.222,.137,s*.086],[-.151,.129,s*.144],[-.088,.143,s*.176],
      [0,.192,s*.197],[.088,.143,s*.176],[.151,.129,s*.144],[.222,.137,s*.086],[.295,.168,s*.01],
    ];
    for (let i = 1; i < edge.length; i++) {
      const a = edge[i-1], b = edge[i];
      const foot = ([x,,z]: Point): Point => [x*.74,.014,z*1.04];
      const braid = ([x,y,z]: Point): Point => [x*.95,y-.026,z*1.016];
      f.facet(enamel,[a,foot(a),foot(b),b],true);
      f.rod(pearl,a,b,.023,6);
      f.rod(gilt,braid(a),braid(b),.009,5);
    }
    f.bead(gilt,s*.292,.168,0,.052,.049,.047);
    f.bead(pearl,s*.305,.176,-.006,.031);
    f.rod(gilt,[0,.069,-.199],[s*.11,.094,-.168],.027,4);
    f.rod(pearl,[0,.05,-.196],[s*.084,.061,-.182],.017,4);
  }
  f.bead(f.colors.shade,0,.086,-.192,.118,.128,.036);
  f.bead(gilt,0,.087,-.207,.092,.105,.04);
  f.bead(pearl,0,.089,-.221,.063,.076,.051);
  f.bead(f.colors.scarf,.007,.083,-.247,.029,.037,.012);
}
