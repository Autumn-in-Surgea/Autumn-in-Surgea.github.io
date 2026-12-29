// These scenes run the actual board renderer without opening a match or writing a save.
import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { Anchor, Castle, Compass, Crosshair, Eye, Landmark, Mountain, X } from "lucide-react";
import {
  BUILDINGS, DEFAULT_OPTIONS, TECHNOLOGIES, UNITS, createGame, getReachableTiles, getUnitSightTiles,
  getVisibleResource, isUnitVisible, seededRandom, updateVisibility,
} from "../../src/game";
import type { BuildingId, GameState, Resource, Terrain, Tile, Unit, UnitType } from "../../src/game";
import { getHeroUnitName } from "../../src/game/story/heroes";
import GameScene from "../../src/scene/GameScene";
import "./quiet-board.css";

const scenes = [
  { name: "中京开局", icon: Landmark, id: "capital" },
  { name: "城防驻军", icon: Castle, id: "garrison" },
  { name: "山海物产", icon: Mountain, id: "terrain" },
  { name: "港口泊船", icon: Anchor, id: "harbor" },
] as const;
type Scene = typeof scenes[number]["id"];
const resources: Record<Resource, string> = {
  animal: "鹿群", crop: "野生小麦", fruit: "水果", ore: "矿脉", fish: "鱼群", starfish: "海星",
};
const terrains: Record<Terrain, string> = {
  plain: "平原", mountain: "山地", shallow: "浅海", deep: "深海", forest: "森林",
};

