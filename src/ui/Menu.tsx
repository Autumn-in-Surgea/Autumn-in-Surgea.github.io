import { getTerrainAssets } from "../nations/models";
import { useDeferredValue, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Compass,
  Play,
  History,
  MapPinned,
  Network,
  Wrench,
  X,
  Settings2,
  Info,
  Shuffle,
  Check,
  Flag,
  Zap,
} from "lucide-react";
import { GAME_EDITION, GAME_ICON_192, GAME_NAME_EN, GAME_NAME_ZH } from "../branding";
import {
  createGame, DEFAULT_OPTIONS, MAP_SIZE_CHOICES, OPENING_PROFILES,
  TECHNOLOGIES, UNITS, opponentLimit,
} from "../game";
import { NATIONS } from "../nations/registry";
import { AutumnMark } from "./AutumnMark";
import { distance, generateMap, isSettlementTerrain } from "../game/map/generate";
import { STORY_NATIONS, STORY_SIZE } from "../game/map/story";
import type { CivilizationId, GameOptions, MapSettings, Tile } from "../game/types";
import { hasSavedGame, useGameStore } from "../store/gameStore";
import { AnimatedNumber, useNumberMotion } from "./AnimatedNumber";
import { Modal } from "./Common";
import { StoryOpening } from "./StoryOpening";
import { TechEditor } from "./TechEditor";
import { PwaControls } from "../pwa/PwaControls";
import "../styles/title-screen.css";

export const mapLabels: Record<GameOptions["mapType"], string> = {
  dryland: "旱地",
  lakes: "湖泊",
  continents: "大陆",
  archipelago: "群岛",
  waterworld: "水世界",
};
export const scenarioLabels = {
  fair: "公平模式",
  story: "故事模式",
  free: "自由模式",
};
export const difficultyOptions = {
  easy: { name: "简单", description: "AI 优先争取眼前收益", bonus: "无额外加成" },
  normal: { name: "普通", description: "AI 兼顾长期发展与协同作战", bonus: "无额外加成" },
  hard: {
    name: "困难", description: "AI 沿用普通难度的策略",
    bonus: "第 2 回合起，AI 本国首都每回合 +1 星", note: "被围、遭渗透或失守时暂停加成",
  },
} satisfies Record<GameOptions["difficulty"], { name: string; description: string; bonus: string; note?: string }>;
const randomSeed = () => Math.random().toString(36).slice(2, 10);

export function MainMenu({
  onHistory,
  onEditor,
  onSettings,
  onAbout,
}: {
  onHistory: () => void;
  onEditor: () => void;
  onSettings: () => void;
  onAbout: () => void;
}) {
  const [setup, setSetup] = useState(false);
  const tools = useRef<HTMLDialogElement>(null);
  const [techEditor, setTechEditor] = useState(false);
  const { game, load, resume, busy, save } = useGameStore();
  return (
    <>
      <main className="menu-shell">
        <div className="falling-leaves" aria-hidden="true"><i/><i/><i/><i/><i/></div>
        <section className="menu-copy" aria-labelledby="game-title">
          <h1 id="game-title">
            {GAME_NAME_ZH}<AutumnMark className="harbour-seal" />
            <span lang="en">{GAME_NAME_EN}</span>
          </h1>
          <nav className="menu-actions" aria-label="主菜单">
            <button
              className="menu-start"
              onClick={() => setSetup(true)}
            >
              <Compass aria-hidden="true" size={24} />
              <span>开始新游戏</span>
              <ArrowRight aria-hidden="true" size={21} />
            </button>
            <button
              className="menu-resume"
              disabled={!game && !hasSavedGame()}
              onClick={() => (game ? resume() : load())}
            >
              <Play aria-hidden="true" size={21} />
              <span>继续游戏</span>
            </button>
            <button onClick={onHistory}>
              <History aria-hidden="true" size={21} />
              <span>对局历史</span>
            </button>
            <button onClick={() => tools.current?.showModal()} aria-haspopup="dialog">
              <Wrench aria-hidden="true" size={21} />
              <span>工具</span>
            </button>
            <button onClick={onSettings}>
              <Settings2 aria-hidden="true" size={21} />
              <span>设置</span>
            </button>
            <button onClick={onAbout}>
              <Info aria-hidden="true" size={21} />
              <span>关于</span>
            </button>
          </nav>
        </section>
        <footer className="menu-footer">
          <PwaControls canUpdate={!busy} beforeUpdate={save} />
          <span className="edition">{GAME_EDITION}</span>
        </footer>
      </main>
      <dialog className="menu-tools" ref={tools} aria-label="工具"
        onClick={event => { if (event.target === event.currentTarget) tools.current?.close(); }}>
        <div>
          <header>
            <h2>工具</h2>
            <button type="button" aria-label="关闭工具" onClick={() => tools.current?.close()}><X size={20} /></button>
          </header>
          <button type="button" onClick={() => { tools.current?.close(); onEditor(); }}>
            <MapPinned size={21} />地图编辑器<ArrowRight size={18} />
          </button>
          <button type="button" onClick={() => { tools.current?.close(); setTechEditor(true); }}>
            <Network size={21} />科技树编辑器<ArrowRight size={18} />
          </button>
        </div>
      </dialog>
      {techEditor && <TechEditor onClose={() => setTechEditor(false)} />}
      {setup && <NewGame onClose={() => setSetup(false)} />}
    </>
  );
}

