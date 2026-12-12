import { distance } from "../map/generate";
import type { NationId } from "../../nations/types";
import type { GameState, HeroId, Unit, UnitType } from "../types";

interface Hero {
  name: string;
  nation: NationId;
  role: string;
  city: string;
  type: UnitType;
  skill: string;
  description: string;
}

// A posting describes this opening only. In particular, Eugene serves at
// the institute in Determia while remaining a native of Nosta.
export const HEROES = {
  myoukin: {
    name: "华明瑾", nation: "imperia", role: "华氏继承人 · 潮汐感应者", city: "衡宁", type: "mindBender",
    skill: "金丝雀", description: "身在己方领土时，所有研究费用减少 2 星。折葉在相邻格时再减 1 星。",
  },
  oriha: {
    name: "折葉", nation: "imperia", role: "华氏侍从 · 潮汐绝缘体", city: "衡宁", type: "mindBender",
    skill: "寸步不离", description: "回合开始时，所有相邻友军恢复 2 点生命，明瑾改为恢复 5 点。",
  },
  batu: {
    name: "巴图", nation: "imperia", role: "安全委员会高级监察官", city: "漠海", type: "defender",
    skill: "北境关卡", description: "自己与相邻友军的防御倍率提高 25%，可与地形、城墙叠加。",
  },
  linling: {
    name: "林霖铃", nation: "imperia", role: "注册私家侦探", city: "大台", type: "warrior",
    skill: "独立调查", description: "陆地移动力 +1。亲自探索遗迹时，额外获得 4 星。",
  },
  eugene: {
    name: "尤金", nation: "determia", role: "神经稳定性研究组主任研究员", city: "定衡", type: "mindBender",
    skill: "神经稳定", description: "主动治疗相邻友军时，每支恢复 8 点生命，通常为 4 点。",
  },
  yuqian: {
    name: "夏雨前", nation: "imperia", role: "大台港助理工程师", city: "大台", type: "warrior",
    skill: "港区调度", description: "位于己方港口或其相邻格时，每回合收入 +2 星。",
  },
  tangxu: {
    name: "唐栩", nation: "imperia", role: "先进技术研究所研究生", city: "衡宁", type: "rider",
    skill: "巡回检修", description: "回合开始时，距离两格内的己方舰船与重型装甲车恢复 4 点生命。",
  },
  eirin: {
    name: "艾琳·维恩", nation: "nosta", role: "北江法政学院学生 · 档案志愿者", city: "丰化", type: "defender",
    skill: "市政档案", description: "身在己方领土时，每回合收入 +1 星。所在城市达到三级时改为 +2 星。",
  },
  sera: {
    name: "塞拉·维克", nation: "determia", role: "公共系统见习校验员", city: "定衡", type: "warrior",
    skill: "保留异常值", description: "身在己方领土时，二、三级科技的研究费用减少 2 星。",
  },
  mira: {
    name: "米拉", nation: "ida", role: "群岛音乐创作者 · 程序员", city: "绯川", type: "warrior",
    skill: "群岛合奏", description: "每掌握 3 项科技，每回合收入 +1 星，最多 +4 星。在海外仍有效。",
  },
  mio: {
    name: "朝雾澪", nation: "rina", role: "千华大学测绘与导航学生", city: "千华", type: "warrior",
    skill: "口述航路", description: "自己和两格内的己方水上单位在航行时移动力 +2。",
  },
} as const satisfies Record<string, Hero>;

export const HERO_IDS = Object.keys(HEROES) as HeroId[];

function onHomeGround(s: GameState, u: Unit) {
  return s.tiles[u.y * s.options.size + u.x].owner === u.owner;
}

function inRange(s: GameState, u: Unit, id: HeroId, radius: number) {
  return s.units.some(ally => ally.owner === u.owner && ally.heroId === id && distance(ally, u) <= radius);
}

function heroYield(s: GameState, u: Unit): number {
  switch (u.heroId) {
    case "yuqian":
      return s.cities.some(c => c.owner === u.owner && distance(c, u) <= 3 && c.territory.some(i => {
        const t = s.tiles[i];
        return t.building === "port" && distance(t, u) <= 1;
      })) ? 2 : 0;
    case "eirin": {
      const id = u.y * s.options.size + u.x;
      const city = s.cities.find(c => c.owner === u.owner && c.territory.includes(id));
      return city ? (city.level >= 3 ? 2 : 1) : 0;
    }
    case "mira": return Math.min(4, Math.floor(s.players[u.owner].technologies.length / 3));
    default: return 0;
  }
}

function researchDiscount(s: GameState, u: Unit, tier: number) {
  if (u.heroId === "myoukin" && onHomeGround(s, u)) return inRange(s, u, "oriha", 1) ? 3 : 2;
  if (u.heroId === "sera" && tier >= 2 && onHomeGround(s, u)) return 2;
  return 0;
}

export function getHeroIncome(s: GameState, id: number): number {
  if (!s.story) return 0;
  return s.units.reduce((sum, u) => sum + (u.owner === id && u.heroId ? heroYield(s, u) : 0), 0);
}

export function getHeroDiscount(s: GameState, id: number, tier: number) {
  if (!s.story) return 0;
  return s.units.reduce((sum, u) => sum + (u.owner === id && u.heroId ? researchDiscount(s, u, tier) : 0), 0);
}

export function heroMoveBonus(s: GameState, u: Unit, water: boolean) {
  if (!s.story) return 0;
  if (water) return inRange(s, u, "mio", 2) ? 2 : 0;
  return u.heroId === "linling" ? 1 : 0;
}

export function heroDefense(s: GameState, u: Unit) {
  return s.story && inRange(s, u, "batu", 1) ? 1.25 : 1;
}

function repairAmount(source: Unit, target: Unit) {
  if (target.owner !== source.owner) return 0;
  if (source.heroId === "oriha" && target.id !== source.id && distance(source, target) <= 1)
    return target.heroId === "myoukin" ? 5 : 2;
  if (source.heroId === "tangxu" && (target.carried || target.type === "giant") && distance(source, target) <= 2)
    return 4;
  return 0;
}

export function restoreAllies(s: GameState) {
  for (const u of s.units) {
    if (u.owner !== s.currentPlayer || (u.heroId !== "oriha" && u.heroId !== "tangxu")) continue;
    for (const ally of s.units)
      ally.hp = Math.min(ally.maxHp, ally.hp + repairAmount(u, ally));
  }
}

export function getHeroStatus(s: GameState, unit: Unit): string {
  switch (unit.heroId) {
    case "myoukin": case "sera":
      return onHomeGround(s, unit) ? `研究节省 ${researchDiscount(s, unit, 2)} 星` : "离开己方领土";
    case "yuqian": case "eirin": case "mira":
      return `当前收入 +${heroYield(s, unit)} 星／回合`;
    case "oriha": case "tangxu":
      return `范围内可照料 ${s.units.filter(ally => repairAmount(unit, ally)).length} 支单位`;
    case "batu": return `守护 ${s.units.filter(ally => ally.owner === unit.owner && distance(unit, ally) <= 1).length} 支单位`;
    case "mio": return `引航 ${s.units.filter(ally => ally.owner === unit.owner && ally.carried && distance(unit, ally) <= 2).length} 艘船`;
    case "linling": return unit.carried ? "乘船中" : "陆地移动力 +1";
    case "eugene": return unit.carried ? "上岸后可治疗" : "群体治疗 +8";
    default: return "";
  }
}
