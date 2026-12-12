/** The ginkgo seal used on the title page. */
export function AutumnMark({ className = "" }: { className?: string }) {
  return <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
    <rect x="1" y="1" width="46" height="46" rx="5" fill="#b44731" />
    <rect x="4" y="4" width="40" height="40" rx="3" stroke="#fff0d6" strokeWidth="1.4" />
    <path d="M24 39C23 28 13 25 8 22Q8 15 14 16Q14 9 21 10L24 20L26 10Q34 8 35 16Q40 15 40 22C32 25 25 30 26 39Z" fill="#fff3dc"/>
    <path d="M14 19L21 26M34 19L27 26" stroke="#b44731" strokeLinecap="round"/>
  </svg>;
}
