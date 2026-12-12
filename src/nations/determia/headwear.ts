import { enamel, silver, pearl, ink, sides, type Figure } from "../_shared/pawns/sculpt";

// Mechanically pressed plates with two raised, reflective surveying lenses.
export function determia(f: Figure) {
  f.block(f.colors.shade,0,.008,.012,.397,.059,.341);
  f.loft(silver,[[.004,.222,.198],[.033,.218,.196],[.115,.18,.16],[.167,.112,.108]],"cut");
  f.loft(enamel,[[.032,.22,.197],[.065,.207,.185]],"cut");
  f.loft(enamel,[[.105,.067,.17],[.171,.065,.107],[.186,.04,.09]],"cut");
  f.block(pearl,0,.187,0,.022,.006,.16);
  for (const s of sides) {
    f.block(f.colors.shade,s*.192,-.005,.012,.063,.118,.101);
    f.block(enamel,s*.215,.005,.012,.041,.078,.067);
    f.rod(silver,[s*.225,.005,.012],[s*.241,.005,.012],.048);
    f.rod(f.colors.scarf,[s*.239,.005,.012],[s*.244,.005,.012],.026);
    for (const z of [-.056,-.017,.022])
      f.rod(f.colors.shade,[s*.183,.115,z],[s*.151,.139,z],.014,4);
    f.at([s*.087,.079,-.185],() => {
      f.drum(ink,0,0,0,.132,.048,.132,16);
      f.drum(silver,0,.026,0,.113,.011,.113,16);
      f.drum("#005193",0,.031,0,.097,.014,.097,16);
      f.drum("#11bbe9",0,.04,.006,.086,.007,.075,16);
      f.drum(f.colors.scarf,0,.045,.019,.069,.007,.046,12);
      f.drum(pearl,.014,.049,-.012,.029,.006);
      f.drum(pearl,-.015,.05,.021,.012,.006);
    },[-1.16,0,0]);
  }
}
