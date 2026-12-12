import { enamel, ink, type Figure } from "../_shared/pawns/sculpt";

export function pennant(f: Figure) {
  f.block(enamel,0,0,.112,.015,.111,.224);
  f.block(ink,0,0,.055,.021,.111,.024);
  f.block(ink,0,0,.112,.02,.021,.222);
}

export function deckhouse(f: Figure) {
  f.loft(f.colors.shade,[[0,.097,.081],[.094,.086,.069]],"cut");
  f.loft(enamel,[[.092,.108,.076],[.172,.031,.029]],"cut");
  f.drum(ink,0,.161,0,.071,.049);
}
