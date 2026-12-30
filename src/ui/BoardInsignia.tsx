// Enamel and brass miniatures for the permanent controls around the map.
// The clear edge on the lower right keeps the silhouette readable at 22 px.
import type { ReactNode } from "react";

function enamel(drawing: ReactNode) {
  return function Insignia({ size = 36 }: { size?: number | string }) {
    return (
      <svg viewBox="0 0 40 40" width={size} height={size} fill="none" strokeLinejoin="round"
        strokeLinecap="round" aria-hidden="true">{drawing}</svg>
    );
  };
}

export const Telescope = enamel(
  <g transform="rotate(-29 20 20)" stroke="#3f4c46" strokeWidth="1.7">
    <path fill="#dda050" d="M4 16h14v9H4z" />
    <path fill="#316b69" d="M11 14h18v13H11z" />
    <path fill="#548f87" stroke="none" d="M12 15h16v6H12z" />
    <path fill="#ffe4a0" d="M3 15h4v11H3zM11 14h3v13h-3zM22 14h3v13h-3zM27 11h6v19h-6z"/>
    <ellipse cx="33" cy="20.5" rx="4.6" ry="9.5" fill="#96e3ee" />
    <path fill="#368095" stroke="none" d="M30 24q4-1 6-7 1 9-3 12-2-1-3-5"/>
    <path d="M32 16l-.7 3M16 17h4" stroke="#fffbdf" strokeWidth="2.1" />
  </g>
);

export const TideGlass = enamel(<>
  <circle cx="20" cy="20" r="17" fill="#235165" stroke="#634e33" strokeWidth="2" />
  <circle cx="20" cy="20" r="15" stroke="#ffd681" strokeWidth="2" />
  <path d="M7 21Q13 15 20 21T33 21M9 26Q14 21 20 26T31 26" stroke="#91e7e1" strokeWidth="2.5" />
  <path d="M22 8Q18 14 25 16A5.5 5.5 0 1 1 22 8Z" fill="#ffda87" />
</>);

export const Dispatch = enamel(
  <g transform="rotate(-9 20 20)" stroke="#66472d" strokeWidth="1.8">
    <rect x="4" y="9" width="32" height="23" rx="3" fill="#ffedb0" />
    <path d="M5 30l15-13 15 13" stroke="#c18c47" fill="#f8cf7e" />
    <path d="M5 11l15 13 15-13" stroke="#805632" fill="#fff5cb" />
    <path d="M16 22l-3 14 6-4 3 4 2-13" fill="#a72c30"/>
    <circle cx="20" cy="22" r="6.1" fill="#df4843" stroke="#842b2c"/>
    <path d="M17 21a3.2 3.2 0 0 1 4-2" stroke="#ffb863" />
  </g>
);

export const FieldBook = enamel(
  <g stroke="#354558" strokeWidth="1.8">
    <path d="M3 9l17 4 17-4v23q-8-1-17 3-9-4-17-3z" fill="#36678b"/>
    <path d="M6 7q9-1 14 4 5-5 14-4v21q-8-1-14 4-6-5-14-4z" fill="#fff4cd"/>
    <path d="M20 12v18" stroke="#ac7e50"/>
    <path d="M10 14l6 1.5M10 19l6 1.5M10 24l4 1M24 23.5l6-1.5" stroke="#9b794d"/>
    <path d="M26 19l-2 8 7-4 7-17-6 3z" fill="#ffa632" stroke="#99502a" />
    <path d="M23 29l9-14" stroke="#834729" />
  </g>
);

export const ReturnArrow = enamel(
  <g stroke="#224b47" strokeWidth="2">
    <path d="M16 5L3 17l13 12v-7q13-2 18 12 5-21-18-21z" fill="#419985" />
    <path d="M8 17l6-5m3 4q10 0 13 7" stroke="#c5f3ce" strokeWidth="2.6"/>
  </g>
);