function NewGame({ onClose }: { onClose: () => void }) {
  const start = useGameStore((s) => s.start);
  const [openingSeed] = useState(randomSeed);
  const [options, setOptions] = useState<GameOptions>(() => ({
    ...DEFAULT_OPTIONS,
    seed: openingSeed,
    factionNames: [],
    startingProfiles: [],
    mapSettings: { ...DEFAULT_OPTIONS.mapSettings, customSpawns: [] },
  }));
  const [freeCivilization, setFreeCivilization] = useState<CivilizationId>("neutral");
  const [randomMapSize, setRandomMapSize] = useState(DEFAULT_OPTIONS.size);
  const [error, setError] = useState("");
  const [spawnIndex, setSpawnIndex] = useState(0);
  const difficultyNote = useRef<HTMLParagraphElement>(null);
  const sizeControl = useNumberMotion<HTMLSelectElement>(options.size);
  const countControl = useNumberMotion<HTMLSelectElement>(options.aiCount);
  const chosenSpawn = options.mapSettings.customSpawns[spawnIndex];
  const spawnControl = useNumberMotion<HTMLSelectElement>(
    chosenSpawn ? chosenSpawn.y * options.size + chosenSpawn.x + 1 : -spawnIndex,
  );
  const story = options.scenario === "story",
    free = options.scenario === "free";
  const quickMode = options.quickMode !== false;
  const difficulty = difficultyOptions[options.difficulty];
  const roster = story ? STORY_NATIONS : NATIONS;
  const civilization = free ? freeCivilization : options.civilization;
  const nation = free && civilization === "neutral" ? undefined :
    roster.find(item => item.id === civilization) ?? roster[0];
  const manualSpawns = free && options.mapSettings.spawnMode === "custom";
  const change = (patch: Partial<GameOptions>) => {
    setError("");
    setOptions((o) => ({ ...o, ...patch }));
  };
  const mapChange = (patch: Partial<MapSettings>) => {
    setError("");
    setOptions((o) => ({ ...o, mapSettings: { ...o.mapSettings, ...patch } }));
  };
  const { scenario, size, mapType, aiCount } = options;
  const seed = options.seed.trim() || openingSeed;
  const previewSpawnMode = options.mapSettings.spawnMode === "random" ? "random" : "balanced";
  const { landRatio, forestRatio, mountainRatio, resourceDensity, villageDensity, noiseScale } = options.mapSettings;
  const previewOptions = useMemo<GameOptions>(() => ({
    ...DEFAULT_OPTIONS,
    scenario, civilization, size, mapType, aiCount,
    seed,
    mapSettings: {
      ...DEFAULT_OPTIONS.mapSettings,
      landRatio, forestRatio, mountainRatio, resourceDensity, villageDensity, noiseScale,
      spawnMode: previewSpawnMode,
    },
  }), [scenario, civilization, size, mapType, seed, aiCount, landRatio, forestRatio, mountainRatio,
    resourceDensity, villageDensity, noiseScale, previewSpawnMode]);
  // Use the actual opening so previews include capitals, developed cities, and deployed characters.
  const storyPreview = useMemo(() => story ? createGame(previewOptions) : null, [story, previewOptions]);
  const displayedOptions = useDeferredValue(previewOptions);
  const preview = useMemo(() => {
    if (displayedOptions.scenario !== "free") return null;
    try {
      const map = generateMap(displayedOptions);
      return {
        tiles: map.tiles,
        starts: map.starts.map(id => map.tiles[id]),
      };
    } catch {
      return null;
    }
  }, [displayedOptions]);
  const previewIsCurrent = displayedOptions === previewOptions;
  const setSpawn = (x: number, y: number) => {
    if (x <= 0 || y <= 0 || x >= size - 1 || y >= size - 1) {
      setError("出生点不能在地图边缘。");
      return;
    }
    const tile = preview?.tiles[y * size + x];
    if (!tile || !isSettlementTerrain(tile)) {
      setError("出生点须在平原或森林。");
      return;
    }
    const spawns = options.mapSettings.customSpawns.slice();
    if (spawns.some((point, index) => point && index !== spawnIndex && distance(point, tile) < 3)) {
      setError("出生点至少相距 3 格。");
      return;
    }
    spawns[spawnIndex] = { x, y };
    mapChange({ customSpawns: spawns });
    setSpawnIndex((i) => Math.min(options.aiCount, i + 1));
  };
  const switchScenario = (scenario: GameOptions["scenario"]) => {
    if (scenario === options.scenario) return;
    change({
      scenario,
      size: scenario === "story" ? STORY_SIZE : randomMapSize,
      aiCount: scenario === "story" ? opponentLimit(scenario) : Math.min(options.aiCount, opponentLimit(scenario)),
      mapType: scenario === "story" ? "continents" : options.mapType,
      mapSettings: {
        ...options.mapSettings,
        customSpawns: [],
        spawnMode: "balanced",
      },
    });
    setSpawnIndex(0);
  };
  return (
    <Modal
      title="新游戏"
      onClose={onClose}
      wide
      menuSurface
      footer={
        <>
          {error && (
            <p role="alert" className="setup-error">
              {error}
            </p>
          )}
          <div className="setup-footer">
            <span>
              {options.mode === "conquest" ? "消灭所有对手" : "30 回合后比总分"}
            </span>
            <button
              className="primary"
              onClick={() => {
                try {
                  start({
                    ...options,
                    civilization: nation?.id ?? "neutral",
                    seed,
                    maxRounds: 30,
                  });
                  onClose();
                } catch (e) {
                  setError(e instanceof Error ? e.message : "无法生成地图");
                }
              }}
            >
              开始游戏
              <ArrowRight size={18} />
            </button>
          </div>
        </>
      }
    >
      <div className="setup-body new-setup">
        <div className="scenario-tabs" role="group" aria-label="游戏模式">
          {(Object.keys(scenarioLabels) as GameOptions["scenario"][]).map(
            (s) => (
              <button
                key={s}
                className={options.scenario === s ? "selected" : ""}
                aria-pressed={options.scenario === s}
                onClick={() => switchScenario(s)}
              >
                {scenarioLabels[s]}
              </button>
            ),
          )}
        </div>
        <section className="nation-picker" aria-label="选择国家">
          <div className={`civilization-grid${free ? " civilization-grid--free" : ""}`} role="group" aria-label="国家">
            {roster.map(c => (
              <button
                key={c.id}
                className={`civ-card ${nation?.id === c.id ? "selected" : ""}`}
                style={{ "--civ": c.color } as React.CSSProperties}
                aria-pressed={nation?.id === c.id}
                onClick={() => {
                  if (free) {
                    setFreeCivilization(c.id);
                    setError("");
                  } else {
                    change({ civilization: c.id });
                  }
                }}
              >
                <img className="nation-portrait" src={c.images.portrait} alt="" draggable={false} />
                <strong>{c.name}</strong>
                <small lang="en">{c.english}</small>
                {nation?.id === c.id && <Check className="civ-check" size={15} aria-hidden="true" />}
              </button>
            ))}
            {free && (
              <button
                className={`civ-card ${!nation ? "selected" : ""}`}
                style={{ "--civ": "#8b7653" } as React.CSSProperties}
                aria-pressed={!nation}
                onClick={() => {
                  setFreeCivilization("neutral");
                  setError("");
                }}
              >
                <span className="nation-portrait civ-emblem--custom"><Flag size={36} aria-hidden="true" /></span>
                <strong>自定义</strong>
                {!nation && <Check className="civ-check" size={15} aria-hidden="true" />}
              </button>
            )}
          </div>
          {storyPreview ? <StoryOpening game={storyPreview} /> : nation && (
            <dl className="nation-opening" aria-label="开局配置">
              <div>
                <dt><img src={nation.images.emblem} width="30" height="30" alt="" />科技</dt>
                <dd>{nation.opening.technologies.map(id => TECHNOLOGIES.find(tech => tech.id === id)?.name ?? id).join("、") || "无"}</dd>
              </div>
              <div><dt>单位</dt><dd>{UNITS[nation.opening.unit].name}</dd></div>
              <div><dt>首都</dt><dd>{nation.capital} · <AnimatedNumber value={nation.opening.cityLevel} /> 级</dd></div>
              <div><dt>星星</dt><dd><AnimatedNumber value={nation.opening.stars} /></dd></div>
            </dl>
          )}
        </section>
        <div className="setup-grid" data-story={story}>
          <label hidden={story}>
            <span>地图大小</span>
            <select
              ref={sizeControl}
              className="number-motion-control"
              aria-label="地图大小"
              disabled={story}
              value={options.size}
              onChange={(e) => {
                const size = Number(e.target.value);
                setRandomMapSize(size);
                change({ size });
                mapChange({ customSpawns: [] });
                setSpawnIndex(0);
              }}
            >
              {MAP_SIZE_CHOICES.map((n) => (
                <option key={n} value={n}>
                  {n} × {n}
                </option>
              ))}
            </select>
          </label>
          <label hidden={story}>
            <span>地图类型</span>
            <select
              aria-label="地图类型"
              disabled={story}
              value={options.mapType}
              onChange={(e) => {
                const mapType = e.target.value as GameOptions["mapType"];
                const preset = {
                  dryland: [1, 4],
                  lakes: [0.76, 6],
                  continents: [0.57, 3.2],
                  archipelago: [0.32, 8],
                  waterworld: [0.08, 10],
                }[mapType];
                if (free) setSpawnIndex(0);
                change({
                  mapType,
                  ...(free
                    ? {
                        mapSettings: {
                          ...options.mapSettings,
                          landRatio: preset[0],
                          noiseScale: preset[1],
                          customSpawns: [],
                        },
                      }
                    : {}),
                });
              }}
            >
              {Object.entries(mapLabels).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label hidden={story}>
            <span>AI 对手</span>
            <select
              ref={countControl}
              className="number-motion-control"
              aria-label="AI 对手"
              disabled={story}
              value={options.aiCount}
              onChange={(e) => {
                const aiCount = Number(e.target.value);
                change({
                  aiCount,
                  mapSettings: {
                    ...options.mapSettings,
                    customSpawns: options.mapSettings.customSpawns.slice(
                      0,
                      aiCount + 1,
                    ),
                  },
                });
                setSpawnIndex(0);
              }}
            >
              {Array.from({ length: opponentLimit(options.scenario) }, (_, i) => i + 1).map((n) => (
                <option value={n} key={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>AI 难度</span>
            <select
              aria-label="AI 难度"
              aria-describedby="difficulty-description"
              value={options.difficulty}
              onChange={e => {
                change({ difficulty: e.target.value as GameOptions["difficulty"] });
                // On short screens the longer subsidy text can fall below the footer.
                requestAnimationFrame(() => difficultyNote.current?.scrollIntoView({ block: "nearest" }));
              }}
            >
              {Object.entries(difficultyOptions).map(([id, level]) => (
                <option key={id} value={id}>{level.name}</option>
              ))}
            </select>
          </label>
          <label>
            <span>胜利条件</span>
            <select
              value={options.mode}
              onChange={(e) =>
                change({ mode: e.target.value as GameOptions["mode"] })
              }
            >
              <option value="conquest">统治</option>
              <option value="score">完美 · 30 回合</option>
            </select>
          </label>
          <label hidden={story}>
            <span>随机种子</span>
            <div className="seed-input">
              <input
                aria-label="随机种子"
                disabled={story}
                maxLength={64}
                value={options.seed}
                onChange={(e) => change({ seed: e.target.value })}
              />
              <button
                disabled={story}
                aria-label="生成随机种子"
                onClick={() => change({ seed: randomSeed() })}
              >
                <Shuffle size={16} />
              </button>
            </div>
          </label>
          <p ref={difficultyNote} className="difficulty-note" id="difficulty-description" role="status">
            <Info size={16} aria-hidden="true" />
            <span className="difficulty-rules">
              <span>{difficulty.description}</span>
              <span>{difficulty.bonus}</span>
              {"note" in difficulty && <span>{difficulty.note}</span>}
            </span>
          </p>
        </div>
        <fieldset className="setup-rules">
          <legend>游戏规则</legend>
          <button
            className="setting-row"
            type="button"
            role="switch"
            aria-labelledby="quick-mode-label"
            aria-describedby="quick-mode-duration"
            aria-checked={quickMode}
            onClick={() => change({ quickMode: !quickMode })}
          >
            <Zap size={20} aria-hidden="true" />
            <span><strong id="quick-mode-label">快速模式</strong></span>
            <small id="quick-mode-duration">{quickMode ? "即时训练 · 免维护费" : "分级训练 · 扣维护费"}</small>
            <i className={`toggle ${quickMode ? "on" : ""}`} aria-hidden="true" />
          </button>
        </fieldset>
        {free && (
          <details className="faction-settings" open>
            <summary>
              <Flag size={16} />
              自定义阵营
            </summary>
            <div className="faction-inputs">
              {Array.from({ length: options.aiCount + 1 }, (_, i) => i).slice(nation ? 1 : 0).map((i) => (
                <label key={i}>
                  <span>{i === 0 ? "玩家" : `AI ${i}`}</span>
                  <input
                    aria-label={i === 0 ? "玩家阵营名称" : `AI ${i} 阵营名称`}
                    placeholder="随机"
                    maxLength={20}
                    value={options.factionNames[i] || ""}
                    onChange={(e) => {
                      const names = Array.from(
                        { length: options.aiCount + 1 },
                        (_, j) => options.factionNames[j] || "",
                      );
                      names[i] = e.target.value;
                      change({ factionNames: names });
                    }}
                  />
                  <select
                    aria-label={i === 0 ? "玩家开局" : `AI ${i} 开局`}
                    value={options.startingProfiles[i] || "random"}
                    onChange={(e) => {
                      const profiles = Array.from(
                        { length: options.aiCount + 1 },
                        (_, j) => options.startingProfiles[j] || "random",
                      );
                      profiles[i] = e.target.value;
                      change({ startingProfiles: profiles });
                    }}
                  >
                    <option value="random">随机开局</option>
                    {OPENING_PROFILES.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </details>
        )}
        {free && (
          <section className="setup-geography setup-geography-free">
            <h3>地图生成</h3>
            <div className="setup-geography-body">
              <div className="generation-settings">
                  {(
                    [
                      ["landRatio", "陆地比例", 0.05, 1, 0.01],
                      ["forestRatio", "森林比例", 0, 0.8, 0.01],
                      ["mountainRatio", "山地比例", 0, 0.4, 0.02],
                      ["resourceDensity", "非矿资源密度", 0.1, 0.9, 0.05],
                      ["villageDensity", "村庄密度", 0.015, 0.08, 0.005],
                      ["noiseScale", "噪声频率", 2, 12, 0.1],
                    ] as const
                  ).map(([key, label, min, max, step]) => (
                    <label key={key}>
                      <span>
                        {label}
                        <b>
                          <AnimatedNumber
                            value={key === "noiseScale" ? options.mapSettings[key] : Math.round(options.mapSettings[key] * 1000) / 10}
                            suffix={key === "noiseScale" ? undefined : "%"}
                          />
                        </b>
                      </span>
                      <input
                        aria-label={label}
                        type="range"
                        min={min}
                        max={max}
                        step={step}
                        value={options.mapSettings[key]}
                        onChange={(e) =>
                          mapChange({ [key]: Number(e.target.value) })
                        }
                      />
                    </label>
                  ))}
                  <label className="spawn-mode">
                    <span>出生点</span>
                    <select
                      aria-label="出生点"
                      value={options.mapSettings.spawnMode}
                      onChange={(e) =>
                        mapChange({
                          spawnMode: e.target.value as MapSettings["spawnMode"],
                        })
                      }
                    >
                      <option value="balanced">均匀分布</option>
                      <option value="random">随机</option>
                      <option value="custom">手动设置</option>
                    </select>
                  </label>
              </div>
              {preview && (
                <div className="setup-map-column">
                  {manualSpawns && (
                    <div className="spawn-editor">
                      <label>
                        设置出生点
                        <select
                          ref={spawnControl}
                          className="number-motion-control"
                          aria-label="选择出生玩家"
                          value={spawnIndex}
                          onChange={(e) => setSpawnIndex(Number(e.target.value))}
                        >
                          {Array.from({ length: options.aiCount + 1 }, (_, i) => (
                            <option value={i} key={i}>
                              {i === 0 ? "玩家" : `AI ${i}`}{" "}
                              {options.mapSettings.customSpawns[i]
                                ? `(${options.mapSettings.customSpawns[i].x + 1}, ${options.mapSettings.customSpawns[i].y + 1})`
                                : "未设置"}
                            </option>
                          ))}
                        </select>
                      </label>
                      <p>点选平原或森林，间距至少 3 格。</p>
                    </div>
                  )}
                  <MapPreview
                    tiles={preview.tiles}
                    size={displayedOptions.size}
                    starts={manualSpawns && previewIsCurrent ? options.mapSettings.customSpawns : preview.starts}
                    editable={manualSpawns && previewIsCurrent}
                    onSelect={setSpawn}
                  />
                  <span className="setup-map-label">
                    {mapLabels[displayedOptions.mapType]} ·{" "}
                    <AnimatedNumber value={displayedOptions.size} /> × <AnimatedNumber value={displayedOptions.size} />
                  </span>
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </Modal>
  );
}

function MapPreview({
  tiles,
  size,
  starts,
  editable,
  onSelect,
}: {
  tiles: Tile[];
  size: number;
  starts: { x: number; y: number }[];
  editable: boolean;
  onSelect: (x: number, y: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const w = 480 / size;
    ctx.clearRect(0, 0, 480, 480);
    for (const t of tiles) {
      ctx.fillStyle = getTerrainAssets(t.terrainVariant).shells[t.terrain].color;
      ctx.fillRect(t.x * w, t.y * w, Math.ceil(w), Math.ceil(w));
    }
    starts.forEach((p, i) => {
      if (!p) return;
      ctx.fillStyle = i === 0 ? "#f7f0ce" : "#343b37";
      ctx.beginPath();
      ctx.arc(
        (p.x + 0.5) * w,
        (p.y + 0.5) * w,
        Math.max(7, w * 0.48),
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.fillStyle = i === 0 ? "#343b37" : "#fff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "bold 11px sans-serif";
      ctx.fillText(String(i + 1), (p.x + 0.5) * w, (p.y + 0.5) * w);
    });
  }, [tiles, size, starts]);
  return (
    <canvas
      className={`setup-map ${editable ? "editable" : ""}`}
      ref={ref}
      width={480}
      height={480}
      aria-label={editable ? "点击地图设置出生点" : "地图预览"}
      onClick={(e) => {
        if (!editable) return;
        const canvas = e.currentTarget;
        const rect = canvas.getBoundingClientRect();
        const x = Math.floor((e.clientX - rect.left - canvas.clientLeft) * size / canvas.clientWidth);
        const y = Math.floor((e.clientY - rect.top - canvas.clientTop) * size / canvas.clientHeight);
        onSelect(x, y);
      }}
    />
  );
}

export function About({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="关于" onClose={onClose} menuSurface>
      <div className="about-body">
        <img className="about-mark" src={`${import.meta.env.BASE_URL}${GAME_ICON_192}`} width={82} height={82} alt="" />
        <h3>
          {GAME_NAME_ZH} · <span lang="en">{GAME_NAME_EN}</span>
        </h3>
        <p className="about-genre">单机回合制策略游戏原型 · 支持离线游玩</p>
        <dl className="about-modes" aria-label="游戏模式">
          <div><dt>公平模式</dt><dd>五国任选其一，在标准地图上开局。</dd></div>
          <div><dt>故事模式</dt><dd>接手西陆五国之一，调遣人物、完成任务，应对潮汐事件。</dd></div>
          <div><dt>自由模式</dt><dd>自定阵营、地图参数和出生点。</dd></div>
        </dl>
        <p>
          科技、单位、城建与战斗规则参考 <span lang="en">The Battle of Polytopia</span> 的公开资料。
          本作的代码、界面和模型均为独立制作，非官方作品。
        </p>
        <a
          href="https://wiki.polytopia.com/wiki/technology"
          target="_blank"
          rel="noreferrer"
        >
          规则参考 · Polytopia Wiki
        </a>
      </div>
    </Modal>
  );
}
