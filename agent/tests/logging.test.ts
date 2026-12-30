import { describe, expect, it } from "vitest";
import {
  applyAction, canBuild, getActiveUpkeep, getAvailableActions, getIncomeBreakdown, getLoggingYield, type Action, type GameState,
} from "../../src/game";
import { planStructurePlayback } from "../../src/store/structurePlayback";
import { addCity, addUnit, battlefield } from "./helpers";

const at = (x: number, y: number) => y * 12 + x;
const site = at(2, 1);
const build = { type: "BUILD", tileId: site, building: "lumberHut" } as const;
const end = { type: "END_TURN" } as const;

function act(s: GameState, action: Action) {
  const result = applyAction(s, action);
  expect(result.ok, result.error).toBe(true);
  return result.state;
}

function forest() {
  const s = battlefield();
  s.tiles[site].terrain = "forest";
  return s;
}

const cycle = (s: GameState) => act(act(s, end), end);

describe("伐木场", () => {
  it("林业只允许建场采伐，旧版即时砍伐命令无效", () => {
    const s = forest();
    s.players[0].technologies = ["hunting", "forestry"];
    const actions = getAvailableActions(s).filter(a => "tileId" in a && a.tileId === site);
    expect(actions).toEqual([build]);
    const oldOrder = { type: "CLEAR_FOREST", tileId: site };
    // An older worker can still submit a retired order at runtime.
    const result = applyAction(s, oldOrder as Action);
    expect(result.ok).toBe(false);
    expect(result.state).toBe(s);
    expect(s.tiles[site].terrain).toBe("forest");
    expect(s.players[0].resources).toBe(100);
  });

  it("要求林业、森林、视野和 3 星，直接在野兽上建造会消耗资源", () => {
    const s = forest();
    s.tiles[site].resource = "animal";
    expect(canBuild(s, 0, "lumberHut")).toBe(false);
    s.players[0].technologies = s.players[0].technologies.filter(id => id !== "forestry");
    expect(applyAction(s, build).ok).toBe(false);
    s.players[0].technologies.push("forestry");
    s.players[0].visible = [];
    expect(applyAction(s, build).ok).toBe(false);
    s.players[0].visible = [site];
    s.players[0].resources = 2;
    expect(applyAction(s, build).ok).toBe(false);
    s.players[0].resources = 3;
    const built = act(s, build);
    expect(built.players[0].resources).toBe(0);
    expect(built.tiles[site]).toMatchObject({ terrain: "forest", resource: null, loggingTurns: 0 });
    expect(built.cities[0].population).toBe(0);
    expect(s.tiles[site].resource).toBe("animal");
    built.players[0].resources = 100;
    for (const type of ["HARVEST", "BURN_FOREST", "GROW_FOREST"] as const)
      expect(applyAction(built, { type, tileId: site }).ok).toBe(false);
  });

  it("仅在下三个己方回合开始时到账 2、3、3，末次清林保留道路和驻军", () => {
    let s = forest();
    s.tiles[site].road = true;
    const unit = addUnit(s, 0, "warrior", 2, 1);
    const base = getIncomeBreakdown(s, 0).total;
    s = act(s, build);
    for (const [paid, amount] of [2, 3, 3, 0].entries()) {
      const cashAfterUpkeep = s.players[0].resources - getActiveUpkeep(s, 0);
      const earned = s.players[0].stats.resourcesEarned;
      expect(getLoggingYield(s.tiles[site])).toBe(amount);
      expect(getIncomeBreakdown(s, 0)).toMatchObject({ logging: amount, total: base + amount });
      const before = act(s, end);
      expect(before.players[0].resources).toBe(cashAfterUpkeep);
      expect(getIncomeBreakdown(before, 1).logging).toBe(0);
      s = act(before, end);
      expect(s.players[0].resources).toBe(cashAfterUpkeep + base + amount);
      expect(s.players[0].stats.resourcesEarned).toBe(earned + base + amount);
      if (amount) expect(before.tiles[site].loggingTurns).toBe(paid);
      if (paid < 2) {
        expect(s.tiles[site]).toMatchObject({ terrain: "forest", building: "lumberHut", loggingTurns: paid + 1 });
      } else {
        expect(s.tiles[site]).toMatchObject({ terrain: "plain", building: null, resource: null, road: true, owner: 0 });
        expect(s.tiles[site]).not.toHaveProperty("loggingTurns");
        expect(s.tiles[site]).not.toHaveProperty("builtTurn");
        expect(s.units.find(u => u.id === unit.id)).toMatchObject({ x: 2, y: 1 });
      }
      const change = planStructurePlayback(before, s).structures.get(site);
      if (paid === 2) expect(change).toMatchObject({ scenery: "sink", road: null });
      else expect(change).toBeUndefined();
    }
  });

  it("不同国家和不同回合建造的伐木场各自计时，收益可叠加", () => {
    let s = forest();
    const second = at(2, 2), other = at(10, 9);
    s.tiles[second].terrain = s.tiles[other].terrain = "forest";
    s = act(act(s, build), end);
    expect(s.players[1].resources).toBe(100);
    s = act(s, { ...build, tileId: other });
    s = act(s, end);
    expect(s.tiles[other].loggingTurns).toBe(0);
    s = act(s, { ...build, tileId: second });
    expect(getIncomeBreakdown(s, 0).logging).toBe(5);
    expect(getIncomeBreakdown(s, 1).logging).toBe(2);
    s = cycle(cycle(s));
    expect(s.tiles[site].terrain).toBe("plain");
    expect(s.tiles[second].loggingTurns).toBe(2);
    expect(s.tiles[other].loggingTurns).toBe(2);
    expect(getIncomeBreakdown(s, 0).logging).toBe(3);
    expect(getIncomeBreakdown(s, 1).logging).toBe(3);
  });

  it.each([0, 1, 2])("已结算 %i 次时拆除不退款，已开采的森林不能反复利用", paid => {
    let s = act(forest(), build);
    for (let i = 0; i < paid; i++) s = cycle(s);
    const after = act(s, { type: "DESTROY", tileId: site });
    expect(after.players[0].resources).toBe(s.players[0].resources);
    expect(after.tiles[site]).not.toHaveProperty("loggingTurns");
    expect(after.tiles[site].terrain).toBe(paid ? "plain" : "forest");
    expect(canBuild(after, site, "lumberHut")).toBe(paid === 0);
    expect(getIncomeBreakdown(after, 0).logging).toBe(0);
  });

  it("城市易手后仅将未到账部分交给新领主", () => {
    let s = battlefield();
    addCity(s, 6, 6, 0);
    const id = at(7, 6);
    s.tiles[id].terrain = "forest";
    s = cycle(act(s, { ...build, tileId: id }));
    s = act(s, end);
    const unit = addUnit(s, 1, "warrior", 6, 6);
    unit.capturedTurn = s.round - 1;
    s = act(s, { type: "CAPTURE", unitId: unit.id });
    expect(s.tiles[id]).toMatchObject({ owner: 1, loggingTurns: 1 });
    expect(getIncomeBreakdown(s, 0).logging).toBe(0);
    for (const paid of [1, 2]) {
      expect(getIncomeBreakdown(s, 1).logging).toBe(3);
      s = act(s, end);
      expect(s.tiles[id].loggingTurns).toBe(paid);
      s = act(s, end);
    }
    expect(getIncomeBreakdown(s, 1).logging).toBe(0);
    expect(s.tiles[id]).toMatchObject({ terrain: "plain", building: null, owner: 1 });
  });

  it("造林再采伐正好收回成本，无额外发展度或星数", () => {
    const control = battlefield();
    const replanted = act(act(control, { type: "GROW_FOREST", tileId: site }), build);
    const finish = (s: GameState) => cycle(cycle(cycle(s)));
    const after = finish(replanted);
    expect(after.players[0].resources).toBe(finish(control).players[0].resources);
    expect(after.cities[0].population).toBe(0);
    expect(after.tiles[site]).toEqual(control.tiles[site]);
  });

  it("计分赛末轮仍结算当期款项，预告剔除无法到账的余款", () => {
    const s = forest();
    s.options.mode = "score";
    s.round = s.options.maxRounds - 1;
    const before = act(s, build);
    expect(getIncomeBreakdown(before, 0).logging).toBe(2);
    const last = cycle(before);
    expect(last.players[0].resources).toBe(97 + getIncomeBreakdown(before, 0).total);
    expect(last.tiles[site].loggingTurns).toBe(1);
    expect(getIncomeBreakdown(last, 0).logging).toBe(0);
  });

  it("计分赛最后一轮结束后不提前发放余款", () => {
    const s = forest();
    s.options.mode = "score";
    s.round = s.options.maxRounds;
    const final = cycle(act(s, build));
    expect(final.status).toBe("finished");
    expect(final.players[0].resources).toBe(97);
    expect(final.tiles[site]).toMatchObject({ terrain: "forest", loggingTurns: 0 });
  });
});
