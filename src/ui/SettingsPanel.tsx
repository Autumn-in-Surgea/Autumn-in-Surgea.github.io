import { Activity, Building2, FastForward, Gem, HelpCircle, Home, Palette, ScanLine, Volume2 } from "lucide-react";
import { PwaControls } from "../pwa/PwaControls";
import { useGameStore } from "../store/gameStore";
import { Modal } from "./Common";
import { scenarioLabels } from "./setupLabels";

export default function SettingsPanel({ onClose }: { onClose: () => void }) {
  const { game, screen, settings, updateSettings, saveAndFlush, menu, busy, playbackStep, eventNotice, resetCamera } =
    useGameStore();
  return (
    <Modal title="设置" onClose={onClose} menuSurface>
      <div className="settings-body">
        <PwaControls canUpdate={!busy && !playbackStep && !eventNotice} beforeUpdate={saveAndFlush} />
        <div className="setting-row menu-theme-setting">
          <Palette size={20} aria-hidden="true" />
          <span><strong id="menu-theme-label">界面主题</strong></span>
          <div className="menu-theme-options" role="group" aria-labelledby="menu-theme-label">
            {([
              ["system", "跟随系统"],
              ["light", "浅色"],
              ["dark", "深色"],
            ] as const).map(([menuTheme, label]) => (
              <button type="button" key={menuTheme}
                aria-pressed={settings.menuTheme === menuTheme}
                onClick={() => updateSettings({ menuTheme })}
              >{label}</button>
            ))}
          </div>
        </div>
        {(
          [
            { key: "showResources", icon: Gem, title: "资源显示" },
            { key: "sound", icon: Volume2, title: "音效" },
            { key: "reducedMotion", icon: Activity, title: "减少动画" },
            { key: "storyBriefing", icon: FastForward, title: "精简对手回放" },
            { key: "showHints", icon: HelpCircle, title: "操作提示" },
          ] as const
        ).map(({ key, icon: Icon, title }) => (
          <button
            key={key}
            className="setting-row"
            role="switch"
            aria-label={title}
            aria-describedby={key === "storyBriefing" ? "story-briefing-help" : undefined}
            aria-checked={settings[key]}
            onClick={() => updateSettings({ [key]: !settings[key] })}
          >
            <Icon size={20} aria-hidden="true" />
            <span>
              <strong>{title}</strong>
              {key === "storyBriefing" && (
                <small id="story-briefing-help">故事模式 · 仅回放涉及我方的行动</small>
              )}
            </span>
            <i className={`toggle ${settings[key] ? "on" : ""}`} aria-hidden="true" />
          </button>
        ))}
        <button className="setting-row" role="switch" aria-checked={settings.cityDetails === "map"}
          onClick={() => updateSettings({ cityDetails: settings.cityDetails === "map" ? "panel" : "map" })}>
          <Building2 size={20} aria-hidden="true" />
          <span><strong>地图显示城市数据</strong></span>
          <i className={`toggle ${settings.cityDetails === "map" ? "on" : ""}`} aria-hidden="true" />
        </button>
        {game && (
          <>
            <div className="settings-game">
              <span>{scenarioLabels[game.options.scenario]}</span>
              <code>{game.options.seed}</code>
              <span>
                {game.options.size} × {game.options.size} ·{" "}
                {game.options.mode === "conquest" ? "统治" : "完美"}
              </span>
            </div>
            <button
              className="secondary full"
              onClick={() => {
                menu();
                onClose();
              }}
            >
              <Home size={17} />
              返回主菜单
            </button>
            {screen === "game" && (
              <button
                className="text-action"
                onClick={() => {
                  resetCamera();
                  onClose();
                }}
              >
                <ScanLine size={16} />
                重置视角
              </button>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
