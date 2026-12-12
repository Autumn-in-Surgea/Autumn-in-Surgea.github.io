import { enamel, gilt, type Figure } from "../_shared/pawns/sculpt";

export function pennant(f: Figure) {
  f.block(enamel,0,0,.097,.014,.126,.198);
  f.bead(gilt,0,0,.097,.027,.093,.093);
  f.bead(f.colors.scarf,0,0,.097,.033,.059,.059);
}

export function deckhouse(f: Figure) {
  f.block(f.colors.scarf,0,.039,0,.169,.086,.133);
  f.block(gilt,0,.081,0,.232,.022,.179);
  f.loft(enamel, [[.091,.119,.093],[.145,.053,.049]], "cut");
}
