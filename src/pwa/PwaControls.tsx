import { useState, useSyncExternalStore } from "react";
import { Download, RefreshCw, WifiOff, Check } from "lucide-react";
import { applyPwaUpdate, checkForPwaUpdate, getPwaState, installPwa, subscribePwa } from "./register";
import "./pwa.css";

interface Props {
  showUnavailable?: boolean;
  canUpdate?: boolean;
  beforeUpdate?: () => boolean | Promise<boolean>;
}

export function PwaControls({ canUpdate = true, beforeUpdate, showUnavailable }: Props) {
  const pwa = useSyncExternalStore(subscribePwa, getPwaState, getPwaState);
  const [working, setWorking] = useState(false);
  const [instructions, setInstructions] = useState(false);
  const [error, setError] = useState("");
  if (!pwa.supported) return showUnavailable ? <p>当前环境可直接游玩。安装与离线更新需使用支持此功能的浏览器和正式版。</p> : null;
  const checking = pwa.check === "checking" || pwa.check === "downloading";
  const status = pwa.needRefresh ? "新版已就绪"
    : !pwa.online ? "当前离线"
    : !pwa.offlineReady ? "准备离线文件…"
    : pwa.check === "checking" ? "正在检查…"
    : pwa.check === "downloading" ? "正在下载新版…"
    : pwa.check === "current" ? "已是最新版本"
    : pwa.check === "failed" ? "检查失败，请重试"
    : "可离线使用";

  async function update() {
    setWorking(true);
    setError("");
    try {
      if (beforeUpdate && !await beforeUpdate()) {
        setError("存档未完成，请稍后更新。");
        return;
      }
      await applyPwaUpdate();
    } catch {
      setError("更新失败，请稍后重试。");
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="pwa-controls" role="group" aria-label="安装与更新">
      <span className="pwa-status" role="status">
        {!pwa.online ? <WifiOff size={14} /> : pwa.offlineReady && !checking && pwa.check !== "failed" ? <Check size={14} /> : null}
        {status}{pwa.installed && " · 已安装"}
      </span>
      <button type="button" className="pwa-button" aria-busy={checking}
        disabled={!pwa.online || !pwa.offlineReady || working || checking || pwa.needRefresh}
        onClick={checkForPwaUpdate}>
        <RefreshCw size={15} aria-hidden="true" />检查更新
      </button>
      {pwa.needRefresh ? (
        <button type="button" className="pwa-button pwa-apply" disabled={!canUpdate || working} onClick={update}>
          <Download size={15} aria-hidden="true" />更新并重启
        </button>
      ) : !pwa.installed && (
        <button
          type="button"
          className="pwa-button"
          disabled={!pwa.offlineReady || working}
          onClick={async () => {
            if (!pwa.installAvailable) {
              setInstructions((visible) => !visible);
              return;
            }
            setWorking(true);
            await installPwa();
            setWorking(false);
          }}
        >
          <Download size={15} />安装游戏
        </button>
      )}
      {instructions && !pwa.installed && !pwa.needRefresh && (
        <p className="pwa-message pwa-install-steps">
          <span>浏览器菜单 → 安装应用</span>
          <span>iPhone / iPad · 分享 → 添加到主屏幕</span>
        </p>
      )}
      {(error || pwa.error) && <p className="pwa-message" role="alert">{error || pwa.error}</p>}
    </div>
  );
}
