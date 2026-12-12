import { enamel, gilt, pearl, sides, type Figure } from "../_shared/pawns/sculpt";

export function pennant(f: Figure) {
  f.facet(enamel,[[0,-.084,0],[0,.084,0],[0,.015,.253]],true);
  f.bead(pearl,0,0,.066,.021,.065,.072);
}

export function deckhouse(f: Figure) {
  f.drum(enamel,0,.039,0,.166,.084,.135);
  for (const s of sides)
    f.rod(gilt,[0,.052,0],[s*.118,.148,0],.036);
  f.bead(pearl,0,.119,0,.116);
}
