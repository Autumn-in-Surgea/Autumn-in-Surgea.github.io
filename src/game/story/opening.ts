import type { NationId } from "../../nations/types";
import { distance, isSettlementTerrain } from "../map/generate";
import type { City, GameState, Position, Unit, UnitType } from "../types";
import { HEROES, HERO_IDS } from "./heroes";

interface Opening {
  stars: number;
  cities: Record<string, number>;
  technologies: string[];
  ports: string[];
  roads: [x: number, y: number][];
  garrisons: [string, UnitType][];
}

const civic = ["organization", "strategy", "fishing"];
const inland = [...civic, "riding", "roads"];

// Fixed road segments suit the authored terrain. Selecting a different
// nation must not move borders, roads, personnel or treaty partners.
export const STORY_OPENINGS: Record<NationId, Opening> = {
  imperia: {
    stars: 18,
    cities: {
      中京: 3, 大台: 4, 砾都: 2, 扬浦: 2, 岑阳: 2, 望川: 2, 丹阳: 2, 柳梁: 2, 台西: 2,
      漠海: 2, 嘉原: 2, 枕江: 2, 岚港: 2, 辽汀: 2, 孤泉: 2, 青棠: 2,
      春州: 3, 长守: 2, 曲阳: 2, 章陆: 2, 南渡: 2, 渚台: 2, 东溆: 2,
    },
    technologies: [...inland, "farming", "climbing", "diplomacy", "mining"],
    ports: ["中京", "大台", "春州"],
    roads: [
      [17, 26], [18, 26], [19, 28], [20, 29], [21, 30], // 中京—扬浦—柳梁
      [22, 18], [23, 17], [24, 16], // 砾都—丹阳
      [33, 26], [32, 26], [31, 27], [30, 27], [29, 27], [28, 27], // 大台—望川
      [13, 39], [13, 38], [13, 37], // 长守—渚台
    ],
    garrisons: [["大台", "defender"], ["长守", "warrior"]],
  },
  determia: {
    stars: 15, cities: { 定衡: 4, 石渠: 3, 关朔: 3 },
    technologies: [...inland, "climbing", "mining", "hunting"],
    ports: ["石渠"], roads: [[10, 13], [11, 12], [13, 12], [14, 13]],
    garrisons: [["关朔", "defender"]],
  },
  nosta: {
    stars: 17, cities: { 丰化: 4, 海陵: 3, 澄浦: 2, 关津: 2, 烟津: 2, 怀远: 2 },
    technologies: [...inland, "farming", "hunting", "forestry"],
    ports: ["丰化", "海陵"],
    roads: [
      [30, 13], [31, 13], [32, 13], [33, 13], // 关津—丰化
      [30, 11], [31, 10], [32, 11], // 澄浦—海陵—丰化港北岸
    ],
    garrisons: [["怀远", "rider"], ["烟津", "defender"]],
  },
  ida: {
    stars: 12, cities: { 绯川: 3, 榕潭: 2, 麦港: 2, 雨津: 2, 砂屿: 2, 琉汀: 2 },
    technologies: [...civic, "sailing", "hunting", "forestry", "riding", "roads"],
    ports: ["麦港", "榕潭"], roads: [], garrisons: [["雨津", "warrior"], ["麦港", "warrior"]],
  },
  rina: {
    stars: 14, cities: { 千华: 3, 北汐: 2, 松津: 2, 镜川: 2, 汐浦: 2, 青濑: 2, 桐华: 2 },
    technologies: [...civic, "sailing", "navigation", "climbing"],
    ports: ["千华", "松津", "汐浦", "青濑"], roads: [], garrisons: [["松津", "warrior"], ["汐浦", "warrior"]],
  },
};

export function settleStory(
  s: GameState,
  claim: (s: GameState, c: City, radius: number) => void,
  recruit: (s: GameState, owner: number, type: UnitType, at: Position, home: string, phase: "garrison") => Unit,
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
      claim(s, city, 1);
    }
  }
  for (const data of Object.values(STORY_OPENINGS)) {
    for (const name of data.ports) {
      const city = cityByName.get(name)!;
      // A harbour on the far side of the garrison can strand an embarking crew.
      const sites = city.territory.map(i => s.tiles[i]);
      const water = sites.filter(t => t.terrain === "shallow" && !t.resource);
      const port = water.find(t => sites.some(b => !b.cityId && isSettlementTerrain(b) && distance(t, b) === 1))
        ?? water[0];
      if (!port) throw new Error(`${name}缺少港址。`);
      port.building = "port";
    }
    for (const [x, y] of data.roads) s.tiles[y * s.options.size + x].road = true;
    for (const [name, type] of data.garrisons) {
      const c = cityByName.get(name)!;
      s.units.push(recruit(s, c.owner!, type, c, c.id, "garrison"));
    }
  }
  for (const [a,b] of [["imperia","rina"], ["determia","nosta"]] as const) {
    nation(a).peaceWith.push(nation(b).id);
    nation(b).peaceWith.push(nation(a).id);
  }
  for (const id of ["yuqian" as const, ...HERO_IDS.filter(id => id !== "yuqian" && id !== "oriha")]) {
    const hero = HEROES[id], city = cityByName.get(hero.city)!;
    const choices = city.territory.map(i => s.tiles[i]).filter(t => isSettlementTerrain(t)
      && !t.cityId && !t.ruin && !s.units.some(u => distance(u,t) === 0));
    if (id === "yuqian" || id === "mio") {
      const port = city.territory.map(i => s.tiles[i]).find(t => t.building === "port");
      if (port) choices.sort((a,b) => distance(a,port) - distance(b,port));
    }
    if (!choices.length) throw new Error(`${hero.name}没有落脚点。`);
    const unit = recruit(s, nation(hero.nation).id, hero.type, choices[0], city.id, "garrison");
    unit.heroId = id;
    if (id === "myoukin") unit.companionId = "oriha";
    unit.independent = true;
    s.units.push(unit);
  }
}