function compose(scene: Scene): GameState {
  const game = createGame({ ...DEFAULT_OPTIONS, scenario: "story", civilization: "imperia" });
  if (scene === "capital") return game;

  // s runs across the screen, d towards the viewer. Both have matching parity.
  const size = 19, mid = (size - 1) / 2;
  const pos = (s: number, d: number) => ({ x: mid + (s - d) / 2, y: mid + (s + d) / 2 });
  const at = (s: number, d: number) => {
    const { x, y } = pos(s, d);
    return game.tiles[x + size * y];
  };
  const garrison = scene === "garrison";
  const random = seededRandom(scene);
  game.options = { ...game.options, size, seed: scene };
  game.story = undefined;
  game.tiles = Array.from({ length: size * size }, (_, id): Tile => {
    const x = id % size, y = Math.floor(id / size), s = x + y - 2 * mid, d = y - x;
    const noise = random();
    const shore = garrison ? 5 + Math.round(Math.sin(s * .7)) : 1 - Math.round(1.7 * Math.cos((s + 2) * .5));
    const depth = d - shore;
    const terrain: Terrain = depth > 0 ? (depth > 3 ? "deep" : "shallow") :
      d < -3 && noise < .36 ? "mountain" : noise < .28 ? "forest" : "plain";
    const resource: Resource | null = random() > (depth > 0 ? .09 : .23) ? null :
      terrain === "forest" ? "animal" : terrain === "mountain" ? "ore" :
      terrain === "shallow" ? "fish" : terrain === "deep" ? "starfish" : noise > .65 ? "crop" : "fruit";
    return { id, x, y, terrain, resource, owner: Math.max(Math.abs(s), Math.abs(d)) <= 5 ? 0 : null,
      terrainVariant: garrison ? "imperia" : "rina", ruin: false, road: false, building: null, cityId: null };
  });
  const put = (s: number, d: number, terrain: Terrain, resource: Resource | null = null, building: BuildingId | null = null) =>
    Object.assign(at(s, d), { terrain, resource, building });
  const troop = (s: number, d: number, type: UnitType, hp = UNITS[type].hp): Unit => ({
    id: "piece-" + at(s,d).id, owner: 0, ...pos(s, d), type, hp, maxHp: UNITS[type].hp,
    moved: false, attacked: false, kills: 0, veteran: false, capturedTurn: null,
    homeCityId: game.cities[s <= -3 ? 1 : s >= 3 ? 2 : 0]?.id ?? "", independent: !garrison,
    escapeUsed: false, hidden: false, hiddenAtTurnStart: false,
  });
  if (garrison) {
    const citySites: [number, number, string, number][] = [
      [0, 0, "中京", 5], [-5, -1, "枕江", 3], [5, 1, "扬浦", 2],
    ];
    game.cities = citySites.map(([s, d, name, level], i) => {
      const base = game.cities.find(c => c.name === name)!;
      put(s, d, "plain").cityId = base.id;
      const territory = game.tiles.filter(t => t.owner === 0 && (t.x + t.y - 2 * mid < -3 ? 1 : t.x + t.y - 2 * mid > 3 ? 2 : 0) === i);
      return { ...base, ...pos(s,d), level, population: i ? 1 : 4, defenseBonus: i ? 0 : 1,
        connected: true, territory: territory.map(t => t.id) };
    });
    const works: [number, number, BuildingId][] = [
      [-4, -2, "farm"], [-3, -1, "granary"], [-2, -2, "town"],
      [1, -3, "lumberHut"], [2, -2, "factory"], [3, -3, "mine"],
      [4, 2, "town"], [3, 3, "farm"], [-4, 2, "port"],
    ];
    for (const [s, d, b] of works)
      put(s, d, b === "mine" ? "mountain" : b === "port" ? "shallow" : b === "lumberHut" ? "forest" : "plain", null, b);
    for (const [s, d] of [[-4,0],[-2,0],[-1,1],[1,-1],[2,0],[3,1],[4,0],[0,2],[0,4]])
      put(s, d, "plain").road = true;
    put(0,-2,"plain");
    put(-1,-1,"plain");
    put(1,1,"plain");
    put(3,-1,"plain");
    put(2,2,"plain");
    put(-2,2,"plain","fruit");
    put(-3,3,"shallow");
    put(-2,4,"shallow","fish");
    put(-1,3,"shallow");
    put(0,4,"plain").building = "farm";
    put(1,3,"plain","crop");
    put(3,1,"plain","crop");
    put(4,-2,"mountain","ore");
    const pair = game.units.find(u => u.companionId === "oriha")!;
    game.units = [
      troop(0,0,"defender"), { ...pair, ...pos(0,2) }, troop(-1,1,"swordsman",7), troop(1,1,"rider"),
      troop(-3,-1,"warrior"), troop(2,-2,"archer"), troop(3,-1,"knight"),
      troop(-3,3,"scout"), troop(4,0,"giant"), troop(-5,-1,"defender",9),
    ];
  } else if (scene === "harbor") {
    // Two headlands around a tidal channel, with a single unambiguous bank
    // for each berth. The two heavy ships also have an open-water counterpart.
    game.cities = [];
    game.units = [];
    for (const t of game.tiles) {
      const x = t.x - mid, y = t.y - mid;
      const s = x + y, d = y - x;
      const land = (Math.abs(x) >= 4 || Math.abs(y) >= 3) &&
        Math.abs(d) >= (s < -4 ? 3 : s > 5 ? 4 : 2);
      const channel = Math.abs(s) >= 4 && Math.abs(d - Math.sin(s * .7)) < 1.35;
      t.terrain = land ? (Math.abs(d) > 5 && random() < .32 ? "forest" : "plain") :
        channel ? "deep" : "shallow";
      t.resource = null;
      t.owner = 0;
    }
    for (const [s,d] of [[-6,-4],[-5,-5],[-2,-6],[4,-6],[6,-4],[-4,6],[4,4],[5,5]])
      put(s,d,"forest");
    const berths = [
      [-3, -1, "rammer"], [-1, -3, "scout"], [2, -4, "bomber"], [4, -2, null],
      [-4, 2, null], [-2, 4, "juggernaut"], [1, 3, "raft"], [3, 1, null],
    ] as const;
    const launch = (s: number, d: number, type: UnitType) => {
      const ship = troop(s, d, type);
      ship.carried = { type: type === "juggernaut" ? "giant" : "warrior", maxHp: ship.maxHp, veteran: false, kills: 0 };
      game.units.push(ship);
    };
    for (const [s, d, type] of berths) {
      put(s, d, "shallow", null, "port");
      if (type) launch(s, d, type);
    }
    launch(-1, 1, "bomber");
    launch(1, 1, "juggernaut");
  } else {
    game.cities = [];
    for (const [s,d] of [[-5,-3],[-4,-4],[-3,-3],[1,-5],[2,-4],[3,-3],[5,-1]]) put(s,d,"mountain");
    for (const [s,d] of [[-4,-2],[-1,-3],[1,-1],[4,-2],[5,1]]) put(s,d,"forest");
    for (const [s,d] of [[-1,-1],[2,-2],[4,0]]) put(s,d,"forest","animal");
    for (const [s,d] of [[-2,-4],[0,-2],[4,-4]]) put(s,d,"mountain","ore");
    for (const [s,d] of [[-5,-1],[-2,0],[2,0],[5,3]]) put(s,d,"plain","fruit");
    for (const [s,d] of [[-3,-1],[1,-3],[1,1],[4,2]]) put(s,d,"plain","crop");
    put(-3,1,"shallow","fish");
    put(0,2,"shallow","fish");
    put(2,2,"plain");
    put(3,1,"plain");
    put(0,0,"plain");
    put(-1,3,"deep","starfish");
    put(3,5,"deep","starfish");
    put(-2,2,"shallow");
    put(1,3,"shallow");
    put(-3,3,"shallow");
    put(0,4,"deep");
    put(-2,4,"deep");
    put(-4,2,"shallow");
    put(-4,0,"plain").ruin = true;
    game.units = [troop(3,1,"rider"), troop(-2,2,"scout")];
  }
  const all = game.tiles.map(t => t.id);
  game.players.forEach(p => { p.explored = all; p.technologies = TECHNOLOGIES.map(t => t.id); });
  updateVisibility(game);
  return game;
}

