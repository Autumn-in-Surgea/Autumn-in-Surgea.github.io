import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Download, Layers, Maximize, Redo2, Undo2, Upload } from "lucide-react";
import { BUILDINGS } from "../game/data/config";
import type { GameState } from "../game/types";
import {
  createEditorDraft, deserializeDraft, getBrushTiles, getEditorBuildingError, getEditorCityAt,
  moveEditorCity, paintEditorBuildings, paintEditorTerritory, paintEditorTiles, renameEditorCity,
  serializeDraft, setEditorCityLevel, setEditorCityOwner, setEditorCityRadius,
} from "../game/map/editorDraft";
import GameScene, { type GameSceneProps } from "../scene/GameScene";
import { MAX_SAVE_BYTES } from "../store/save";
import { buildingTool, MapEditorPanel, terrainNames, type EditorBrush, type Tool } from "./MapEditorPanel";
import "../styles/map-editor.css";
import "./map-editor-compact.css";

type EditorInput = NonNullable<GameSceneProps["editor"]>;
type Stroke =
  | { kind: "paint"; before: GameState; lastTile: number }
  | { kind: "city"; source: number };

const draftKey = "surgea.map-editor.v1";
const noOrders: string[] = [];
const ignoreBoardTap = () => {};
const defaultCity = (s: GameState) => s.cities.find(c => c.capitalOf === 0) ?? s.cities[0];

function loadDraft() {
  try {
    const raw = localStorage.getItem(draftKey);
    if (raw) return deserializeDraft(raw);
  } catch {
    // A damaged draft can still be replaced by a newly edited blueprint.
  }
  return createEditorDraft("story");
}

function sweptBrushTiles(size: number, from: number, to: number, radius: number) {
  const x = from % size, y = Math.floor(from / size);
  const dx = to % size - x, dy = Math.floor(to / size) - y;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  if (steps === 0) return getBrushTiles(size, to, radius);
  const painted = new Set<number>();
  for (let step = 0; step <= steps; step++) {
    const column = Math.round(x + dx * step / steps);
    const row = Math.round(y + dy * step / steps);
    for (const tile of getBrushTiles(size, row * size + column, radius)) painted.add(tile);
  }
  return [...painted];
}

const brushDefaults: EditorBrush = {
  terrain: "plain", radius: 0, extent: 1, district: "claim", construction: "place", building: "farm",
};

function brushHint(mode: Tool, brush: EditorBrush) {
  switch (mode) {
    case "pan": return "点选城市或辖区 · 拖动平移 · 滚轮或双指缩放";
    case "city": return "拖动城心迁址。辖区随迁，移出辖区的建筑将清除。";
    case "district": return brush.district === "radius" ? "调整半径，确认虚线范围后点「应用」" : "拖动涂刷 · 右键或双指平移";
    case "building": return "点按或拖动编辑 · 右键或双指平移";
    case "paint": return "拖动更改地形。与地形冲突的建筑、资源和道路将清除。";
  }
}

