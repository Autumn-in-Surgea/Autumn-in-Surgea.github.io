import { useRef, useState } from "react";
import { BookOpen, Check, ChevronDown, Copy, Download, Flag, Play, Save, Trash2, Upload } from "lucide-react";
import { client as host } from "../client/native";
import { OPENING_PROFILES } from "../game";
import type { GameOptions } from "../game/types";
import { getNation } from "../nations/registry";
import { useGameStore, type MatchHistoryEntry } from "../store/gameStore";
import type { SavedMatch } from "../store/matchArchive";
import { MAX_SAVE_BYTES } from "../store/save";
import { NationEmblem } from "./NationEmblem";
import { Modal } from "./Common";
import { difficultyOptions, mapLabels, scenarioLabels } from "./setupLabels";
import "./match-history.css";

const client = host;
const timestamp = new Intl.DateTimeFormat("zh-CN", { dateStyle: "short", timeStyle: "short" });
const spawnLabels = { balanced: "均匀分布", random: "随机", custom: "手动设置" };
const percent = (value: number) => `${Math.round(value * 1000) / 10}%`;

async function copySeed(seed: string) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(seed);
      return true;
    }
  } catch {
    // Clipboard access can be denied by the browser or embedding context.
  }
  const field = document.createElement("textarea");
  const previousFocus = document.activeElement;
  field.value = seed;
  field.readOnly = true;
  field.inputMode = "none";
  field.className = "match-history-clipboard";
  document.body.append(field);
  field.focus({ preventScroll: true });
  field.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    field.remove();
    if (previousFocus instanceof HTMLElement) previousFocus.focus({ preventScroll: true });
  }
}

