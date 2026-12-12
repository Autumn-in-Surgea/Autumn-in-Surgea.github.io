import { enamel, gilt, sides, type Figure } from "../_shared/pawns/sculpt";

export function pennant(f: Figure) {
  for (const s of sides) {
    f.facet(enamel,[[0,0,0],[0,s*.081,0],[0,s*.081,.229],[0,0,.106]],true);
  }
  f.bead(gilt,0,0,.068,.029,.091,.081);
}

export function deckhouse(f: Figure) {
  f.drum(f.colors.trim,0,.038,0,.178,.083,.14);
  f.bead(enamel,0,.089,0,.217,.125,.181);
  f.bead(gilt,0,.157,0,.047);
}
