import type { UnitType } from "../game/types";
import type { NationId } from "../nations/types";
import enamel from "../assets/roster/enamel.webp";
import imperia from "../assets/roster/imperia.webp";
import determia from "../assets/roster/determia.webp";
import nosta from "../assets/roster/nosta.webp";
import ida from "../assets/roster/ida.webp";
import rina from "../assets/roster/rina.webp";
import { rosterColumns, rosterRows, rosterSlots } from "./roster";

const sheets = { imperia, determia, nosta, ida, rina } satisfies Record<NationId, string>;

export function UnitPortrait({ type, nation, size = "1em", color }: {
  type: UnitType;
  nation?: NationId;
  size?: number | string;
  color?: string;
}) {
  const slot = rosterSlots[type];
  const x = slot % rosterColumns, y = Math.floor(slot / rosterColumns);
  const dimensions = `${100 * rosterColumns}% ${100 * rosterRows}%`;
  const position = `${100 * x / (rosterColumns - 1)}% ${100 * y / (rosterRows - 1)}%`;
  return <span className="unit-portrait" data-piece={type} aria-hidden="true" style={{
    display: "inline-block", width: size, height: size,
    backgroundImage: `url("${sheets[nation ?? "imperia"]}")`,
    backgroundSize: dimensions, backgroundPosition: position,
  }}>
    {!nation && color && <span className="unit-enamel" style={{
      display: "block", width: "100%", height: "100%", backgroundColor: color,
      maskImage: `url("${enamel}")`, maskSize: dimensions, maskPosition: position,
    }} />}
  </span>;
}