function Viewer() {
  const query = new URLSearchParams(location.search);
  const [scene, setScene] = useState<Scene>(() => scenes.find(s => s.id === query.get("scene"))?.id ?? "capital");
  const [vision, setVision] = useState(() => query.get("vision") === "1");
  const [reset, setReset] = useState(0);
  const [tile, select] = useState<number | null>(null);
  const game = useMemo(() => compose(scene), [scene]);
  const cell = tile !== null ? game.tiles[tile] : null;
  const city = cell?.cityId ? game.cities.find(c => c.id === cell.cityId) : undefined;
  const active = cell && game.units.find(u => u.x === cell.x && u.y === cell.y && isUnitVisible(game, u, 0));
  const resource = cell && getVisibleResource(game, cell, 0);
  const moves = useMemo(() => active?.owner === 0 ? getReachableTiles(game, active.id) : [], [active, game]);
  const info = cell && [
    city && `${city.name} · ${city.level} 级`, cell.building && BUILDINGS[cell.building].name,
    cell.ruin && "遗迹", cell.lighthouse && "灯塔", resource && resources[resource], cell.road && "道路",
  ].filter(Boolean).join(" · ");
  const resetView = () => { select(null); setReset(r => r + 1); };
  const switchScene = (id: Scene) => { setScene(id); resetView(); };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === "Escape") select(null);
      else if (event.code === "KeyR") resetView();
      else if (event.code === "KeyV") setVision(v => !v);
      else if (/^[1-9]$/.test(event.key) && scenes[+event.key - 1]) switchScene(scenes[+event.key - 1].id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return <>
    <header>
      <h1><Compass size={28} strokeWidth={1.6} />西陆经略<small>棋盘预览</small></h1>
      <nav aria-label="沙盘场景">
        {scenes.map(({ id, name, icon: Icon }, i) => <button key={id} aria-pressed={scene === id}
          title={name + " (" + (i + 1) + ")"} onClick={() => switchScene(id)}><Icon size={18} />{name}</button>)}
      </nav>
    </header>
    <main>
      <GameScene key={scene} game={game} selectedTile={tile} selectedUnit={active?.id ?? null}
        reachable={moves} attackTargets={[]} onTileClick={id => select(tile === id ? null : id)}
        resetKey={reset} showResourceHints={scene !== "harbor"} showCityDetails showVision={vision}
        reducedMotion={matchMedia("(prefers-reduced-motion: reduce)").matches} />
      <aside aria-label="地图工具">
        <button title="显示视野 (V)" aria-pressed={vision} onClick={() => setVision(v => !v)}><Eye size={19} />视野</button>
        <button title="重置视角 (R)" onClick={resetView}><Crosshair size={19} />复位</button>
      </aside>
      {cell ? <div className="detail">
        <div aria-live="polite">
          <strong>{active ? getHeroUnitName(active) : info || terrains[cell.terrain]}</strong>
          <span>{active ? [info, active.owner === 0 && `可达 ${moves.length} 格`,
            `视野 ${getUnitSightTiles(game, active).length} 格`].filter(Boolean).join(" · ") :
            [info && terrains[cell.terrain], game.players[0].visible.includes(cell.id) ? "视野内" : "视野外"].filter(Boolean).join(" · ")}</span>
        </div>
        <button aria-label="取消选择" onClick={() => select(null)}><X size={18} /></button>
      </div> : <div className="hint">拖动平移 · 滚轮或双指缩放 · 点选地块</div>}
    </main>
  </>;
}
createRoot(document.getElementById("root")!).render(<Viewer />);
