import { useState } from "react";
import {
  Brush, Building2, ClipboardPen, Eraser, Hand, Landmark, LocateFixed, MapPin, Minus,
  Move, Paintbrush, Plus, Route, Scan, SquareDashed, Trash2, Unlink,
} from "lucide-react";
import { BUILDINGS } from "../game/data/config";
import type { BuildingId, City, GameState, Terrain } from "../game/types";
import type { EditorBuildingTool } from "../game/map/editorDraft";
import { representativeTerrain } from "../nations/models";
import { getNation } from "../nations/registry";
import { OrderArt } from "./OrderArt";
import { NationEmblem } from "./NationEmblem";

const tools = [
  { mode: "pan", label: "平移", Icon: Hand },
  { mode: "city", label: "城市", Icon: Move },
  { mode: "district", label: "辖区", Icon: SquareDashed },
  { mode: "building", label: "建筑", Icon: Building2 },
  { mode: "paint", label: "地形", Icon: Paintbrush },
] as const;
const districtTools = [
  { value: "claim", label: "划入", Icon: Brush },
  { value: "release", label: "擦除", Icon: Eraser },
  { value: "radius", label: "按半径", Icon: Scan },
] as const;
const buildingTools = [
  { value: "place", label: "放置", Icon: Landmark },
  { value: "removeBuilding", label: "拆除", Icon: Trash2 },
  { value: "road", label: "修路", Icon: Route },
  { value: "removeRoad", label: "拆路", Icon: Unlink },
] as const;
export const terrainNames: Record<Terrain, string> = {
  plain: "平原", forest: "森林", mountain: "山地", shallow: "浅水", deep: "深海",
};
const buildingChoices = Object.values(BUILDINGS);
export type Tool = typeof tools[number]["mode"];
export type DistrictTool = typeof districtTools[number]["value"];
type Construction = typeof buildingTools[number]["value"];
export interface EditorBrush {
  terrain: Terrain;
  radius: number;
  district: DistrictTool;
  extent: number;
  building: BuildingId;
  construction: Construction;
}
export const buildingTool = (brush: EditorBrush): EditorBuildingTool =>
  brush.construction === "place" ? brush.building : brush.construction;

function Magnitude({ label, value, min, max, update }: {
  label: string; value: number; min: number; max: number; update: (value: number) => void;
}) {
  return (
    <div className="editor-number">
      <button type="button" aria-label={`减小${label}`} disabled={value <= min} onClick={() => update(value - 1)}><Minus size={15} /></button>
      <input key={value} aria-label={label} type="number" inputMode="numeric" min={min} max={max}
        defaultValue={value} onKeyDown={event => {
          if (event.key === "Enter") event.currentTarget.blur();
          if (event.key === "Escape") {
            event.currentTarget.value = String(value);
            event.currentTarget.blur();
          }
        }}
        onBlur={event => {
          const n = event.currentTarget.valueAsNumber;
          const clamped = Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : value;
          event.currentTarget.value = String(clamped);
          if (clamped !== value) update(clamped);
        }} />
      <button type="button" aria-label={`增大${label}`} disabled={value >= max} onClick={() => update(value + 1)}><Plus size={15} /></button>
    </div>
  );
}

function Rename({ city, rename }: { city: City; rename: (name: string) => void }) {
  const [name, setName] = useState(city.name);
  return (
    <form className="editor-rename" onSubmit={event => { event.preventDefault(); rename(name.trim()); }}>
      <input aria-label="城市名称" maxLength={20} placeholder="城市名称" value={name} onChange={event => setName(event.target.value)} />
      <button type="submit" disabled={!name.trim() || name.trim() === city.name}>
        <ClipboardPen aria-hidden size={16} />改名
      </button>
    </form>
  );
}

interface PanelProps {
  draft: GameState;
  city?: City;
  mode: Tool;
  brush: EditorBrush;
  cities: City[];
  projected?: GameState;
  onTool: (mode: Tool) => void;
  onBrush: (patch: Partial<EditorBrush>) => void;
  onCity: (id: string) => void;
  onOwner: (owner: number | null) => void;
  onLevel: (level: number) => void;
  onRename: (name: string) => void;
  onRadius: () => void;
}

