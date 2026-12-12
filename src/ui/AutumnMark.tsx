import { GAME_ICON_192 } from "../branding";

/** Use the same transparent artwork on the title page and installed app. */
export function AutumnMark({ className = "" }: { className?: string }) {
  return <img src={`${import.meta.env.BASE_URL}${GAME_ICON_192}`} className={className} alt="" draggable={false} />;
}
