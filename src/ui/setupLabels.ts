import type { GameOptions } from "../game/types";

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
  easy: { name: "简单", description: "AI 优先争取眼前收益", bonus: "标准收入" },
  normal: { name: "普通", description: "AI 兼顾长期发展与协同作战", bonus: "标准收入" },
  hard: {
    name: "困难", description: "AI 沿用普通难度的策略",
    bonus: "第 2 回合起，AI 本国首都每回合 +1 星", note: "被围、遭渗透或失守时暂停加成",
  },
} satisfies Record<GameOptions["difficulty"], { name: string; description: string; bonus: string; note?: string }>;