export function MapEditorPanel({
  draft, city, mode, brush, cities, projected,
  onTool, onBrush, onCity, onOwner, onLevel, onRename, onRadius,
}: PanelProps) {
  const owner = city?.owner == null ? null : draft.players[city.owner];
  const nation = owner && getNation(owner.civilization);
  const stats = city?.territory ?? [];
  const preview = projected?.cities.find(c => c.id === city?.id);
  const shortcut = (mode === "building" || mode === "district") && !owner;
  const current = BUILDINGS[brush.building];
  const buildings = stats.filter(i => draft.tiles[i].building).length;
  return (
    <aside className="map-editor-panel" aria-label="编辑工具">
      <div className="map-editor-toolbar" role="toolbar" aria-label="地图工具">
        {tools.map(({ mode: tool, label, Icon }) => (
          <button type="button" key={tool} aria-pressed={mode === tool} onClick={() => onTool(tool)}>
            <Icon aria-hidden size={20} />{label}
          </button>
        ))}
      </div>
      <div className="editor-inspector">
        {mode !== "paint" && <>
          <div className="editor-city-picker">
            {nation ? <NationEmblem nation={nation} /> : <MapPin size={26} aria-hidden />}
            <select aria-label="选择城市" value={city?.id ?? ""} onChange={event => onCity(event.target.value)}>
              {!city && <option value="">选择城市</option>}
              {cities.map(c => <option key={c.id} value={c.id}>
                {c.name} · {c.owner === null ? "中立" : draft.players[c.owner].name} · {c.level} 级
              </option>)}
            </select>
            <button type="button" title="定位城市" aria-label="定位城市" disabled={!city} onClick={() => city && onCity(city.id)}>
              <LocateFixed size={19} aria-hidden /><span>定位</span>
            </button>
          </div>
          {city && <div className="editor-city-stats">
            <span>{city.capitalOf !== null && "首都 · "}({city.x}, {city.y})</span>
            <span>辖区 {stats.length} 格</span>
            <span>建筑 {buildings}</span>
            <span>道路 {stats.filter(i => draft.tiles[i].road).length}</span>
          </div>}
        </>}
        {city && (mode === "city" || mode === "pan" || shortcut) && (
          <>
            <div className="editor-fields">
              <label>归属
                <select aria-label="城市归属" value={city.owner ?? ""}
                  onChange={e => onOwner(e.target.value === "" ? null : Number(e.target.value))}>
                  <option value="">中立</option>
                  {draft.players.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
              <div>城级<Magnitude key={city.id} label="城市等级" value={city.level} min={1} max={99} update={onLevel} /></div>
            </div>
            {!shortcut && <Rename key={city.id + city.name} city={city} rename={onRename} />}
            <p className="editor-description">{shortcut ? "请先指定城市归属。" : "改为中立将清除辖区和建筑，保留道路。可撤销。"}</p>
          </>
        )}
        {city && !shortcut && mode === "district" && <>
          <div className="editor-segment" role="group" aria-label="辖区工具">
            {districtTools.map(({ value, label, Icon }) => (
              <button key={value} type="button" aria-pressed={brush.district === value}
                onClick={() => onBrush({ district: value })}><Icon size={16} aria-hidden />{label}</button>
            ))}
          </div>
          {preview && brush.district === "radius" ? <>
            <div className="editor-radius">
              <span>半径</span>
              <Magnitude label="辖区半径" value={brush.extent} min={0} max={draft.options.size - 1}
                update={extent => onBrush({ extent })} />
              <button type="button" onClick={onRadius} className="editor-apply" disabled={projected === draft}>
                应用 · {preview.territory.length} 格
              </button>
            </div>
            <p className="editor-description">接管虚线内的地块和建筑。移出辖区的建筑将清除。可撤销。</p>
          </> : <p className="editor-description">{brush.district === "claim"
            ? "接管地块和建筑，跳过其他城心和灯塔。"
            : "擦除辖地会清除建筑，保留道路。可撤销。"}</p>}
        </>}
        {mode === "paint" && <div className="editor-terrain" role="group" aria-label="地形">
          {(Object.keys(terrainNames) as Terrain[]).map(key => (
            <button key={key} type="button" aria-pressed={brush.terrain === key} onClick={() => onBrush({ terrain: key })}>
              <i style={{ background: representativeTerrain.shells[key].color }} aria-hidden />{terrainNames[key]}
            </button>
          ))}
        </div>}
        {(mode === "paint" || (mode === "district" && brush.district !== "radius" && !shortcut)) && (
          <label className="editor-brush">笔刷大小
            <select aria-label="笔刷大小" value={brush.radius} onChange={event => onBrush({ radius: Number(event.target.value) })}>
              {[0, 1, 2, 3].map(value => <option key={value} value={value}>{value * 2 + 1} 格</option>)}
            </select>
          </label>
        )}
        {mode === "building" && !shortcut && <>
          <div className="editor-segment" role="group" aria-label="建筑工具">
            {buildingTools.map(({ value, label, Icon }) => (
              <button key={value} type="button" aria-pressed={brush.construction === value}
                onClick={() => onBrush({ construction: value })}><Icon size={16} aria-hidden />{label}</button>
            ))}
          </div>
          {brush.construction === "place" && (
            <label className="editor-brush editor-building">
              <OrderArt building={brush.building} color={owner?.color ?? "#315a57"} nation={nation?.id}/>
              建筑类型
              <select aria-label="建筑类型" value={brush.building}
                onChange={event => onBrush({ building: event.target.value as BuildingId })}>
                {buildingChoices.map(item => <option key={item.id} value={item.id}>
                  {item.name} · {item.terrain.map(t => terrainNames[t]).join(" / ")}
                </option>)}
              </select>
            </label>
          )}
          <p className="editor-description">{brush.construction === "place"
            ? `在本城的${current.terrain.map(t => terrainNames[t]).join("、")}上放置或替换建筑。`
            : brush.construction === "removeBuilding" ? "拆除本城建筑，保留道路。"
            : "仅限本国或无主的平原、森林。"}</p>
        </>}
        <div className="editor-census">
          <h2>五国版图</h2>
          {draft.players.map(player => {
            const count = cities.filter(c => c.owner === player.id);
            const target = count.find(c => c.capitalOf===player.id) ?? count[0];
            const country = getNation(player.civilization);
            return <button key={player.id} type="button" disabled={!target} onClick={()=>onCity(target.id)}
              title={target ? "定位至"+target.name : "没有城市"}>
              {country ? <img src={country.images.emblem} alt=""/> : <i style={{ background: player.color }}/>}
              <span>{player.name}</span>
              <span>{target?.name ?? "—"}</span>
              <strong>{count.length} 城</strong>
              <LocateFixed size={15} aria-hidden/>
            </button>;
          })}
        </div>
      </div>
    </aside>
  );
}