function FreeSettings({ options }: { options: GameOptions }) {
  const map = options.mapSettings;
  const generation = [
    ["陆地比例", percent(map.landRatio)],
    ["森林比例", percent(map.forestRatio)],
    ["山地比例", percent(map.mountainRatio)],
    ["非矿资源密度", percent(map.resourceDensity)],
    ["村庄密度", percent(map.villageDensity)],
    ["噪声频率", map.noiseScale],
    ["出生点", spawnLabels[map.spawnMode]],
  ] as const;

  return (
    <details className="match-history-details">
      <summary><ChevronDown size={16} aria-hidden="true" />地图与阵营设置</summary>
      <dl>
        {generation.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
      <ul className="match-history-factions">
        {Array.from({ length: options.aiCount + 1 }, (_, index) => {
          const nation = index === 0 ? getNation(options.civilization) : undefined;
          const profile = OPENING_PROFILES.find(({ id }) => id === options.startingProfiles[index]);
          const spawn = map.spawnMode === "custom" ? map.customSpawns[index] : undefined;
          return (
            <li key={index}>
              <strong>{index ? `AI ${index}` : "玩家"}</strong>
              <span>{(nation?.name ?? options.factionNames[index]) || "随机阵营"}</span>
              {!nation && <span>{profile?.name || "随机开局"}</span>}
              {spawn && <code>({spawn.x + 1}, {spawn.y + 1})</code>}
            </li>
          );
        })}
      </ul>
    </details>
  );
}

type Entry = SavedMatch | MatchHistoryEntry;

function MatchRow({ entry, latest, disabled, confirming, confirm, run }: {
  entry: Entry;
  latest: boolean;
  disabled: boolean;
  confirming: boolean;
  confirm: (active: boolean) => void;
  run: (message: string, task: () => Promise<boolean | null>, success?: string) => void;
}) {
  const { options } = entry;
  const match = "id" in entry ? entry : undefined;
  const nation = getNation(options.civilization);
  const faction = match?.name || nation?.name || options.factionNames[0] || "随机阵营";
  const date = new Date(match?.updatedAt ?? entry.startedAt);
  const [copied, setCopied] = useState<boolean>();
  const [rounds, setRounds] = useState<number[]>();
  const finished = match && match.outcome !== "playing";
  const mode = options.mode === "score" ? `完美 · ${options.maxRounds} 回合` : "统治";

  function download(match: SavedMatch) {
    run("正在导出…", async () => {
      const raw = await useGameStore.getState().exportMatch(match);
      if (!raw) return false;
      if (client) return await client.exportFile("surgea-" + match.id + "-turn" + match.round, raw) || null;
      const url = URL.createObjectURL(new Blob([raw], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `game-${options.seed.replace(/[\\/:*?"<>|]/g, "-")}-turn${match.round}.json`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return true;
    }, "存档已导出。");
  }

  return (
    <li className="match-history-entry" data-latest={latest} data-confirming={confirming}
      onKeyDown={e => {
        if (confirming && e.key === "Escape") {
          e.stopPropagation();
          confirm(false);
        }
      }}>
      <header>
        {nation ? <NationEmblem nation={nation} /> : <Flag className="match-flag" size={23} aria-hidden="true" />}
        <div className="match-identity">
          <h3>{faction}</h3>
          <span>{scenarioLabels[options.scenario]}</span>
        </div>
        <div className="match-date">
          {latest && <strong>最近游玩</strong>}
          <time dateTime={date.toISOString()}>{timestamp.format(date)}</time>
        </div>
      </header>
      <div className="match-progress">
        {match ? <>
          <strong>第 {match.round} 回合</strong>
          {finished && <span className="match-result">{match.outcome === "won" ? "胜利" : "战败"}</span>}
          <span>{match.cities} 座城市</span>
          <span>{match.score} 分</span>
        </> : <strong>仅种子</strong>}
      </div>
      <p className="match-history-settings">
        <span>{options.scenario === "story" ? "西陆" : mapLabels[options.mapType]} {options.size} × {options.size}</span>
        <span>{options.aiCount} 个 AI · {difficultyOptions[options.difficulty].name}</span>
        <span>{mode}{options.quickMode !== false && " · 快速"}</span>
      </p>
      {match?.unsaved && <p className="match-save-warning">进度未写入本机，请在关闭页面前导出存档。</p>}
      {match && !confirming && (
        <button type="button" className="secondary match-continue" disabled={disabled}
          onClick={() => run("正在恢复对局…", () => useGameStore.getState().restoreMatch(match))}>
          <Play size={15} fill="currentColor" aria-hidden="true" />{finished ? "查看终局" : "继续游戏"}
        </button>
      )}
      <div className="match-history-tools">
        <button className="match-history-seed" type="button" aria-label={`复制种子 ${options.seed}`}
          title="复制种子" onClick={async () => setCopied(await copySeed(options.seed))}>
          <span>种子</span>
          <code>{options.seed}</code>
          {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
          <span aria-live="polite">{copied === undefined ? "" : copied ? "已复制" : "复制失败"}</span>
        </button>
        {!confirming && <>
          {match && <button type="button" disabled={disabled} onClick={() => download(match)}>
            <Download size={16} aria-hidden="true" />导出存档
          </button>}
          <button type="button" disabled={disabled} className="match-remove" onClick={() => confirm(true)}>
            <Trash2 size={15} aria-hidden="true" />删除
          </button>
        </>}
      </div>
      {confirming && (
        <div className="match-confirm">
          <span role="alert">{match ? "删除这局的进度和种子？" : "删除这条种子记录？"}此操作无法撤销。</span>
          <button autoFocus className="secondary" disabled={disabled} onClick={() => confirm(false)}>取消</button>
          <button className="secondary" data-danger="" disabled={disabled} onClick={() =>
            run("正在删除…", () => useGameStore.getState().deleteMatch(entry), "已删除。")}>确认删除</button>
        </div>
      )}
      {client && match && match.round > 1 && !confirming && (
        <details className="match-history-details" onToggle={event => {
          if (event.currentTarget.open) {
            void client.versions(match.id).then(list => setRounds(list.filter(n => n < match.round)), () => setRounds([]));
          }
        }}>
          <summary><ChevronDown size={16} aria-hidden="true" />回到先前回合</summary>
          <div className="match-revisions">
            <small>{!rounds ? "正在读取…" : rounds.length ? "从你在该回合开始下令前另开一局，保留原进度。" : "尚无先前回合。"}</small>
            {rounds?.map(round => <button key={round} type="button" className="secondary" disabled={disabled}
              onClick={() => run("正在恢复回合…", async () => {
                const raw = await client.read(match.id, round);
                return !!raw && useGameStore.getState().importSave(raw);
              })}>第 {round} 回合</button>)}
          </div>
        </details>
      )}
      {options.scenario === "free" && <FreeSettings options={options} />}
    </li>
  );
}

export default function MatchHistoryPanel({ onClose }: { onClose: () => void }) {
  const history = useGameStore(state => state.matchHistory);
  const matches = useGameStore(state => state.savedMatches);
  const hasGame = useGameStore(state => !!state.game);
  const busy = useGameStore(state => state.busy || !!state.playbackStep);
  const [working, setWorking] = useState(false);
  const [status, setStatus] = useState("");
  const [confirmId, setConfirmId] = useState<string>();
  const file = useRef<HTMLInputElement>(null);
  const unavailable = busy || working;
  const entries: Entry[] = [...matches, ...history.filter(h => !h.matchId)];

  async function run(message: string, task: () => Promise<boolean | null>, success = "") {
    if (unavailable) return;
    const { setNotice } = useGameStore.getState();
    setNotice("");
    setWorking(true);
    setStatus(message);
    try {
      const ok = await task();
      if (ok === null) { setStatus(""); return; }
      if (ok && useGameStore.getState().screen === "game") {
        onClose();
        return;
      }
      setStatus(ok ? success : useGameStore.getState().notice || "操作失败，请重试。");
      setNotice("");
      if (ok) setConfirmId(undefined);
    } catch {
      setStatus("无法读写存档，请检查文件大小和本机存储空间。");
    } finally {
      setWorking(false);
    }
  }

  return (
    <Modal title="对局历史" onClose={() => { if (!working) onClose(); }} menuSurface>
      <section className="match-history-save" aria-label="存档">
        <header className="match-history-actions">
          <strong>本机存档 <span>{matches.filter(m => !m.unsaved).length}</span></strong>
          {hasGame && (
            <button className="secondary" type="button" disabled={unavailable}
              onClick={() => run("正在保存…", useGameStore.getState().saveAndFlush, "当前对局已保存。")}>
              <Save size={16} aria-hidden="true" />保存
            </button>
          )}
          <button className="secondary" type="button" disabled={unavailable} onClick={() => {
            if (!client) { file.current?.click(); return; }
            run("正在导入存档…", async () => {
              const raw = await client.choose();
              return raw === null ? null : useGameStore.getState().importSave(raw);
            });
          }}>
            <Upload size={16} aria-hidden="true" />导入存档
          </button>
        </header>
        <input type="file" accept=".json,application/json" ref={file} hidden
          onChange={event => {
            const selected = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (!selected || unavailable) return;
            if (selected.size > MAX_SAVE_BYTES) return setStatus("存档上限 8 MB。");
            void run("正在导入存档…", async () => useGameStore.getState().importSave(await selected.text()));
          }} />
        <p className="match-history-status" role="status">{status || (client ? "每局保留最近六回合，回溯或导入会另建一局。" : "各局自动保存，导入存档会另建一局。")}</p>
      </section>
      {entries.length ? (
        <ol className="match-history-list" aria-label="最近对局">
          {entries.map((entry, index) => {
            const key = "id" in entry ? entry.id : `seed-${entry.startedAt}-${index}`;
            return <MatchRow entry={entry} key={key} latest={index === 0 && "id" in entry}
              disabled={unavailable} run={run} confirming={confirmId === key}
              confirm={value => setConfirmId(value ? key : undefined)} />;
          })}
        </ol>
      ) : <div className="empty-ledger">
        <BookOpen size={32} aria-hidden="true" /><strong>暂无对局记录</strong>
        <p>开局后会自动保存地图种子和进度，也可以导入其他设备的存档。</p>
      </div>}
    </Modal>
  );
}
