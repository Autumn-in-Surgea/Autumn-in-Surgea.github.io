import { UNITS } from "../data/config";
import { distance } from "../map/generate";
import { isUnitVisible } from "../rules/unitVisibility";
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
    name: "华明瑾", nation: "imperia", role: "华氏继承人 · 潮汐感应者", city: "中京", type: "mindBender",
    skill: "金丝雀 · 听潮", description: "本土研究 −3 星。陆地探索半径 2 格，登船按船种。",
  },
  oriha: {
    name: "折葉", nation: "imperia", role: "华氏侍从 · 潮汐绝缘体", city: "中京", type: "mindBender",
    skill: "寸步不离", description: "回合开始时，自身生命 +5，相邻友军 +2。",
  },
  batu: {
    name: "巴图", nation: "imperia", role: "安全委员会高级监察官", city: "漠海", type: "defender",
    skill: "北境关卡", description: "自身与相邻友军防御 +25%，可叠加地形和城墙加成。",
  },
  linling: {
    name: "林霖铃", nation: "imperia", role: "注册私家侦探", city: "大台", type: "warrior",
    skill: "独立调查", description: "陆地移动力 +1，探索遗迹额外获得 4 星。",
  },
  eugene: {
    name: "尤金", nation: "determia", role: "神经稳定性研究组主任研究员", city: "定衡", type: "mindBender",
    skill: "神经稳定", description: "主动治疗相邻友军，每支恢复 8 点生命。",
  },
  yuqian: {
    name: "夏雨前", nation: "imperia", role: "大台港助理工程师", city: "大台", type: "warrior",
    skill: "港区调度", description: "驻本国港口或相邻格，每回合 +2 星。",
  },
  tangxu: {
    name: "唐栩", nation: "imperia", role: "先进技术研究所研究生", city: "中京", type: "rider",
    skill: "巡回检修", description: "回合开始时，2 格内己方舰船和近卫装甲师生命 +4。",
  },
  eirin: {
    name: "艾琳·维恩", nation: "nosta", role: "北江法政学院学生 · 档案志愿者", city: "丰化", type: "defender",
    skill: "市政档案", description: "在本国辖区每回合 +1 星，所在城市达 3 级改为 +2 星。",
  },
  sera: {
    name: "塞拉·维克", nation: "determia", role: "公共系统见习校验员", city: "定衡", type: "warrior",
    skill: "保留异常值", description: "在本国领土研究二、三级科技时，费用 −2 星。",
  },
  mira: {
    name: "米拉", nation: "ida", role: "群岛音乐创作者 · 程序员", city: "绯川", type: "warrior",
    skill: "群岛合奏", description: "每掌握 3 项科技，每回合多收 1 星，最多 4 星。海外有效。",
  },
  mio: {
    name: "朝雾澪", nation: "rina", role: "千华大学测绘与导航学生", city: "千华", type: "warrior",
    skill: "口述航路", description: "自身与 2 格内己方舰船航行移动力 +2。",
  },
} as const satisfies Record<string, Hero>;

export const HERO_IDS = Object.keys(HEROES) as HeroId[];

export function findHeroUnit(s: GameState, id: HeroId): Unit | undefined {
  return s.units.find(u => u.heroId === id || u.companionId === id);
}

export function getUnitRoleName(unit: Pick<Unit, "type" | "carried">, name?: string): string {
  // Refitted ships also keep their passenger for landing, but have their own identity.
  if (unit.type === "raft" && unit.carried) return `${name ?? UNITS[unit.carried.type].name}（${UNITS.raft.name}）`;
  return name ?? UNITS[unit.type].name;
}

export function getHeroUnitName(unit: Pick<Unit, "type" | "carried" | "heroId" | "companionId">): string {
  if (!unit.heroId) return getUnitRoleName(unit);
  const name = HEROES[unit.heroId].name;
  return getUnitRoleName(unit, unit.companionId ? `${name} × ${HEROES[unit.companionId].name}` : name);
}

export function getHeroSkill(s: GameState, id: HeroId): Pick<Hero, "skill" | "description"> {
  // Old saves can retain one survivor. The roster must not reveal unseen losses.
  if (id === "myoukin" || id === "oriha") {
    const unit = findHeroUnit(s, "myoukin") ?? findHeroUnit(s, "oriha");
    if (unit && !unit.companionId && isUnitVisible(s, unit, 0)) return id === "myoukin"
      ? { skill: "金丝雀", description: "本土研究 −2 星。" }
      : { skill: "寸步不离", description: "回合开始时，相邻友军生命 +2。" };
  }
  const { skill, description } = HEROES[id];
  return { skill, description };
}

function onHomeGround(s: GameState, u: Unit) {
  return s.tiles[u.y * s.options.size + u.x].owner === u.owner;
}

function inRange(s: GameState, u: Pick<Unit, "x" | "y" | "owner">, id: HeroId, radius: number) {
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
  if (u.heroId === "myoukin" && onHomeGround(s, u)) return u.companionId === "oriha" ? 3 : 2;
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

export function heroDefense(s: GameState, u: Pick<Unit, "x" | "y" | "owner">) {
  return s.story && inRange(s, u, "batu", 1) ? 1.25 : 1;
}

function repairAmount(source: Unit, target: Unit) {
  if (target.owner !== source.owner) return 0;
  if (source.companionId === "oriha" && source.id === target.id) return 5;
  if ((source.heroId === "oriha" || source.companionId === "oriha") && target.id !== source.id && distance(source, target) <= 1)
    return 2;
  if (source.heroId === "tangxu" && (target.carried || target.type === "giant") && distance(source, target) <= 2)
    return 4;
  return 0;
}

export function restoreAllies(s: GameState) {
  for (const u of s.units) {
    if (u.owner !== s.currentPlayer || (u.heroId !== "oriha" && u.companionId !== "oriha" && u.heroId !== "tangxu")) continue;
    for (const ally of s.units)
      ally.hp = Math.min(ally.maxHp, ally.hp + repairAmount(u, ally));
  }
}

export function getHeroStatus(s: GameState, unit: Unit, id = unit.heroId): string {
  switch (id) {
    case "myoukin": case "sera":
      return onHomeGround(s, unit)
        ? `${id === "sera" ? "二、三级" : ""}研究 −${researchDiscount(s, unit, 2)} 星` : "境外";
    case "yuqian": case "eirin": case "mira":
      return `收入 +${heroYield(s, unit)} 星 / 回合`;
    case "oriha":
      return `${unit.companionId ? "自身 +5 · " : ""}相邻友军 ${s.units.filter(ally => ally.id !== unit.id && repairAmount(unit, ally)).length} 支`;
    case "tangxu":
      return `范围内 ${s.units.filter(ally => repairAmount(unit, ally)).length} 支单位`;
    case "batu": return `守护 ${s.units.filter(ally => ally.owner === unit.owner && distance(unit, ally) <= 1).length} 支单位`;
    case "mio": return `引航 ${s.units.filter(ally => ally.owner === unit.owner && ally.carried && distance(unit, ally) <= 2).length} 艘船`;
    case "linling": return unit.carried ? "乘船中" : "陆地移动力 +1";
    case "eugene": return unit.carried ? "上岸后可治疗" : "群体治疗 · 生命 +8";
    default: return "";
  }
}
