// Local, disposable scenes. Only GameScene renders the map, and no calls reach the save store.
import { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { createGame, DEFAULT_OPTIONS, TECHNOLOGIES, type Tile } from "../../src/game";
import { getNation, NATIONS, type NationId } from "../../src/nations/registry";
import GameScene from "../../src/scene/GameScene";

const template = createGame({ ...DEFAULT_OPTIONS, scenario: "story", seed: "valley" });
const capital = template.cities.find(c => c.capitalOf === 0)!;
const glyphs: Record<string, Partial<Tile>> = {
  m: { terrain: "mountain" }, o: { terrain: "mountain", resource: "ore" },
  f: { terrain: "forest" }, d: { terrain: "forest", resource: "animal" },
  w: { resource: "crop" }, r: { resource: "fruit" },
  a: { building: "farm" }, b: { building: "granary" },
  y: { terrain: "mountain", building: "mine" }, h: { building: "factory" },
  l: { terrain: "forest", building: "lumberHut" },
  c: { cityId: capital.id, road: true }, n: { building: "town", road: true }, "+": { road: true },
  p: { terrain: "shallow", building: "port" }, i: { terrain: "shallow", resource: "fish" },
  "~": { terrain: "shallow" }, "-": { terrain: "deep" }, "*": { terrain: "deep", resource: "starfish" },
};

// Rows are staggered in *screen* space. A tile touches two neighbours in
// the preceding row and two in the next, never the tiles on its own row.
const scenes = [
  { id: "valley", name: "河谷城郊", map: [
    "..mm..fff", " ..mmm.ff", ".fmmm..ff", " .mm..off",
    "ffom..mff", " fmm..ff.", ".df...dr.", " .f...rr.",
    ".ww.c.aa.", " .w..baa.",
    "fw..+na.f", " ff~.+..f",
    "...~~p.ff", " f~~i~.f.",
    ".~~i~~..f", " ~~---~..", "~~-----~~",
  ] },
  { id: "woods", name: "山林湖岸", map: [
    "ff.mmm..f", " f.mmm.ff", ".f.mm..ff", " ..mmm.f.",
    "..mmm..df", " .omm..ff", "f.om..fff", " f.m.fdf.",
    ".ff...df.", " fd..~~..",
    ".ff.~~i.f", " .f.~ii.f",
    "..~i~~..f", " .~~--~..",
    ".~~---~.f", " ~~---~.f", "~~-----~.",
  ] },
  { id: "fields", name: "麦田果园", map: [
    "ff..m...f", " f..m..ff", ".ff....ff", " .ff...f.",
    "..f..rr..", " ...r.r..", ".ww.rr..f", " .ww...f.",
    ".ww.baa..", " ...aaa.f",
    ".f.aa..f.", " .f..~.f.",
    "...~ii~..", " .~~ii~~.",
    ".~~~--~~.", " ~~----~~", "~~------~",
  ] },
  { id: "harbor", name: "矿山滨港", map: [
    "ffmm..fff", " fmm..fff", "..mmm..ff", " .mo..ff.",
    ".mmy..fff", " .yy..ll.", "..yy..ll.", " ..h...f.",
    ".f.hn...m", " f..pp~.m",
    "..~~p~~..", " .~i~~i~.",
    ".~i~*-~~.", " ~~-*--~~",
    "~~------~", " ~-------", "~--------",
  ] },
  // In this projection a 2×2 square is a 1–2–1 diamond. The middle
  // column keeps a forest and wheat patch in view on portrait screens.
  { id: "square", name: "四格相接", map: [
    ".........", " ........", ".........", " ........",
    "..m.f.y..", " .mmffyy.", "..m.f.y..", " ........",
    ".........", " ........",
    "..r.w.a..", " .rrwwaa.", "..r.w.a..", " ........",
    ".........", " ........", ".........",
  ] },
];

function arrange(scene: typeof scenes[number], nation: NationId, hidden: ReadonlySet<number>) {
  const size = 17, middle = (size-1)/2;
  const tiles = Array.from({ length: size*size }, (_, id): Tile => {
    const x = id % size, y = Math.floor(id/size);
    const u = x+y-2*middle, v = y-x;
    const farBank = scene.id === "square" ? "." : v >= 6 ? "-" : v <= -6 && (5*x+3*y) % 9 < 4 ? "f" : ".";
    const glyph = scene.map[v+8]?.[Math.ceil((u+8)/2)] ?? farBank;
    // Keep the waterline when removing piers and fish.
    const content = glyphs[glyph] ?? {};
    const water = content.terrain === "shallow" || content.terrain === "deep";
    return {
      id, x, y, owner: 0, terrainVariant: nation, terrain: "plain",
      building: null, resource: null, cityId: null, road: false, ruin: false,
      ...(hidden.has(id) ? water ? { terrain: content.terrain } : {} : content),
    };
  });
  const known = tiles.map(t => t.id);
  const region = getNation(nation)!;
  const players = [{
    ...template.players[0], civilization: nation, name: region.name, color: region.color,
    // A surveyed reference map with no active units. Editing it must not
    // announce harvesting, combat or construction above the samples.
    visible: [], explored: known, technologies: TECHNOLOGIES.map(t => t.id),
  }];
  const cities = tiles.filter(t => t.cityId).map(t => ({
    ...capital, name: region.capital, x: t.x, y: t.y, level: 8, territory: known,
  }));
  return { ...template, players, tiles, cities, units: [], options: { ...template.options, seed:scene.id, size } };
}

function Continuity() {
  const query = new URLSearchParams(location.search);
  const [scene, select] = useState(scenes.find(s => s.id === query.get("scene")) ?? scenes[0]);
  const [nation, setNation] = useState(getNation(query.get("nation") ?? "")?.id ?? "imperia");
  const [joined, toggle] = useState(query.get("joined") !== "0");
  const [hidden, hide] = useState(new Set<number>());
  const [key, reset] = useState(0);
  const game = useMemo(() => arrange(scene, nation, hidden), [scene, nation, hidden]);
  function inspect(id: number) {
    const next = new Set(hidden);
    if (!next.delete(id)) next.add(id);
    hide(next);
  }
  function switchTo(next: typeof scene) {
    select(next);
    hide(new Set());
    reset(k => k+1);
  }
  return <>
    <header>
      <h1>西陆经略</h1>
      <nav aria-label="预览场景">{scenes.map(s =>
        <button key={s.id} aria-pressed={s === scene} onClick={() => switchTo(s)}>{s.name}</button>)}
      </nav>
      <select aria-label="阵营" value={nation} onChange={e => setNation(e.target.value as NationId)}>
        {NATIONS.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}
      </select>
      <small>点按地块移除，再点恢复</small>
      <button className="join-choice" aria-pressed={joined} onClick={() => toggle(!joined)}>
        自然连片<i aria-hidden="true"/>
      </button>
      <button onClick={() => switchTo(scene)}>复位</button>
    </header>
    <GameScene game={game} sceneryContinuity={joined} onTileClick={inspect} selectedTile={null} selectedUnit={null}
      resetKey={key} reachable={[]} attackTargets={[]} observing showResourceHints={false} showCityDetails={false}
      reducedMotion={matchMedia("(prefers-reduced-motion: reduce)").matches} />
  </>;
}
createRoot(document.getElementById("root")!).render(<Continuity/>);
