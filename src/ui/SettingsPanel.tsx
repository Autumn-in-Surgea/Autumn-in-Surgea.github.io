import { useState } from "react";
import { Activity, Building2, Camera, FastForward, FolderOpen, Gamepad2, Gem, Headphones, HelpCircle,
  Home, Keyboard, Map, Monitor, Moon, Save, ScanLine, ShipWheel, Sun, Vibrate, Volume2, type LucideIcon } from "lucide-react";
import { client } from "../client/native";
import { PwaControls } from "../pwa/PwaControls";
import { useGameStore } from "../store/gameStore";
import { Modal } from "./Common";
import { FullscreenButton } from "./DisplayControls";
import { Rose } from "./HarbourArt";
import { scenarioLabels } from "./setupLabels";
import { playSound } from "./sound";
import "./settings.css";

const sections = [
  ["board", Map, "棋盘"],
  ["sound", Headphones, "声画"],
  ["input", Keyboard, "操作"],
  ["device", Monitor, "系统"],
] as const;
type Section = typeof sections[number][0];

const themes = [
  ["light", Sun, "浅色"],
  ["dark", Moon, "深色"],
  ["system", Monitor, "跟随系统"],
] as const;

function Option({ icon:Icon,title,hint,value,onChange }: {
  icon: LucideIcon; title:string; hint?:string; value:boolean; onChange:()=>void;
}) {
  return <button type="button" className="setting-row" role="switch" aria-label={title}
    aria-checked={value} onClick={onChange}>
    <Icon size={20} aria-hidden="true" /><span><strong>{title}</strong>{hint && <small>{hint}</small>}</span>
    <i className={value ? "toggle on" : "toggle"} aria-hidden="true"/>
  </button>;
}

function Controls() {
  const [pad,setPad] = useState(document.documentElement.dataset.input === "pad");
  const keys = pad ? [
    ["左摇杆","在棋盘上选格"],["方向键","选择界面按钮"],["A","确认或点选地块"],["B","逐层返回"],
    ["X","科技树"],["Y","下一单位"],["LB / RB","缩小 / 放大"],["菜单","打开设置"],
  ] : [
    ["N","下一单位"],["Enter","结束回合 / 领奖"],["T","科技树"],["D","外交"],
    ["V","视野"],["B","星星收支"],["J","故事"],["Home","重置视角"],
    ["H","观景"],["Esc","取消 / 返回"],["Ctrl Z","撤回"],["Ctrl S","保存"],
    ...(client?.platform === "desktop" ? [["F11","全屏"],["F12","截图"]] : []),
  ];
  return <div className="binding-sheet">
    <div className="binding-device">
      <button aria-pressed={!pad} onClick={()=>setPad(false)}><Keyboard size={18}/>键鼠</button>
      <button aria-pressed={pad} onClick={()=>setPad(true)}><Gamepad2 size={18}/>手柄</button>
    </div>
    <dl>{keys.map(([key,name]) => <div key={key}><dt>{name}</dt><dd><kbd>{key}</kbd></dd></div>)}</dl>
    <p>{pad ? "接入标准布局手柄，按任意键唤醒。左摇杆支持八个方向。" :
      "拖动平移，滚轮或双指缩放。再点同格可切换到地块。悬停或长按查看招募和建设详情。按 ? 查看操作，Mac 可用 ⌘ 代替 Ctrl。"}</p>
  </div>;
}

