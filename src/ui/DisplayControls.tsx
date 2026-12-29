import { useEffect, useState } from "react";
import { Maximize, Minimize } from "lucide-react";
import { client } from "../client/native";

export function FullscreenButton({ labeled = false }: { labeled?: boolean }) {
  const [full, setFull] = useState(!!document.fullscreenElement);
  const [error, setError] = useState(false);
  useEffect(() => {
    const sync = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  if (!client && !document.fullscreenEnabled) return null;
  async function toggle() {
    setError(false);
    try {
      if (client) await client.fullscreen();
      else if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setError(true);
    }
  }
  const Icon = full ? Minimize : Maximize;
  const label = client ? "切换全屏" : full ? "退出全屏" : "进入全屏";
  return <>
    <button className={labeled ? "setting-row" : "harbour-display"} aria-label={label} title={label} onClick={toggle}>
      <Icon size={20} aria-hidden="true" />
      {labeled && <><span><strong>{label}</strong></span>{client?.platform === "desktop" && <kbd>F11</kbd>}</>}
    </button>
    {error && <span className="display-error" role="alert">当前窗口不支持切换全屏</span>}
  </>;
}
