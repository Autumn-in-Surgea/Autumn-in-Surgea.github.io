import { useDeferredValue, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, BookOpen, Check, ChevronDown, Compass, Flag, Info, Scale, Shuffle, Zap } from "lucide-react";
import { getTerrainColor } from "../nations/terrainColors";
import {
  createGame, DEFAULT_OPTIONS, MAP_SIZE_CHOICES, NAVAL_UPGRADES, OPENING_PROFILES,
  UNITS, opponentLimit,
} from "../game";
import { NATIONS } from "../nations/registry";
import { distance, generateMap, isSettlementTerrain } from "../game/map/generate";
import { STORY_NATIONS, STORY_SIZE } from "../game/map/story";
import type { CivilizationId, GameOptions, MapSettings, Tile } from "../game/types";
import { useGameStore } from "../store/gameStore";
import { AnimatedNumber, useNumberMotion } from "./AnimatedNumber";
import { Modal } from "./Common";
import { ChoiceRow, StepRow, chooseAdjacent, OpeningNation } from "./OpeningControls";
import { NationEmblem } from "./NationEmblem";
import { StoryOpening } from "./StoryOpening";
import { difficultyOptions, mapLabels, scenarioLabels } from "./setupLabels";

const scenarioIcons = { fair: Scale, story: BookOpen, free: Compass };
const mapPresets = {
  dryland: [1, 4], lakes: [.76, 6], continents: [.57, 3.2], archipelago: [.32, 8], waterworld: [.08, 10],
};
const randomSeed = () => Math.random().toString(36).slice(2, 10);

const unitDefinitions = Object.values(UNITS);
const trainingTimes = unitDefinitions
  .filter(def => def.trainable || NAVAL_UPGRADES.some(type => type === def.id))
  .map(def => def.trainingRounds);
const shortest = Math.min(...trainingTimes), longest = Math.max(...trainingTimes);
const duration = shortest === longest ? shortest : `${shortest}–${longest}`;
const standardTraining = longest === 0 ? "即时训练" : `训练 ${duration} 回合`;
const standardUpkeep = unitDefinitions.some(def => def.upkeep > 0) ? "新兵次回合起付维护费" : "免维护费";