export default function SettingsPanel({ onClose, initial = "board", onView }: {
  onClose: () => void; initial?: Section; onView?: () => void;
}) {
  const { game, screen, settings:s, updateSettings:update, saveAndFlush, menu, busy, playbackStep, eventNotice, resetCamera } =
    useGameStore();
  const [tab,setTab] = useState<Section>(initial);
  const [message,setMessage] = useState("");
  const [saving,setSaving] = useState(false);
  const playing = screen === "game" && game;
  async function save() {
    setSaving(true);
    try {
      setMessage(await saveAndFlush() ? "本局进度已保存" : "保存失败，请从对局历史导出备份。");
    } finally { setSaving(false); }
  }
  const footer = playing && <div className="desk-actions">
    <button className="secondary" onClick={()=>{menu();onClose();}}><Home size={17}/>返回主菜单</button>
    <button className="secondary" onClick={save} disabled={saving}><Save size={17}/>{saving ? "保存中" : "保存"}</button>
    <button className="primary" onClick={onClose}>继续对局</button>
  </div>;
  return <Modal title="设置" onClose={onClose} menuSurface footer={footer}>
    <div className="desk-settings">
      <nav aria-label="设置分组">
        <Rose className="desk-dial"/>
        {sections.map(([id,Icon,label]) => <button key={id} aria-pressed={tab===id} onClick={()=>{
          setTab(id); setMessage("");
        }}><Icon size={19}/>{label}</button>)}
      </nav>
      <div className="desk-options">
        {tab==="board" && <>
          <h3>地图显示</h3>
          <Option title="地图显示城市数据" hint="在城名旁显示税收、发展度和人口名额" icon={Building2}
            value={s.cityDetails==="map"} onChange={()=>update({cityDetails:s.cityDetails==="map"?"panel":"map"})}/>
          <Option title="可开发资源描边" icon={Gem} value={s.showResources} onChange={()=>update({showResources:!s.showResources})}/>
          <h3>对局偏好</h3>
          <Option title="操作提示" icon={HelpCircle} value={s.showHints} onChange={()=>update({showHints:!s.showHints})}/>
          <Option title="精简对手回放" hint="故事模式中，仅回放涉及我方的行动" icon={FastForward}
            value={s.storyBriefing} onChange={()=>update({storyBriefing:!s.storyBriefing})}/>
          {playing && <div className="desk-map">
            <button onClick={()=>{resetCamera();onClose();}}><ScanLine size={17}/>重置视角</button>
            {onView && <button onClick={onView}><Camera size={17}/>观景</button>}
          </div>}
        </>}
        {tab==="sound" && <>
          <h3 id="theme-label">界面主题</h3>
          <div className="theme-picker" role="group" aria-labelledby="theme-label">
            {themes.map(([theme, Icon, label]) => (
              <button key={theme} type="button" aria-pressed={s.theme === theme} onClick={() => update({theme})}>
                <Icon size={18} aria-hidden="true"/>{label}
              </button>
            ))}
          </div>
          <h3>声音与触感</h3>
          <Option title="音效" icon={Volume2} value={s.sound} onChange={()=>update({sound:!s.sound})}/>
          <label className="effects-volume">
            <span>音量</span>
            <input type="range" min="0" max="100" step="1" value={s.volume} aria-label="音效音量" disabled={!s.sound}
              onChange={e=>update({volume:e.currentTarget.valueAsNumber})}
              onPointerUp={()=>playSound("harvest")} onKeyUp={()=>playSound("select")}/>
            <output>{s.volume}%</output>
          </label>
          {client?.vibrate && <Option title="触感反馈" icon={Vibrate} value={s.haptics} onChange={()=>update({haptics:!s.haptics})}/>}
          <h3>画面</h3>
          <Option title="减少动画" hint="缩短棋盘演出，关闭界面弹跳和飘叶" icon={Activity}
            value={s.reducedMotion} onChange={()=>update({reducedMotion:!s.reducedMotion})}/>
          <FullscreenButton labeled/>
        </>}
        {tab==="input" && <Controls/>}
        {tab==="device" && <>
          <h3>{client?.platform==="desktop"?"桌面客户端":client?"安卓客户端":"安装与更新"}</h3>
          {client ? <>
            <FullscreenButton labeled/>
            {client.showFolder && <button className="setting-row" onClick={async()=>{
              try { if(await client?.showFolder?.()) setMessage("无法打开存档目录。"); }
              catch { setMessage("无法打开存档目录。"); }
            }}><FolderOpen size={20}/><span><strong>打开本机存档目录</strong>
              <small>在对局历史中可回到最近六个己方回合</small></span></button>}
            {client.capture && <button className="setting-row" onClick={async()=>{
              try { setMessage(await client?.capture?.()?"已保存到系统图片目录的「西陆经略」文件夹":"截图失败"); }
              catch { setMessage("截图失败"); }
            }}><Camera size={20}/><span><strong>保存当前画面</strong></span><kbd>F12</kbd></button>}
          </> : <PwaControls canUpdate={!busy&&!playbackStep&&!eventNotice} beforeUpdate={saveAndFlush} showUnavailable/>}
          <h3>存档</h3>
          <p>每次行动后在本机自动保存。换设备时，可在对局历史中导出或导入存档。</p>
        </>}
        {message && <p className="desk-feedback" role="status">{message}</p>}
      </div>
    </div>
    {playing && <div className="desk-match"><ShipWheel size={17}/>{scenarioLabels[game.options.scenario]} ·
      {game.options.mode==="conquest"?"统治":"完美"} · {game.options.size} × {game.options.size}
      <code>种子 {game.options.seed}</code>
    </div>}
  </Modal>;
}