export const TurnCheck = enamel(<>
  <path d="M7 20l9 9L34 9" stroke="#083c37" strokeWidth="8" />
  <path d="M7 18l9 9L34 7" stroke="#ffe196" strokeWidth="6" />
  <path d="M6 17l9 9M19 22L33 7" stroke="#fff9cc" strokeWidth="2" />
  <path d="M10 3l1.6 4.5L16 9l-4.4 1.4L10 15l-1.5-4.6L4 9l4.5-1.5zM30 22l1.4 4.5L36 28l-4.6 1.4L30 34l-1.5-4.6L24 28l4.5-1.5z" fill="#ffda76"/>
</>);

export const Citadel = enamel(
  <g stroke="#314f52" strokeWidth="2.2">
    <path d="M16 5v12h-5v-5H4v22h32V12h-7v5h-5V5z" fill="#dbab6c" />
    <path d="M10 20h20v14H10z" fill="#ffe7ba"/>
    <path d="M16 34v-5a4 4 0 0 1 8 0v5" fill="#214b4d" />
    <path fill="#438579" d="M2 14l6-8 6 8zM26 14l6-8 6 8zM12 8l8-7 8 7z"/>
  </g>
);

export const Cap = enamel(
  <g stroke="#273f46" strokeWidth="2">
    <path fill="#367665" d="M3 13L21 4l16 8-3 12-25 5z" />
    <path d="M5 15l31-3M9 22l24-5" stroke="#ffce6c" strokeWidth="2.8" />
    <path fill="#283e47" d="M10 25l24-5-3 7-15 7-12-2z" />
    <path fill="#ffdb85" d="M18 13l4 4-2 6-6-3v-5z" />
  </g>
);

export const Cup = enamel(
  <g stroke="#895026" strokeWidth="2.3">
    <path d="M10 9H2q1 14 13 14M30 9h8q-1 14-13 14" strokeWidth="3.2"/>
    <path fill="#ffbc42" d="M9 5h22q0 16-9 19v6h7v5H11v-5h7v-6Q9 21 9 5z"/>
    <path d="M14 9q0 6 3 9" stroke="#fff6ad" strokeWidth="4"/>
  </g>
);

// Twelve engraved bearings around the turn key. The centre stays clear
// for the current command, including the opponent's replay control.
export function CompassDial() {
  return (
    <svg className="hud-dial" viewBox="0 0 100 100" fill="none" aria-hidden="true">
      <circle cx="50" cy="50" r="48" stroke="#f6dda0" strokeWidth="2.5" />
      <circle cx="50" cy="50" r="43.5" stroke="#d8b975" strokeWidth=".8" />
      {Array.from({ length: 12 }, (_, i) =>
        <path key={i} d={i % 3 ? "M49 4h2v5h-2z" : "M46 4h8l-4 8z"} fill="#f8d998"
          transform={`rotate(${i * 30} 50 50)`} />)}
    </svg>
  );
}

export const ClaimFlag = enamel(
  <g stroke="#294b48" strokeWidth="1.9">
    <path d="M4 29 18 22 36 28 23 36Z" fill="#80b083" />
    <path d="M10 5h3v24h-3z" fill="#efb858" />
    <path d="M13 6c7-4 12 4 20 0v13c-8 4-13-4-20 0Z" fill="#c84b32" />
    <path d="M16 9c4-2 7 2 12 1" stroke="#ffdb85" />
  </g>
);

export const BurningField = enamel(
  <g stroke="#753a29" strokeWidth="1.65">
    <path fill="#dd6439" d="M17 3c0 12-14 13-10 24 4 12 24 11 26-2 1-6-1-10-5-13 0 5-2 8-4 8 2-8-3-12-7-17Z" />
    <path fill="#ffd67e" d="M17 34c-6-6 1-10 3-14 0 4 10 10 2 14Z" stroke="none" />
  </g>
);
