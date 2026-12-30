import type { ReactNode } from "react";

// Symbols cut for the 30 px enamel faces of the research dial.
// Two enamel colours, ivory and a single warm highlight keep each family legible.
const cream = "#fff8d7", brass = "#efb858", sea = "#579f99", rust = "#cb6240", ink = "#294b48";
const insignia: Record<string, ReactNode> = {
  climbing: <>
    <path fill={sea} d="M2 27 12 8l5 8 5-5 8 16Z"/>
    <path fill={cream} d="m7 18 5-10 5 8-3 3-3-3Z"/>
    <path fill={brass} d="M19 4h9l-3 3 3 3h-9zM19 4v11"/>
  </>,
  mining: <>
    <path fill={sea} d="m3 25 2-6 7-1 6 9H4Z"/>
    <path fill={brass} d="M7 26 22 5l3 2-15 21Z"/>
    <path fill={cream} d="M8 5q15-4 21 15L18 11Z"/>
    <path d="m5 21 6 1" stroke={cream}/>
  </>,
  smithery: <>
    <path fill={sea} d="M3 15h26q-1 6-9 6v4l4 2H8l4-2v-4H8Z"/>
    <g transform="rotate(25 17 9)"><path fill={brass} d="M3 8h19v3H3z"/><path fill={rust} d="M19 3h7v12h-7Z"/></g>
  </>,
  meditation: <>
    <path fill={brass} d="M3 22Q8 6 17 12l9 9-9 5Z"/>
    <path fill={cream} d="M3 14q13 1 13 13Q4 26 3 14ZM29 14q-13 1-13 13 12-1 13-13Z"/>
    <path fill={sea} d="M16 4q-10 12 0 22 10-10 0-22Z"/>
  </>,
  philosophy: <>
    <path fill={brass} d="M11 10V5h10v5M4 10h24v17H4Z"/>
    <path fill={cream} d="M7 10h18v17H7z"/>
    <path fill={rust} stroke="none" d="M14 12h4v4h4v4h-4v4h-4v-4h-4v-4h4z"/>
  </>,
  fishing: <>
    <path fill={brass} d="m9 16-6-7v15Z"/>
    <path fill={sea} d="M7 16Q18 1 30 16 18 31 7 16Z"/>
    <path fill={cream} d="M23 11q-7 5 0 10"/>
    <circle cx="25" cy="15" r="1.3" fill={ink} stroke="none"/>
  </>,
  ramming: <>
    <path fill={sea} d="M3 16h25l-6 8H9Z"/>
    <path fill={cream} d="M8 16v-5h12v5Zm4-5V6h4v5Z"/>
    <path className="seal-trace" d="m20 12 9-3M3 27h19"/>
    <path fill={rust} d="M24 18h6l-8 5Z"/>
  </>,
  aquatism: <>
    <path fill={sea} d="M16 3q18 23 0 25Q-2 26 16 3Z"/>
    <path d="M11 18q-1 5 5 6" stroke={cream} strokeWidth="2.8"/>
  </>,
  sailing: <>
    <path fill={brass} d="M3 22h26l-5 5H9Z"/>
    <path fill={cream} d="M15 3v16H5Z"/>
    <path fill={sea} d="M18 7q8 3 10 12H18Z"/>
  </>,
  navigation: <>
    <circle cx="16" cy="16" r="13" fill={brass}/>
    <circle cx="16" cy="16" r="10" fill={cream}/>
    <path fill={rust} d="m22 8-3 11-6-6Z"/>
    <path fill={sea} d="m10 24 3-11 6 6Z"/>
  </>,
  hunting: <>
    <path fill={brass} d="m10 14 1 5 5 8 5-8 1-5-6 2Z"/>
    <path className="seal-trace" d="M13 16 6 11V4m12 12 8-5V4M6 9 2 7m24 2 4-2M11 14V8m10 6V8"/>
    <path fill={cream} d="M10 15 4 14l6 6m12-5 6-1-6 6"/>
    <path d="M15 24h2"/>
  </>,
  forestry: <>
    <path fill={sea} d="M11 3 4 15h3L2 23h18l-5-8h3ZM9 23v5h4v-5"/>
    <path fill={brass} d="m18 27 7-20 3 1-7 20Z"/>
    <path fill={cream} d="M17 5 29 9l-1 5-11-3Z"/>
  </>,
  mathematics: <>
    <path fill={sea} d="m4 18 20-11 3 6-20 10Z"/>
    <path fill={brass} d="m21 7 5-2 4 8-5 2ZM12 21l12 6H10Z"/>
    <circle fill={brass} cx="10" cy="22" r="6"/>
    <circle fill={ink} cx="10" cy="22" r="1.4"/>
  </>,
  archery: <>
    <circle fill={cream} cx="16" cy="16" r="12"/>
    <circle stroke={rust} strokeWidth="3" cx="16" cy="16" r="7"/>
    <circle fill={ink} cx="16" cy="16" r="1.6"/>
    <path d="M16 2v8m0 12v8M2 16h8m12 0h8"/>
  </>,
  spiritualism: <>
    <path fill={sea} d="M27 4C4 5 5 16 9 23 19 28 28 19 27 4Z"/>
    <path d="M4 28 21 11M13 19v-6m2 4h5"/>
  </>,
  organization: <>
    <path fill={brass} d="M3 14h26l-5 13H8Z"/>
    <path fill={rust} d="M5 14a6 6 0 1 1 12 0zm11 0a5 5 0 1 1 10 0Z"/>
    <path fill={sea} d="M14 8q1-7 8-5-2 6-8 5Z"/>
    <path d="M12 18v5m8-5v5"/>
  </>,
  farming: <>
    <path fill={brass} d="M16 3q-6 7 0 11 6-4 0-11ZM6 9q0 9 10 9Q15 10 6 9Zm20 0q0 9-10 9 1-8 10-9ZM6 17q0 9 10 9-1-8-10-9Zm20 0q0 9-10 9 1-8 10-9Z"/>
    <path className="seal-trace" d="M16 14v15"/>
  </>,
  construction: <>
    <path fill={cream} d="M6 13h20v14H6z"/>
    <path fill={rust} d="M3 15 16 4l13 11-2 3-11-9-11 9Z"/>
    <path fill={brass} d="M13 19h6v8h-6Z"/>
  </>,
  strategy: <>
    <path fill={sea} d="M5 6h5v5h4V6h4v5h4V6h5v9l-3 2 2 10H6l2-10-3-2Z"/>
    <path fill={cream} d="M13 27v-5a3 3 0 0 1 6 0v5"/>
    <path d="M9 15h14" stroke={brass}/>
  </>,
  diplomacy: <>
    <path fill={brass} d="M3 7h26v18H3Z"/>
    <path fill={cream} d="M3 7h26L16 19Z"/>
    <circle fill={rust} cx="16" cy="18" r="4"/>
  </>,
  riding: <>
    <path fill={brass} d="M9 27q9-7 6-12l-7 5-4-4 8-9V3l5 3q10 0 10 21Z"/>
    <path d="M14 11h1M8 13l4 4M20 8l-2 8"/>
    <path d="M19 6q6 5 5 17" stroke={rust} strokeWidth="3"/>
  </>,
  roads: <>
    <path fill={sea} d="M13 4h6l10 23H3Z"/>
    <path d="M16 8v4m0 6v5" stroke={cream} strokeWidth="2.5"/>
    <path className="seal-trace" d="M4 10h3m18 0h3"/>
  </>,
  trade: <>
    <path className="seal-trace" d="M16 4v22M6 10l20-3M9 27h14"/>
    <path fill={brass} d="M6 10 2 20h9ZM26 7l-5 10h9Z"/>
    <circle fill={cream} cx="16" cy="8" r="2.5"/>
    <path className="seal-trace" d="M3 22h7m12-3h7"/>
  </>,
  freeSpirit: <>
    <path fill={cream} d="M7 4h18v24H7Z"/>
    <path fill={sea} d="M7 4h6v24H7Z"/>
    <path d="M17 10h5m-5 5h5"/>
    <circle cx="19" cy="22" r="2" fill={rust} stroke={rust}/>
  </>,
  chivalry: <>
    <path fill={brass} d="M16 3q-3 5-12 4 1 15 12 22Q27 22 28 7 19 8 16 3Z"/>
    <path fill={sea} d="M16 7v18q7-5 8-15Z"/>
    <path d="M12 14h8m-4-3v9" stroke={cream}/>
  </>,
  hygiene: <>
    <path fill={sea} d="M13 3q-11 14 0 14 11 0 0-14Z"/>
    <path fill={brass} d="m24 4 1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"/>
    <path fill={cream} d="M3 19h26l-4 7H7Z"/>
    <path d="M6 22h20" stroke={sea}/>
  </>,
  nursing: <>
    <path fill={cream} d="M3 10q13-12 26 0l-4 12H7Z"/>
    <path fill={rust} stroke="none" d="M14 8h4v4h4v4h-4v4h-4v-4h-4v-4h4Z"/>
    <path fill={sea} d="M6 21h20l-2 5H8Z"/>
  </>,
  psychology: <>
    <path fill={sea} d="M8 28v-6A11 11 0 1 1 26 13l3 5h-4v5h-6v5Z"/>
    <path stroke={cream} strokeWidth="2.3" d="M16 19a6 6 0 1 1 6-6 4 4 0 1 1-4-4 2 2 0 0 1 0 4"/>
  </>,
  philology: <>
    <path fill={brass} d="M2 9h28v18H2Z"/>
    <path fill={cream} d="M16 9Q11 5 4 6v17q7-1 12 3 5-4 12-3V6q-7-1-12 3Z"/>
    <path d="M16 10v16M8 12l4 1m-4 4 4 1"/>
    <path fill={rust} d="M20 7v11l2-2 2 1V6Z"/>
  </>,
  folklore: <>
    <path fill={brass} d="M11 4h10v19H11Zm3 19h4l1 6h-6Z"/>
    <path fill={rust} d="M11 7h10a7 7 0 0 1 0 14H11a7 7 0 0 1 0-14Z"/>
    <path d="M14 8q-4 6 0 12m4-12q4 6 0 12" stroke={cream}/>
  </>,
  press: <>
    <path fill={sea} d="M4 10h24v14q0 3-3 3H7q-3 0-3-3Z"/>
    <path fill={cream} d="M7 27q2 0 2-3V5h19v19q0 3-3 3Z"/>
    <path fill={rust} stroke="none" d="M12 9h13v3H12Z"/>
    <path fill={sea} d="M13 16h5v6h-5Z"/>
    <path d="M21 16h4m-4 5h4"/>
  </>,
  bookkeeping: <>
    <path fill={brass} d="M3 5h26v22H3Z"/>
    <path fill={cream} d="M6 8h20v16H6Z"/>
    <path d="M6 13h20M6 20h20"/>
    <path fill={sea} strokeWidth="1.1" d="M8 10h4v6H8Zm6 0h4v6h-4Zm6 7h4v6h-4Z"/>
    <path fill={rust} strokeWidth="1.1" d="M8 17h4v6H8Z"/>
  </>,
  commercialLaw: <>
    <path fill={sea} d="M4 27v-4h14v4Z"/>
    <g transform="rotate(-42 13 12)">
      <path fill={brass} d="M11 11h4v19h-4Z"/>
      <path fill={rust} d="M5 8h16v8H5Z"/>
      <path fill={brass} d="M4 6h4v12H4Zm14 0h4v12h-4Z"/>
    </g>
  </>,
  credit: <>
    <path fill={sea} d="M3 7h25v16H3Z"/>
    <path d="M7 12v6m5-3h4" stroke={cream} strokeWidth="2.4"/>
    <circle fill={brass} cx="21" cy="20" r="8"/>
    <path fill={cream} d="m21 16 3 4-3 4-3-4Z"/>
  </>,
  blueWaterNavy: <>
    <path fill={brass} d="M14 10h4v13q6-1 7-5l-3-1 7-4v8l-2-1q-2 6-11 9-9-3-11-9l-2 1v-8l7 4-3 1q1 4 7 5Z"/>
    <circle cx="16" cy="7" r="4" fill={cream}/>
    <path fill={sea} d="M9 11h14v3H9Z"/>
  </>,
  shipbuilding: <>
    <path fill={brass} d="M7 22V5h17l-5 4h-8v13Z"/>
    <path className="seal-trace" d="M21 9v5a2 2 0 1 1-4 0M7 26h17M10 22v4m11-4v4"/>
    <path fill={rust} d="M3 17h14l4-3h8l-6 9H8Z"/>
  </>,
  fieldHospital: <>
    <path fill={sea} d="M3 26 11 6h10l8 20Z"/>
    <path fill={cream} d="M3 26 11 6l9 20Z"/>
    <path fill={rust} d="M10 15h3v3h3v3h-3v3h-3v-3H7v-3h3Z" stroke="none"/>
    <path d="m20 10 4 11" stroke={brass}/>
  </>,
  tidePerception: <>
    <path fill={cream} d="M2 13Q16-4 30 13 16 30 2 13Z"/>
    <circle cx="16" cy="13" r="6" fill={sea}/>
    <path fill={brass} d="m16 9 2 4-2 4-2-4Z" stroke="none"/>
    <path className="seal-trace" d="M5 24q3 3 7 1t8 0 7-1" strokeWidth="2.5"/>
  </>,
  parliament: <>
    <path className="seal-trace" d="M16 3v5"/>
    <path fill={sea} d="M6 17a10 10 0 0 1 20 0Z"/>
    <path fill={cream} d="M7 17h18v9H7Z"/>
    <path d="M12 18v7m8-7v7m-4-7v7"/>
    <path fill={brass} d="M4 15h24v3H4Zm0 10h24v3H4Z"/>
  </>,
  tradeTreaty: <>
    <path fill={brass} d="M5 13l8-4 12 10-7 7-12-8Z"/>
    <path fill={cream} d="M26 11l-8-3-7 6q2 4 7-1l6 6 3-3Z"/>
    <path d="m19 18 3 3m-6 0 3 3"/>
    <path fill={sea} d="m2 10 4-2 5 11-5 2Z"/>
    <path fill={rust} d="m30 10-4-2-5 9 5 3Z"/>
  </>,
  railway: <>
    <path fill={brass} d="M19 6h7l-2 8h-3Z"/>
    <path fill={sea} d="M5 8h10v5h10l3 8H5Z"/>
    <path fill={rust} d="M3 5h14v4H3Zm1 14h24l2 4H4Z"/>
    <path fill={cream} stroke="none" d="M8 11h4v5H8Z"/>
    <circle fill={brass} cx="11" cy="23" r="5"/>
    <circle fill={brass} cx="23" cy="24" r="3.5"/>
  </>,
  reserves: <>
    <path fill={sea} d="M6 21 3 9l13-5 13 5-3 12Z"/>
    <path fill={brass} d="M6 17h20v5H6Z"/>
    <path fill={cream} d="M6 22h20q-10 10-20 0Z"/>
    <path fill={brass} d="m16 8 4 4-4 4-4-4Z"/>
  </>,
};

export function TechSeal({ id }: { id: string }) {
  return <svg viewBox="0 0 32 32" fill="none" stroke={ink} strokeWidth="1.8" strokeLinejoin="round"
    strokeLinecap="round" aria-hidden="true" className="tech-seal">{insignia[id]}</svg>;
}
