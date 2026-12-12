import { enamel, gilt, glint, ink, sides, type Figure } from "../_shared/pawns/sculpt";

// A court cap stitched around a lacquer sun, with a braided cord and wing tabs.
export function imperia(f: Figure) {
  f.drum(f.colors.shade,0,.022,0,.397,.068,.362,20);
  f.loft(ink,[[-.008,.162,.086,0,-.123],[.012,.169,.094,0,-.117]],16);
  f.drum(gilt,0,.03,0,.404,.017,.37,20);
  f.loft(enamel,[[.043,.191,.17],[.096,.226,.206,0,-.012],[.116,.23,.207,0,-.012],
    [.137,.202,.18,0,-.013],[.146,.117,.106,0,-.013]],20);
  f.loft(gilt,[[.107,.23,.208,0,-.012],[.117,.231,.209,0,-.012]],20);
  f.drum(f.colors.shade,0,.143,-.012,.227,.011,.209,20);
  for (let i=0;i<8;i++) {
    const angle = i*Math.PI/4;
    f.rod(gilt,[0,.149,-.012],[Math.sin(angle)*.076,.149,Math.cos(angle)*.072-.012],.013,4);
  }
  f.bead(gilt,0,.159,-.013,.082,.039);
  f.bead(f.colors.scarf,0,.177,-.013,.045,.024);
  for (const s of sides) {
    f.rod(gilt,[0,.069,-.208],[s*.094,.083,-.188],.028,4);
    f.rod(glint,[0,.052,-.212],[s*.065,.057,-.188],.013,4);
    f.rod(gilt,[s*.178,.052,-.091],[s*.239,.092,-.073],.029,4);
    f.rod(glint,[s*.18,.041,-.077],[s*.231,.066,-.055],.017,4);
    f.bead(gilt,s*.199,.028,-.046,.027,.042,.042);
    f.bead(f.colors.scarf,s*.214,.031,-.046,.017,.022,.021);
  }
  f.bead(gilt,0,.065,-.213,.087,.094,.037);
  f.bead(f.colors.scarf,0,.068,-.233,.047,.057,.028);
  f.bead(glint,.011,.08,-.242,.014);
}