export default function MapEditor({ onClose }: { onClose: () => void }) {
  const [draft, setDraft] = useState(loadDraft);
  const current = useRef(draft);
  const gesture = useRef<Stroke | null>(null);
  const [mode, setMode] = useState<Tool>("pan");
  const [brush, setBrush] = useState<EditorBrush>(brushDefaults);
  const [hover, setHover] = useState<number | null>(null);
  const [cityId, setCityId] = useState(() => defaultCity(draft).id);
  const [focus, setFocus] = useState<EditorInput["focus"]>();
  const [resetKey, setResetKey] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [undo, setUndo] = useState<GameState[]>([]);
  const [redo, setRedo] = useState<GameState[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const city = draft.cities.find(c => c.id === cityId);
  const size = draft.options.size;
  const cities = useMemo(() => [...draft.cities].sort((a, b) =>
    a.name.localeCompare(b.name, "zh-Hans")), [draft.cities]);
  const radius = mode === "building" ? 0 : brush.radius;
  const radial = mode === "district" && brush.district === "radius";
  const projected = useMemo(() => radial && city?.owner != null
    ? setEditorCityRadius(draft, city.id, brush.extent) : undefined, [radial, draft, city, brush.extent]);
  const outline = projected?.cities.find(c => c.id === cityId)?.territory ?? city?.territory;

  const publish = useCallback((next: GameState) => {
    if (next === current.current) return;
    current.current = next;
    setDraft(next);
  }, []);

  const save = useCallback((next: GameState, message = "") => {
    try {
      localStorage.setItem(draftKey, serializeDraft(next));
      setFeedback(message);
    } catch {
      setFeedback("本机保存失败，请导出地图文件。");
    }
  }, []);

  const commit = useCallback((before: GameState, next: GameState, message?: string) => {
    if (before === next) return;
    publish(next);
    setUndo(entries => [...entries.slice(-29), before]);
    setRedo([]);
    save(next, message);
  }, [publish, save]);

  const cancel = useCallback(() => {
    const active = gesture.current;
    gesture.current = null;
    setHover(null);
    if (active?.kind === "paint") publish(active.before);
  }, [publish]);

  const selectCity = useCallback((id: string, locate = false) => {
    const target = current.current.cities.find(c => c.id === id);
    if (!target) return;
    setCityId(target.id);
    setFeedback("");
    if (locate) setFocus({ tile: target.y * size + target.x });
  }, [size]);

  const paint = useCallback((ids: number[]) => {
    const state = current.current;
    if (mode === "paint") publish(paintEditorTiles(state, ids, brush.terrain));
    if (mode === "district") publish(paintEditorTerritory(state, cityId, ids, brush.district === "claim"));
    if (mode === "building") publish(paintEditorBuildings(state, cityId, ids, buildingTool(brush)));
  }, [brush, cityId, mode, publish]);

  const onPointer = useCallback<EditorInput["onPointer"]>((phase, tileId) => {
    if (phase === "cancel") {
      cancel();
      return;
    }
    const state = current.current;
    if (mode === "pan" || radial) {
      if (phase === "end" && tileId !== null) {
        const hit = getEditorCityAt(state, tileId);
        if (hit) selectCity(hit.id);
      }
      return;
    }
    setHover(tileId);
    if (phase === "move" && !gesture.current) setFeedback("");
    if (phase === "start" && tileId !== null) {
      setFeedback("");
      const center = state.tiles[tileId].cityId;
      if (mode === "city") {
        const hit = getEditorCityAt(state, tileId);
        if (hit) selectCity(hit.id);
        if (center) gesture.current = { kind: "city", source: tileId };
        return;
      }
      if (mode !== "paint" && center && center !== cityId) {
        selectCity(center);
        setHover(null);
        return;
      }
      if (mode !== "paint" && state.cities.find(c => c.id === cityId)?.owner == null) {
        setFeedback("请先指定城市归属。");
        return;
      }
      gesture.current = { kind: "paint", before: state, lastTile: tileId };
      paint(getBrushTiles(size, tileId, radius));
      return;
    }
    const active = gesture.current;
    if (!active) return;
    if (active.kind === "paint") {
      if (tileId !== null && active.lastTile !== tileId) {
        paint(sweptBrushTiles(size, active.lastTile, tileId, radius));
        active.lastTile = tileId;
      }
      if (phase === "end") {
        gesture.current = null;
        const next = current.current;
        if (active.before !== next) {
          commit(active.before, next);
          setHover(null);
        } else if (mode === "building") {
          setFeedback(getEditorBuildingError(state, cityId, active.lastTile, buildingTool(brush)) ??
            "地块未变化。");
        } else if (mode === "district") setFeedback(brush.district === "claim"
          ? "划入时跳过城心、灯塔和本城辖地。" : "限本城辖地，城心保留。");
      }
      return;
    }
    if (phase === "end") {
      gesture.current = null;
      setHover(null);
      if (tileId === null || active.source === tileId) return;
      const next = moveEditorCity(state, active.source, tileId);
      if (next === state) setFeedback("请选择未被占用的陆地。");
      else commit(state, next, "城市已迁移，可撤销。");
    }
  }, [brush, cancel, cityId, commit, mode, paint, radial, radius, selectCity, size]);

  const hoverError = mode === "building" && hover !== null ?
    getEditorBuildingError(draft, cityId, hover, buildingTool(brush)) : null;
  const editor = useMemo<EditorInput>(() => ({
    mode: mode === "pan" || radial ? "pan" : mode === "city" ? "city" : "paint",
    onPointer, focus, outline: mode === "paint" ? undefined : outline,
    invalid: hoverError && hover !== null ? hover : undefined,
  }), [mode, radial, onPointer, focus, outline, hoverError, hover]);
  const highlights = useMemo(() => {
    if (mode === "building" && city) {
      const tool = buildingTool(brush);
      const sites = tool === "road" || tool === "removeRoad" || city.territory.length > 150 ? [] :
        city.territory.filter(id => !getEditorBuildingError(draft, city.id, id, tool) &&
          (tool === "removeBuilding" ? !!draft.tiles[id].building : draft.tiles[id].building !== tool));
      if (hover !== null && !sites.includes(hover)) sites.push(hover);
      return sites;
    }
    if (hover === null || radial) return [];
    if (mode === "city") return gesture.current?.kind === "city" ? [hover] : [];
    return getBrushTiles(size, hover, radius).filter(id => !draft.tiles[id].cityId && !draft.tiles[id].lighthouse &&
      (mode === "paint" || (city?.owner != null && (brush.district === "claim" || city.territory.includes(id)))));
  }, [brush, city, draft, hover, mode, radial, radius, size]);

  const restore = useCallback((direction: "undo" | "redo") => {
    const stack = direction === "undo" ? undo : redo;
    const next = stack.at(-1);
    if (!next) return;
    cancel();
    const before = current.current;
    if (direction === "undo") {
      setUndo(undo.slice(0, -1));
      setRedo([...redo, before]);
    } else {
      setRedo(redo.slice(0, -1));
      setUndo([...undo, before]);
    }
    publish(next);
    if (!next.cities.some(c => c.id === cityId)) setCityId(defaultCity(next).id);
    save(next, direction === "undo" ? "已撤销上一步。" : "已重做。");
  }, [cancel, cityId, publish, redo, save, undo]);

  function exportFile() {
    if (window.surgea) {
      void window.surgea.exportFile("surgea-story-map", serializeDraft(current.current))
        .catch(() => setFeedback("无法导出地图，请检查本机存储空间。"));
      return;
    }
    const url = URL.createObjectURL(new Blob([serializeDraft(current.current)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "surgea-story-map.json";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing) return;
      if (event.key === "Escape") {
        if (event.target instanceof HTMLElement && event.target.matches("input,select,textarea")) event.target.blur();
        else if (!event.repeat) onClose();
        return;
      }
      if (!(event.metaKey || event.ctrlKey) ||
        (event.target instanceof Element && event.target.closest("input,select,textarea"))) return;
      const key = event.key.toLowerCase();
      if (key !== "z" && key !== "y") return;
      event.preventDefault();
      restore(event.shiftKey || key === "y" ? "redo" : "undo");
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [restore, onClose]);

  function overview() {
    setFocus(undefined);
    setResetKey(value => value + 1);
  }

  function replaceDraft(next: GameState, title: string) {
    cancel();
    commit(current.current, next, `已载入${title}，可撤销。`);
    setCityId(defaultCity(next).id);
    setMode("pan");
    overview();
  }

  async function importFile(file?: File) {
    try {
      if (!file && !window.surgea) return fileInput.current?.click();
      if (file && file.size > MAX_SAVE_BYTES) throw new Error(`地图文件上限 ${MAX_SAVE_BYTES / 1_000_000} MB。`);
      const raw = file ? await file.text() : await window.surgea!.choose("map");
      if (raw !== null) replaceDraft(deserializeDraft(raw), "地图草稿");
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "地图无法载入。");
    }
  }

  function apply(next: GameState, message: string) {
    cancel();
    if (current.current !== next) commit(current.current, next, message);
    else setFeedback("设置未变化。");
  }

  const tile = hover === null ? undefined : draft.tiles[hover];
  const hint = tile && mode !== "city" ?
    [`(${tile.x}, ${tile.y})`, terrainNames[tile.terrain], getEditorCityAt(draft, tile.id)?.name,
      tile.building && BUILDINGS[tile.building].name, tile.road && "道路", hoverError].filter(Boolean).join(" · ") : "";
  return (
    <main className="map-editor" aria-label="地图编辑器">
      <header className="map-editor-header">
        <div className="map-editor-heading">
          <button type="button" className="map-editor-back" aria-label="返回主菜单" onClick={onClose}>
            <ArrowLeft aria-hidden size={20} />
          </button>
          <h1>地图编辑器</h1>
          <span className="map-editor-count">{size} × {size} · {draft.cities.length} 城</span>
        </div>
        <div className="map-editor-files">
          <label className="map-editor-template">
            <Layers size={17} aria-hidden />
            <select aria-label="载入底图" value="" onChange={e => {
              const template = e.target.value === "story" ? "story" : "preview";
              replaceDraft(createEditorDraft(template), template === "story" ? "故事版图" : "六城迁址方案");
            }}>
              <option value="" disabled>载入底图</option>
              <option value="story">故事版图</option>
              <option value="preview">六城迁址方案</option>
            </select>
          </label>
          <input ref={fileInput} type="file" accept=".json,application/json" hidden
            onChange={event => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) void importFile(file);
            }} />
          <button type="button" title="导入地图" aria-label="导入地图" onClick={() => void importFile()}>
            <Upload aria-hidden size={17} /><span>导入地图</span>
          </button>
          <button type="button" title="导出地图" aria-label="导出地图" onClick={exportFile}>
            <Download aria-hidden size={17} /><span>导出地图</span>
          </button>
        </div>
      </header>
      <div className="map-editor-board" data-tool={editor.mode}>
        <GameScene game={draft} preview editor={editor}
          selectedTile={mode !== "paint" && city ? city.y * size + city.x : null}
          selectedUnit={null} reachable={highlights} attackTargets={noOrders}
          onTileClick={ignoreBoardTap} resetKey={resetKey} reducedMotion showResourceHints={false} />
        <div className="map-editor-history">
          <button type="button" aria-label="撤销" title="撤销 (Ctrl + Z)" disabled={!undo.length} onClick={() => restore("undo")}><Undo2 aria-hidden size={19} /></button>
          <button type="button" aria-label="重做" title="重做 (Ctrl + Shift + Z)" disabled={!redo.length} onClick={() => restore("redo")}><Redo2 aria-hidden size={19} /></button>
          <button type="button" aria-label="全图" title="全图" onClick={overview}><Maximize aria-hidden size={18} /></button>
        </div>
        <p className="map-editor-feedback" role="status">{feedback || hint || brushHint(mode, brush)}</p>
      </div>
      <MapEditorPanel draft={draft} city={city} cities={cities} mode={mode} brush={brush} projected={projected}
        onTool={tool => { cancel(); setMode(tool); setFeedback(""); }}
        onBrush={patch => { cancel(); setBrush({ ...brush, ...patch }); setFeedback(""); }}
        onCity={id => selectCity(id, true)}
        onOwner={owner => apply(setEditorCityOwner(draft, cityId, owner), "归属已更新，可撤销。")}
        onLevel={level => apply(setEditorCityLevel(draft, cityId, level), "城市等级已更新。")}
        onRename={name => {
          const next = renameEditorCity(draft, cityId, name);
          if (next === draft) setFeedback("城名已占用，请换一个。");
          else apply(next, "城名已更新。");
        }}
        onRadius={() => projected && apply(projected, "辖区已更新，可撤销。")} />
      <footer className="map-editor-footer">草稿自动保存到本机 · 与对局存档分开</footer>
    </main>
  );
}
