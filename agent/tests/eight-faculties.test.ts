import { describe, expect, it } from "vitest";
import {
  ACTIVE_TECHNOLOGIES, BUILDINGS, ORIGINAL_TECHNOLOGIES, TECH_BY_ID, TECHNOLOGIES, UNITS,
  applyAction, canApplyAction, getAvailableActions, getIncome, getScore, getTechCost, hashSeed,
  monumentReady,
} from "../../src/game";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { addUnit, battlefield, newGame } from "./helpers";

const research = (techId: string) => ({ type: "RESEARCH", techId } as const);
const inactive = TECHNOLOGIES.filter(t => t.inactive);
const joint = TECHNOLOGIES.filter(t => t.prerequisites.length === 2);

describe("八学部科技树", () => {
  it("三圈保留原有 25 项与 20 条关系，新增项仅远洋海军生效", () => {
    expect([1, 2, 3].map(tier => TECHNOLOGIES.filter(t => t.tier === tier).length)).toEqual([8, 16, 18]);
    expect(TECH_BY_ID.size).toBe(42);
    expect(ORIGINAL_TECHNOLOGIES.flatMap(t => t.prerequisites)).toHaveLength(20);
    expect(ACTIVE_TECHNOLOGIES).toEqual([...ORIGINAL_TECHNOLOGIES, TECH_BY_ID.get("blueWaterNavy")]);
    expect(inactive).toHaveLength(16);
    expect(joint).toHaveLength(8);
    for (const t of inactive) {
      expect(t.description).toBeTruthy();
      expect(t.unlocks).toBe("");
      expect(t.cityEffects).toBeUndefined();
      expect([...Object.values(BUILDINGS), ...Object.values(UNITS)].some(def => def.tech === t.id)).toBe(false);
    }
    expect(TECH_BY_ID.get("forestry")?.description).toContain(BUILDINGS.lumberHut.description);
    expect(TECH_BY_ID.get("ramming")?.unlocks).toBe(UNITS.rammer.name);
    expect(TECH_BY_ID.get("trade")?.unlocks).toContain(BUILDINGS.town.name);
  });

  it.each(joint)("$name 须同时完成两门前置，资金不足或重复购买时不扣星", tech => {
    const game = battlefield();
    const player = game.players[0];
    const action = research(tech.id);
    const [a, b] = tech.prerequisites;
    expect(a).not.toBe(b);
    for (const known of [[], [a], [b]]) {
      player.technologies = known;
      expect(applyAction(game, action).ok).toBe(false);
    }
    player.technologies = [a, b];
    const cost = getTechCost(game, 0, tech.id);
    player.resources = cost - 1;
    expect(applyAction(game, action).ok).toBe(false);
    player.resources = cost;
    expect(getAvailableActions(game)).toContainEqual(action);
    const bought = applyAction(game, action);
    expect(bought.ok).toBe(true);
    expect(bought.state.players[0].resources).toBe(0);
    bought.state.players[0].resources = cost;
    expect(applyAction(bought.state, action).ok).toBe(false);
    expect(bought.state.players[0].resources).toBe(cost);
  });

  it.each(["free", "fair", "story"] as const)("%s 可付费研究全部预览项，存档保留且不改变分数、收入或纪念碑", scenario => {
    let game = newGame({ scenario, civilization: "imperia", aiCount: scenario === "story" ? 4 : 1 });
    game.players[0].technologies = ORIGINAL_TECHNOLOGIES.map(t => t.id);
    game.players[0].resources = 1000;
    const score = getScore(game, 0), income = getIncome(game, 0);
    for (const tech of [...inactive].sort((a, b) => a.tier - b.tier)) {
      const balance = game.players[0].resources - getTechCost(game, 0, tech.id);
      const next = applyAction(game, research(tech.id));
      expect(next.ok, next.error).toBe(true);
      game = next.state;
      expect(game.players[0].resources).toBe(balance);
      expect(game.events.at(-1)?.message).toContain("暂不生效");
    }
    const saved = deserializeGame(serializeGame(game));
    expect(saved.players[0].technologies).toEqual(game.players[0].technologies);
    expect(getScore(saved, 0)).toBe(score);
    expect(getIncome(saved, 0)).toBe(income);
    expect(monumentReady(saved, saved.players[0], "towerOfWisdom")).toBe(false);
    const next = applyAction(saved, research("blueWaterNavy"));
    expect(next.ok).toBe(true);
    expect(getScore(next.state, 0)).toBe(score + 300);
    expect(monumentReady(next.state, next.state.players[0], "towerOfWisdom")).toBe(true);
  });

  it.each([true, false])("远洋海军解锁炮舰，导航只解锁采集海星，快速模式 %s", quickMode => {
    const game = battlefield();
    game.options.quickMode = quickMode;
    const raft = addUnit(game, 0, "raft", 1, 2);
    const tile = game.tiles[25];
    Object.assign(tile, { terrain: "shallow", resource: "starfish" });
    const upgrade = { type: "UPGRADE_NAVAL", unitId: raft.id, unitType: "bomber" } as const;
    const harvest = { type: "HARVEST", tileId: tile.id } as const;
    game.players[0].technologies = ["climbing", "mining", "fishing", "sailing"];
    const navigation = applyAction(game, research("navigation")).state;
    expect(canApplyAction(navigation, harvest)).toBe(true);
    expect(canApplyAction(navigation, upgrade)).toBe(false);
    const navy = applyAction(game, research("blueWaterNavy")).state;
    expect(canApplyAction(navy, harvest)).toBe(false);
    const order = applyAction(navy, upgrade);
    expect(order.ok, order.error).toBe(true);
    expect(order.state.units[0]).toMatchObject(quickMode ? { type: "bomber" } : { navalTraining: { unitType: "bomber" } });
  });

  it("已掌握全部有效科技时，纪念碑可建，遗迹不再发放科技", () => {
    const game = battlefield();
    const unit = addUnit(game, 0, "warrior", 4, 4);
    const tile = game.tiles[52];
    tile.ruin = true;
    const player = game.players[0];
    player.technologies = ACTIVE_TECHNOLOGIES.map(t => t.id);
    expect(monumentReady(game, player, "towerOfWisdom")).toBe(true);
    // Four outcomes would include technology in slot 2 if previews were eligible.
    expect(hashSeed(`${game.options.seed}:ruin:${tile.id}`) % 4).toBe(2);
    const result = applyAction(game, { type: "EXAMINE", unitId: unit.id });
    expect(result.ok).toBe(true);
    expect(result.state.players[0].technologies).toEqual(player.technologies);
  });
});
