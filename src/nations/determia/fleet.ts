import { enamel, pearl, silver, sides, type Figure } from "../_shared/pawns/sculpt";

export function pennant(f: Figure) {
  f.block(enamel,0,0,.081,.014,.133,.168);
  f.block(pearl,0,0,.082,.019,.023,.166);
  f.block(pearl,0,0,.067,.021,.133,.026);
}

export function deckhouse(f: Figure) {
  f.block(silver,0,.041,0,.194,.087,.146);
  for (const s of sides) {
    f.block(enamel,s*.088,.076,0,.039,.153,.083);
    f.block(f.colors.scarf,s*.088,.151,0,.039,.025,.087);
  }
  f.block(f.colors.shade,0,.104,0,.12,.049,.125);
}
