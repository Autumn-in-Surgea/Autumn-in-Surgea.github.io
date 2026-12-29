import type { MapBadge } from "./mapOrders";

// Cut solid shapes first. Use the same square drawing area for every cue.
const symbols = {
  upgrade: <path d="m2 10 10-8 10 8-3 3-7-5.5L5 13Zm0 9 10-8 10 8-3 3-7-5.5L5 22Z"/>,
  promote: <><path d="M4 1h6l2 5 2-5h6l-5 8H9Z"/><circle cx="12" cy="15" r="7.5"/><path fill="var(--face)" d="m12 10 1.4 3.1 3.5.4-2.6 2.4.7 3.2-3-1.6-3 1.6.7-3.2-2.6-2.4 3.5-.4Z"/></>,
  capture: <path d="M4 2h3v1q4-3 8 0t7-1v11q-4 3-8 0t-7 0v9H4Z"/>,
  examine: <><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2.6"/><path d="M17.5 5.5 14 14l-8 4.5L10 10Z"/><circle cx="12" cy="12" r="1.35" fill="var(--face)"/></>,
  harvest: <path fillRule="evenodd" d="M12 1c2 0 2 6 4 7 2 1 7-1 7 1.3S17 13 17 15s3.2 6 1.6 7c-1.5.9-5-4.1-6.6-4.1S6.9 23 5.4 22C3.8 21 7 17 7 15S1 11.6 1 9.3 6 9 8 8s2-7 4-7Zm0 9a2.3 2.3 0 1 0 .01 4.6A2.3 2.3 0 0 0 12 10Z"/>,
  logging: <path d="m11 4 4-3 8 8-4 4-3-3L4 23l-3-3L14 8Zm-2 1L3 2Q0 8 1 12q4 4 12-4Z"/>,
  training: <path d="M2 11q1-9 10-9t10 9h1v3H1v-3Zm4 5h12q-1 6-6 6t-6-6Z"/>,
  refitting: <path fillRule="evenodd" d="M21 6q3 9-7 9l-7 7q-6 2-5-5l8-7Q9 0 18 2l-5 5 4 4ZM5.5 17a1.5 1.5 0 1 0 .01 3A1.5 1.5 0 0 0 5.5 17Z"/>,
};

export function OrderMark({ badge }: { badge: MapBadge }) {
  return <span className="map-action-tag" aria-hidden="true">
    {badge.remaining !== undefined && <svg className="order-ring" viewBox="0 0 32 32" fill="none">
      <circle cx="16" cy="16" r="14" strokeWidth="2.8" pathLength="1"
        stroke="currentColor" strokeDasharray={`${badge.remaining} 1`}/>
    </svg>}
    <svg viewBox="0 0 24 24" fill="currentColor">{symbols[badge.action]}</svg>
  </span>;
}
