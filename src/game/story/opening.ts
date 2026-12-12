import { CITY_RATES, FRONTIER_CONTROL } from "../rules/cityRates";
import type { NationId } from "../../nations/types";
import { distance, isWater, neighbors } from "../map/generate";
import type { City, GameState, Position, Tile, Unit, UnitType } from "../types";
import { HEROES, HERO_IDS } from "./heroes";

interface Opening {
  stars: number;
  cities: Record<string, number>;
  technologies: string[];
  ports: string[];
  roads: [string, string][];
  garrisons: [string, UnitType][];
}

const civic = ["organization", "strategy", "fishing"];
const inland = [...civic, "riding", "roads"];

// Keys are geographic names, never player indexes. Selecting a different
// nation must not move borders, roads, personnel or treaty partners.
export const STORY_OPENINGS: Record<NationId, Opening> = {
  imperia: {
    stars: 18,
    cities: {
      衡宁: 3, 大台: 4, 砾都: 2, 扬浦: 2, 岑阳: 2, 望川: 2, 丹阳: 2, 柳梁: 2, 台西: 2,
      漠海: 2, 嘉原: 2, 枕江: 2, 岚港: 2, 辽汀: 2, 孤泉: 2, 青棠: 2,
      春州: 3, 长守: 2, 曲阳: 2, 章陆: 2, 南渡: 2, 渚台: 2, 东溆: 2,
    },
    technologies: [...inland, "farming", "climbing", "diplomacy"],
    ports: ["衡宁", "大台", "春州"],
    roads: [["衡宁", "砾都"], ["砾都", "扬浦"], ["大台", "丹阳"], ["长守", "渚台"]],
    garrisons: [["大台", "defender"], ["长守", "warrior"]],
  },
  determia: {
    stars: 15, cities: { 定衡: 4, 石渠: 3, 关朔: 3 },
    technologies: [...inland, "climbing", "mining", "farming"],
    ports: ["石渠"], roads: [["定衡", "石渠"], ["定衡", "关朔"]],
    garrisons: [["关朔", "defender"]],
  },
  nosta: {
    stars: 17, cities: { 丰化: 4, 海陵: 3, 澄浦: 2, 关津: 2, 烟津: 2, 怀远: 2 },
    technologies: [...inland, "farming", "hunting"],
    ports: ["丰化", "海陵"], roads: [["丰化", "澄浦"], ["海陵", "关津"]],
    garrisons: [["怀远", "rider"], ["烟津", "warrior"]],
  },
  ida: {
    stars: 12, cities: { 绯川: 3, 榕潭: 2, 麦港: 2, 雨津: 2, 砂屿: 2, 琉汀: 2 },
    technologies: [...civic, "sailing", "hunting", "forestry"],
    ports: ["麦港", "榕潭"], roads: [], garrisons: [["雨津", "warrior"], ["麦港", "warrior"]],
  },
  rina: {
    stars: 14, cities: { 千华: 3, 北汐: 2, 松津: 2, 镜川: 2, 汐浦: 2, 青濑: 2, 桐华: 2 },
    technologies: [...civic, "sailing", "navigation", "climbing"],
    ports: ["千华", "松津", "汐浦", "青濑"], roads: [], garrisons: [["松津", "warrior"], ["汐浦", "warrior"]],
  },
};

const frontier = new Set([
  "漠海", "嘉原", "枕江", "岚港", "辽汀", "孤泉", "青棠",
  "春州", "长守", "曲阳", "章陆", "南渡", "渚台", "东溆",
]);

// Follow the shortest buildable overland corridor without rewriting any
// river, deposit or neighbouring country's land.
function roadBetween(s: GameState, start: City, end: City) {
  const at = (p: Position) => s.tiles[p.y * s.options.size + p.x];
  const queue = [at(start)];
  const previous = new Map<number, Tile>([[queue[0].id, queue[0]]]);
  for (const tile of queue) {
    if (tile.id === at(end).id) {
      for (let step = previous.get(tile.id)!; step !== queue[0]; step = previous.get(step.id)!)
        if (!step.cityId) step.road = true;
      return;
    }
    for (const next of neighbors(s.tiles, s.options.size, tile).sort((a,b) => distance(a,end) - distance(b,end))) {
      if (previous.has(next.id) || isWater(next) || next.terrain === "mountain" || next.ruin ||
        (next.owner !== null && next.owner !== start.owner)) continue;
      previous.set(next.id, tile);
      queue.push(next);
    }
  }
  throw new Error(`无法铺设开局道路 ${start.name}—${end.name}`);
}

export function settleStory(
  s: GameState,
  claim: (s: GameState, c: City, radius: number) => void,
  recruit: (s: GameState, owner: number, type: UnitType, at: Position, home: string, ready: boolean) => Unit,
) {
  const cityByName = new Map(s.cities.map(c => [c.name, c]));
  const nation = (id: NationId) => s.players.find(p => p.civilization === id)!;
  const opening = (n: NationId) => STORY_OPENINGS[n];
  for (const p of s.players) {
    if (p.civilization === "neutral") throw new Error("故事局缺少文明。");
    const data = opening(p.civilization);
    p.resources = data.stars;
    p.technologies = [...data.technologies];
    for (const [name, level] of Object.entries(data.cities)) {
      const city = cityByName.get(name)!;
      city.owner = p.id;
      city.level = level;
      city.control = { value: frontier.has(name) ? FRONTIER_CONTROL : CITY_RATES.control, recipient: null };
      claim(s, city, 1);
    }
  }
  for (const data of Object.values(STORY_OPENINGS)) {
    for (const name of data.ports) {
      const city = cityByName.get(name)!;
      const port = city.territory.map(i => s.tiles[i]).find(t => t.terrain === "shallow" && !t.resource);
      if (!port) throw new Error(`${name}缺少港址。`);
      port.building = "port";
    }
    for (const [a, b] of data.roads) roadBetween(s, cityByName.get(a)!, cityByName.get(b)!);
    for (const [name, type] of data.garrisons) {
      const c = cityByName.get(name)!;
      s.units.push(recruit(s, c.owner!, type, c, c.id, true));
    }
  }
  for (const [a,b] of [["imperia","rina"], ["determia","nosta"]] as const) {
    nation(a).peaceWith.push(nation(b).id);
    nation(b).peaceWith.push(nation(a).id);
  }
  for (const id of ["yuqian" as const, ...HERO_IDS.filter(id => id !== "yuqian")]) {
    const hero = HEROES[id], city = cityByName.get(hero.city)!;
    const choices = city.territory.map(i => s.tiles[i]).filter(t => !isWater(t) && t.terrain !== "mountain"
      && !t.cityId && !t.ruin && !s.units.some(u => distance(u,t) === 0));
    const port = city.territory.map(i => s.tiles[i]).find(t => t.building === "port");
    const preferred = id === "yuqian" ? port : id === "oriha" ? s.units.find(u => u.heroId === "myoukin") : undefined;
    if (preferred) choices.sort((a,b) => distance(a,preferred) - distance(b,preferred));
    if (!choices.length) throw new Error(`${hero.name}没有落脚点。`);
    const unit = recruit(s, nation(hero.nation).id, hero.type, choices[0], city.id, true);
    unit.heroId = id;
    unit.independent = true;
    s.units.push(unit);
  }
}