export default function NewGame({ onClose }: { onClose: () => void }) {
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
  // Switching to a story preview should not discard pending custom starts.
  const maps = useRef<Partial<Record<GameOptions["scenario"], Pick<GameOptions, "size" | "mapType" | "aiCount" | "mapSettings">>>>({});
  const [error, setError] = useState("");
  const [spawnIndex, setSpawnIndex] = useState(0);
  const difficultyNote = useRef<HTMLParagraphElement>(null);
  const chosenSpawn = options.mapSettings.customSpawns[spawnIndex];
  const geography = useRef<HTMLElement>(null);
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
  const { landRatio, forestRatio, mountainRatio, resourceDensity, villageDensity, noiseScale, spawnMode } = options.mapSettings;
  const previewOptions = useMemo<GameOptions>(() => ({
    ...DEFAULT_OPTIONS,
    scenario, civilization, size, mapType, aiCount,
    seed,
    mapSettings: {
      ...DEFAULT_OPTIONS.mapSettings,
      landRatio, forestRatio, mountainRatio, resourceDensity, villageDensity, noiseScale, spawnMode,
    },
  }), [scenario, civilization, size, mapType, seed, aiCount, landRatio, forestRatio, mountainRatio,
    resourceDensity, villageDensity, noiseScale, spawnMode]);
  // Use the actual opening so previews include capitals, developed cities, and deployed characters.
  const storyPreview = useMemo(() => story
    ? createGame({ ...previewOptions, mode: options.mode, quickMode, difficulty: options.difficulty })
    : null, [story, previewOptions, options.mode, options.difficulty, quickMode]);
  const displayedOptions = useDeferredValue(previewOptions);
  const preview = useMemo(() => {
    if (displayedOptions.scenario !== "free") return null;
    try {
      const map = generateMap(displayedOptions, { previewCustomSpawns: true });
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
      setError("出生点须距地图边缘至少 1 格。");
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
    maps.current[options.scenario] = { size, mapType, aiCount, mapSettings: options.mapSettings };
    const previous = maps.current[scenario];
    const next = scenario === "story" ? {
      size: STORY_SIZE, mapType: "continents" as const, aiCount: opponentLimit(scenario), mapSettings: DEFAULT_OPTIONS.mapSettings,
    } : previous ?? {
      size: story ? DEFAULT_OPTIONS.size : size, mapType, aiCount: Math.min(aiCount, opponentLimit(scenario)),
      mapSettings: mapType === DEFAULT_OPTIONS.mapType ? DEFAULT_OPTIONS.mapSettings :
        { ...DEFAULT_OPTIONS.mapSettings, landRatio: mapPresets[mapType][0], noiseScale: mapPresets[mapType][1] },
    };
    change({ scenario, ...next });
    setSpawnIndex(0);
  };
  const changeFaction = (index: number, field: "factionNames" | "startingProfiles", value: string) => {
    const list = Array.from({ length: aiCount + 1 }, (_, i) => i === index ? value : options[field][i] ?? "");
    change({ [field]: list });
  };
  const factionInputs = (index: number) => {
    const label = index === 0 ? "玩家" : `AI ${index}`;
    return (
      <div key={index} className="faction-row">
        <span>{label}</span>
        <input aria-label={(index ? label + " " : label) + "阵营名称"} placeholder="随机阵营名" maxLength={20}
          value={options.factionNames[index] || ""}
          onChange={e => changeFaction(index, "factionNames", e.target.value)} />
        <select aria-label={(index ? label + " " : label) + "开局"} value={options.startingProfiles[index] || "random"}
          onChange={e => changeFaction(index, "startingProfiles", e.target.value)}>
          <option value="random">随机开局</option>
          {OPENING_PROFILES.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </div>
    );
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
              <strong>{nation?.name || options.factionNames[0]?.trim() || "自定义"}</strong>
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
      <div className="setup-body new-setup" data-scenario={scenario}>
        <div className="scenario-tabs" role="group" data-step-row="" aria-label="游戏模式" onKeyDown={chooseAdjacent}>
          {(Object.keys(scenarioLabels) as GameOptions["scenario"][]).map(s => {
            const Icon = scenarioIcons[s];
            return (
              <button key={s} tabIndex={scenario === s ? 0 : -1} aria-pressed={options.scenario === s} onClick={() => switchScenario(s)}>
                <Icon size={18} aria-hidden="true" />
                {scenarioLabels[s]}
              </button>
            );
          })}
        </div>
        <section className="nation-picker" aria-label="选择国家">
          <div className={`civilization-grid${free ? " civilization-grid--free" : ""}`} role="group" data-step-row="" aria-label="国家" onKeyDown={chooseAdjacent}>
            {roster.map(c => (
              <button
                key={c.id}
                tabIndex={nation?.id === c.id ? 0 : -1}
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
                <NationEmblem nation={c} />
                <strong>{c.name}</strong>
                {nation?.id === c.id && <Check className="civ-check" size={15} aria-hidden="true" />}
              </button>
            ))}
            {free && (
              <button
                className={`civ-card ${!nation ? "selected" : ""}`}
                style={{ "--civ": "#8b7653" } as React.CSSProperties}
                tabIndex={nation ? -1 : 0}
                aria-pressed={!nation}
                onClick={() => {
                  setFreeCivilization("neutral");
                  setError("");
                }}
              >
                <span className="nation-emblem civ-emblem--custom"><Flag size={36} aria-hidden="true" /></span>
                <strong>自定义</strong>
                {!nation && <Check className="civ-check" size={15} aria-hidden="true" />}
              </button>
            )}
          </div>
          {storyPreview ? <StoryOpening game={storyPreview} /> : nation
            ? <OpeningNation nation={nation} options={options} />
            : <section className="custom-opening">
                <div className="custom-terrain">
                  {preview && (
                    <button type="button" aria-label="调整地图与出生点"
                      onClick={() => {
                        geography.current?.scrollIntoView({block:"start"});
                        geography.current?.focus({preventScroll:true});
                      }}>
                      <MapPreview tiles={preview.tiles} size={displayedOptions.size}
                        starts={manualSpawns && previewIsCurrent ? options.mapSettings.customSpawns : preview.starts} />
                      <span>调整地图 <ArrowRight size={14} /></span>
                    </button>
                  )}
                  <div>
                    <h3>自定义阵营</h3>
                    <p>留空随机取名。</p>
                  </div>
                </div>
                {factionInputs(0)}
              </section>}
        </section>
        <section className="opening-orders" aria-label="对局规则">
          {!story && <>
            <ChoiceRow label="地图大小" value={size} values={MAP_SIZE_CHOICES} render={n => n + " × " + n}
              select={size => {
                change({ size, mapSettings: { ...options.mapSettings, customSpawns: [] } });
                setSpawnIndex(0);
              }} />
            <StepRow label="地图类型" value={mapType} values={Object.keys(mapLabels) as GameOptions["mapType"][]}
              render={id => mapLabels[id]}
              select={mapType => {
                const [landRatio, noiseScale] = mapPresets[mapType];
                if (free) setSpawnIndex(0);
                change({ mapType, ...(free && {
                  mapSettings: { ...options.mapSettings, landRatio, noiseScale, customSpawns: [] },
                }) });
              }} />
            <StepRow label="AI 对手" value={aiCount}
              values={Array.from({length: opponentLimit(scenario)}, (_, i) => i + 1)}
              render={count => count + " 国"}
              select={aiCount => {
                change({ aiCount, mapSettings: {
                  ...options.mapSettings, customSpawns: options.mapSettings.customSpawns.slice(0, aiCount + 1),
                }});
                setSpawnIndex(0);
              }} />
          </>}
          <ChoiceRow label="胜利条件" value={options.mode} values={["conquest","score"] as const}
            render={mode => mode === "score" ? "完美 · 30 回合" : "统治"}
            select={mode => change({mode})} />
          <ChoiceRow label="AI 难度" value={options.difficulty} description="difficulty-description"
            values={Object.keys(difficultyOptions) as GameOptions["difficulty"][]}
            render={id => difficultyOptions[id].name}
            select={difficulty => {
              change({ difficulty });
              requestAnimationFrame(() => difficultyNote.current?.scrollIntoView({ block: "nearest" }));
            }} />
          <p ref={difficultyNote} className="difficulty-note" id="difficulty-description" role="status">
            <Info size={16} aria-hidden="true" />
            <span className="difficulty-rules">
              <span>{difficulty.description}</span>
              <span>{difficulty.bonus}</span>
              {"note" in difficulty && <span>{difficulty.note}</span>}
            </span>
          </p>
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
            <span>
              <strong id="quick-mode-label">快速模式</strong>
              <small id="quick-mode-duration">{quickMode ? "即时训练 · 免维护费" : `${standardTraining} · ${standardUpkeep}`}</small>
            </span>
            <i className={`toggle ${quickMode ? "on" : ""}`} aria-hidden="true" />
          </button>
          {!story && <div className="opening-seed">
            <label htmlFor="opening-seed">随机种子</label>
            <div className="seed-input">
              <input id="opening-seed" maxLength={64} value={options.seed}
                onChange={e => change({ seed: e.target.value })} />
              <button aria-label="生成随机种子" onClick={() => change({ seed: randomSeed() })}>
                <Shuffle size={17} />
              </button>
            </div>
          </div>}
        </section>
        {free && (
          <details className="faction-settings" open>
            <summary><Flag size={16} />自定义对手<ChevronDown size={16} aria-hidden="true" /></summary>
            <div className="faction-inputs">
              {Array.from({ length: aiCount }, (_, i) => factionInputs(i + 1))}
            </div>
          </details>
        )}
        {free && (
          <section className="setup-geography setup-geography-free" ref={geography} tabIndex={-1} aria-label="地图生成">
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
                    key={displayedOptions.size}
                    tiles={preview.tiles}
                    size={displayedOptions.size}
                    starts={manualSpawns && previewIsCurrent ? options.mapSettings.customSpawns : preview.starts}
                    editing={manualSpawns && previewIsCurrent ? spawnIndex : undefined}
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
  editing,
  onSelect,
}: {
  tiles: Tile[];
  size: number;
  starts: { x: number; y: number }[];
  editing?: number;
  onSelect?: (x: number, y: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [precise, setPrecise] = useState(false);
  const [cursor, setCursor] = useState<{ x: number; y: number; index: number }>();
  const editable = editing !== undefined;
  const center = Math.floor(size / 2);
  const selected = editable ? starts[editing] : undefined;
  const point = cursor && cursor.index === editing ? cursor : selected ?? { x: center, y: center };
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const w = 480 / size;
    ctx.clearRect(0, 0, 480, 480);
    for (const t of tiles) {
      ctx.fillStyle = getTerrainColor(t.terrainVariant, t.terrain);
      ctx.fillRect(t.x * w, t.y * w, Math.ceil(w), Math.ceil(w));
    }
    const radius = Math.max(13, w * 0.5);
    starts.forEach((p, i) => {
      if (!p) return;
      ctx.fillStyle = i === 0 ? "#9c3925" : "#163e3b";
      ctx.strokeStyle = "#fff9db";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(
        (p.x + 0.5) * w,
        (p.y + 0.5) * w,
        radius,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `bold ${Math.round(radius * (i < 10 ? 1.35 : 1))}px sans-serif`;
      ctx.fillText(i ? String(i) : "★", (p.x + 0.5) * w, (p.y + 0.5) * w);
    });
    if (editable && precise) {
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 5;
      ctx.strokeRect(point.x*w,point.y*w,w,w);
      ctx.strokeStyle = "#b63f1d";
      ctx.lineWidth = 2;
      ctx.strokeRect(point.x*w,point.y*w,w,w);
    }
  }, [tiles, size, starts, editable, precise, point.x, point.y]);
  return (
    <>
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
        setCursor(undefined);
        onSelect?.(x, y);
      }}
    />
    {editable && <details className="spawn-point" open={precise} onToggle={e => setPrecise(e.currentTarget.open)}>
      <summary>坐标微调</summary>
      {(["x", "y"] as const).map(axis =>
        <label key={axis}>
          {axis === "x" ? "横坐标" : "纵坐标"}
          <select aria-label={axis === "x" ? "横坐标" : "纵坐标"} value={point[axis]}
            onChange={e => setCursor({ ...point, index: editing, [axis]: Number(e.target.value) })}>
            {Array.from({length:size-2}, (_, i) => <option key={i} value={i+1}>{i+2}</option>)}
          </select>
        </label>)}
      <button className="secondary" type="button" onClick={() => onSelect?.(point.x, point.y)}>
        设为{editing ? " AI " + editing + " " : "玩家"}出生点
      </button>
    </details>}
    </>
  );
}
