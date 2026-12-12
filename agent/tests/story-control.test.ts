import { describe, expect, it } from "vitest";
import {
  applyAction, getCityBaseIncome, getCityIncome, getIncome, getReachableTiles, getTechCost, unitAt,
  validateAction, type GameState,
} from "../../src/game";
import { getCityControl, getDivertedIncome } from "../../src/game/story/control";
import { getCampaignView } from "../../src/game/story/campaign";
import { affectsHomeFront } from "../../src/store/actionPlayback";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { addUnit, newGame } from "./helpers";

const start = () => newGame({ scenario: "story", civilization: "imperia", quickMode: true });
const town = (s: GameState, name = "镜川") => s.cities.find(c => c.name === name)!;
const view = (s: GameState, name?: string) => getCityControl(s, town(s, name))!;
function pass(s: GameState) {
  const result = applyAction(s, { type: "END_TURN" });
  expect(result.ok, result.error).toBe(true);
  return result.state;
}
function nextRound(s: GameState) {
  let next = pass(s);
  while (next.currentPlayer !== 0) next = pass(next);
  return next;
}
function deployOffRoad(s: GameState, name: string, player: number) {
  const spot = town(s, name).territory.map(i => s.tiles[i]).find(t => !t.cityId && !t.road &&
    !t.building && !unitAt(s, t) && (t.terrain === "plain" || t.terrain === "forest"))!;
  return addUnit(s, player, "warrior", spot.x, spot.y);
}

// 衡宁 — (17,26) — 砾都 — (19,26) — (20,27) — 扬浦。
// 砾都东侧的道路只影响扬浦，在其正南可另铺一条路。
const tile = (s: GameState, x: number, y: number) => s.tiles[y * s.options.size + x];
const cut = (s: GameState) => addUnit(s, 1, "warrior", 19, 26);
const clear = { blockaded: false, recipient: null, tax: 0 };

describe("城市控制与税款", () => {
  it("帝国开局 14 座边城控制度 20%，小额税款取整为零，五国首都均从 80% 起步", () => {
    const s = start();
    const frontier = s.cities.filter(c => c.owner === 0 && c.control!.value < 30);
    expect(frontier).toHaveLength(14);
    for (const c of frontier) {
      expect(c.connected).toBe(false);
      const base = getCityBaseIncome(s, c.id);
      expect(base).toBeGreaterThan(0);
      expect(view(s, c.name)).toMatchObject({
        ...clear, unconnected: true, besieged: false, limit: 70, value: 20, weak: true,
        base, retained: 0, lost: base,
      });
      expect(getCityIncome(s, c.id)).toBe(0);
    }
    for (const p of s.players) {
      const capital = s.cities.find(c => c.capitalOf === p.id)!;
      const base = getCityBaseIncome(s, capital.id);
      expect(view(s, capital.name)).toMatchObject({
        ...clear, unconnected: false, limit: 80, value: 80, weak: false, base, retained: Math.floor(base * 0.8),
      });
      expect(getCityIncome(s, capital.id)).toBe(Math.floor(base * 0.8));
      expect(getDivertedIncome(s, p.id)).toBe(0);
    }
  });

  it.each([["镜川", 70], ["扬浦", 80]] as const)("%s 在交通上限内逐点计税，只在最后一步向下取整", (name, limit) => {
    const s = start();
    const c = town(s, name);
    for (const base of [1, 2, 3, 4, 5, 7, 10, 13]) {
      c.population = Math.min(0, base - c.level);
      c.incomeBonus = Math.max(0, base - c.level);
      for (const local of [0, 20, 29, 30, 59, 60, 69, 70, 85, 100]) {
        c.control!.value = local;
        const value = Math.min(local, limit);
        const retained = Math.floor(base * value / 100);
        expect(view(s, name)).toMatchObject({
          ...clear, unconnected: limit === 70, limit, value, weak: value < 30, base, retained, lost: base - retained,
        });
        expect(getCityIncome(s, c.id)).toBe(retained);
      }
    }
  });

  it("未通路税款的预览、读档与下回合实收一致，差额流失", () => {
    const s = start();
    const baseline = nextRound(s);
    const income = getIncome(s, 0);
    town(s, "孤泉").incomeBonus = 8;
    const loaded = deserializeGame(serializeGame(s));
    expect(view(loaded, "孤泉")).toMatchObject({ ...clear, unconnected: true, value: 20, base: 10, retained: 2, lost: 8 });
    expect(getIncome(loaded, 0)).toBe(income + 2);
    const next = nextRound(loaded);
    expect(next.players[0].resources - loaded.players[0].resources).toBe(getIncome(next, 0));
    expect(next.players[0].resources).toBe(baseline.players[0].resources + 2);
    for (const p of next.players) expect(getDivertedIncome(next, p.id)).toBe(0);
  });

  it("未通路的驻军恢复控制度，到 70 即停", () => {
    const s = start();
    const c = town(s);
    c.control!.value = 66;
    addUnit(s, c.owner!, "warrior", c.x, c.y);
    expect(view(s)).toMatchObject({ value: 66, limit: 70, delta: 4 });
    const next = nextRound(s);
    expect(view(next)).toMatchObject({ value: 70, delta: 0 });
    expect(town(next).control!.value).toBe(70);
  });

  it.each([
    ["镜川", false, 0], ["扬浦", false, 10], ["镜川", true, 10], ["扬浦", true, 15],
  ] as const)("%s 驻军 %s，每轮恢复 %i 点，预览与结算一致", (name, guard, delta) => {
    const s = start();
    const c = town(s, name);
    c.control!.value = 45;
    if (guard) addUnit(s, c.owner!, "warrior", c.x, c.y);
    expect(view(s, name)).toMatchObject({ value: 45, garrison: guard, delta });
    const next = nextRound(s);
    expect(view(next, name).value).toBe(45 + delta);
    expect(town(next, name).control!.value).toBe(45 + delta);
  });

  it("铺通孤泉后按轮恢复，控制度达到 30 时同步恢复征兵、科研计费和任务进度", () => {
    let s = start();
    const choiceId = getCampaignView(s, 0)!.choices[1].id;
    const decision = applyAction(s, { type: "STORY_CHOICE", choiceId });
    expect(decision.ok, decision.error).toBe(true);
    s = decision.state;
    const c = town(s, "孤泉");
    const train = { type: "TRAIN" as const, cityId: c.id, unitType: "defender" as const };
    const progress = getCampaignView(s, 0)!.progress;
    const cost = getTechCost(s, 0, "hunting");
    for (const [x, y] of [[17, 28], [16, 29]]) {
      expect(view(s, c.name)).toMatchObject({ ...clear, unconnected: true, value: 20, limit: 70, retained: 0, lost: 2 });
      expect(validateAction(s, train)).toContain("失联");
      expect(getCampaignView(s, 0)!.progress).toBe(progress);
      const road = applyAction(s, { type: "ROAD", tileId: tile(s, x, y).id });
      expect(road.ok, road.error).toBe(true);
      s = road.state;
    }
    expect(town(s, c.name).connected).toBe(true);
    expect(view(s, c.name)).toMatchObject({
      ...clear, unconnected: false, limit: 80, value: 20, weak: true, retained: 0, lost: 2, delta: 10,
    });
    expect(validateAction(s, train)).toContain("失联");
    expect(getTechCost(s, 0, "hunting")).toBe(cost);
    s = nextRound(s);
    expect(view(s, c.name)).toMatchObject({ value: 30, weak: false, delta: 10 });
    expect(validateAction(s, train)).toBeNull();
    const recovered = getTechCost(s, 0, "hunting");
    expect(getCampaignView(s, 0)!.progress).toBe(progress + 1);
    town(s, c.name).control!.value = 29;
    expect(getTechCost(s, 0, "hunting")).toBe(recovered - 1);
    expect(getCampaignView(s, 0)!.progress).toBe(progress);
    expect(getCityIncome(s, c.id)).toBe(0);
  });

  it("扬浦被截断即按 20 点控制度征税、征兵、科研和建设任务，撤军立即恢复原值", () => {
    const initial = start();
    const choiceId = getCampaignView(initial, 0)!.choices[0].id;
    const decision = applyAction(initial, { type: "STORY_CHOICE", choiceId });
    expect(decision.ok, decision.error).toBe(true);
    const field = tile(decision.state, 21, 27);
    town(decision.state, "扬浦").population = 0; // 不让农场触发升级，保留税基 2。
    field.resource = "crop";
    const build = applyAction(decision.state, { type: "BUILD", building: "farm", tileId: field.id });
    expect(build.ok, build.error).toBe(true);
    const s = build.state;
    const c = town(s, "扬浦");
    const train = { type: "TRAIN" as const, cityId: c.id, unitType: "defender" as const };
    const progress = getCampaignView(s, 0)!.progress;
    const cost = getTechCost(s, 0, "hunting");
    const open = view(s, c.name);
    expect(open).toMatchObject({ ...clear, limit: 80, value: 80, base: 2, retained: 1, weak: false });
    expect(validateAction(s, train)).toBeNull();
    const blocker = cut(s);
    expect(view(s, c.name)).toMatchObject({
      blockaded: true, limit: 20, value: 20, weak: true, retained: 0, tax: 1, lost: 1,
    });
    expect(validateAction(s, train)).toContain("失联");
    expect(validateAction(s, { ...train, unitType: "warrior" })).toBeNull();
    expect(getTechCost(s, 0, "hunting")).toBe(cost - 1);
    expect(getCampaignView(s, 0)!.progress).toBe(progress - 1);
    s.units = s.units.filter(u => u !== blocker);
    expect(view(s, c.name)).toEqual(open);
    expect(validateAction(s, train)).toBeNull();
    expect(getTechCost(s, 0, "hunting")).toBe(cost);
    expect(getCampaignView(s, 0)!.progress).toBe(progress);
  });

  it("常规模式的高阶征兵到期时若遭封路会保留订单，绕行恢复后才交付", () => {
    const initial = newGame({ scenario: "story", civilization: "imperia", quickMode: false });
    const c = town(initial, "扬浦");
    const result = applyAction(initial, { type: "TRAIN", cityId: c.id, unitType: "defender" });
    expect(result.ok, result.error).toBe(true);
    let s = result.state;
    const order = town(s, c.name).training!;
    cut(s);
    while (s.round < order.readyRound) s = nextRound(s);
    expect(view(s, c.name)).toMatchObject({ blockaded: true, value: 20, weak: true });
    expect(town(s, c.name).training).toEqual(order);
    expect(unitAt(s, c)).toBeUndefined();
    const bypass = applyAction(s, { type: "ROAD", tileId: tile(s, 19, 27).id });
    expect(bypass.ok, bypass.error).toBe(true);
    expect(view(bypass.state, c.name)).toMatchObject({ ...clear, weak: false });
    const next = nextRound(bypass.state);
    expect(town(next, c.name).training).toBeUndefined();
    expect(unitAt(next, c)).toMatchObject({ owner: 0, type: "defender" });
  });

  it.each(["望川", "石渠", "海陵", "砂屿", "镜川"])("%s 辖区内即使敌军占优，也不额外施压或截税", name => {
    const s = start();
    const c = town(s, name);
    const id = s.players.find(p => p.id !== c.owner && !p.peaceWith.includes(c.owner!))!.id;
    const before = view(s, name);
    const income = getCityIncome(s, c.id);
    deployOffRoad(s, name, id);
    deployOffRoad(s, name, id);
    expect(view(s, name)).toMatchObject({ ...clear, delta: before.delta });
    expect(getCityIncome(s, c.id)).toBe(income);
    const next = nextRound(s);
    expect(view(next, name)).toMatchObject({ ...clear, value: before.value + before.delta });
    expect(getDivertedIncome(next, id)).toBe(0);
  });

  it("踏上必经道路立即分税，预览、存档、两国实际回合收入和年表一致", () => {
    const initial = start();
    const c = town(initial, "扬浦");
    c.incomeBonus = 5;
    const guest = addUnit(initial, 1, "warrior", 19, 27);
    const before = pass(initial);
    const move = applyAction(before, { type: "MOVE", unitId: guest.id, to: tile(before, 19, 26).id });
    expect(move.ok, move.error).toBe(true);
    const s = move.state;
    expect(getCityBaseIncome(s, c.id)).toBe(7);
    expect(view(before, "扬浦")).toMatchObject({ value: 80, retained: 5, lost: 2 });
    expect(view(s, "砾都")).toMatchObject(clear);
    const snapshot = serializeGame(s);
    expect(view(s, "扬浦")).toMatchObject({
      limit: 20, value: 20, delta: 0, weak: true, roadId: tile(s, 19, 26).id,
      blockaded: true, unconnected: false, besieged: false, recipient: 1, base: 7, tax: 3, retained: 1, lost: 3,
    });
    expect(getCityIncome(s, c.id)).toBe(1);
    expect(getDivertedIncome(s, 1)).toBe(3);
    expect(getIncome(s, 0)).toBe(getIncome(before, 0) - 4);
    expect(getIncome(s, 1)).toBe(getIncome(before, 1) + 3);
    expect(serializeGame(s)).toBe(snapshot);
    const loaded = deserializeGame(snapshot);
    expect(view(loaded, "扬浦")).toEqual(view(s, "扬浦"));
    expect(town(loaded, "扬浦").control!.value).toBe(80);
    expect(loaded.story!.controlLog).toContainEqual({ cityId: c.id, owner: 0, round: s.round, value: 20, recipient: 1 });
    const ownerTurn = nextRound(loaded);
    const unblocked = nextRound(before);
    expect(view(ownerTurn, "扬浦")).toMatchObject({ value: 20, recipient: 1, tax: 3, retained: 1 });
    expect(view(unblocked, "扬浦")).toMatchObject({ value: 80, retained: 5 });
    expect(ownerTurn.players[0].resources - loaded.players[0].resources).toBe(getIncome(ownerTurn, 0));
    expect(ownerTurn.players[0].resources).toBe(unblocked.players[0].resources - 4);
    const occupierTurn = pass(ownerTurn);
    expect(occupierTurn.players[1].resources - ownerTurn.players[1].resources).toBe(getIncome(ownerTurn, 1));
    expect(occupierTurn.players[1].resources).toBe(pass(unblocked).players[1].resources + 3);
    const restored = deserializeGame(serializeGame(occupierTurn));
    expect(getCampaignView(restored, 1)!.history.some(e => e.text.includes("扬浦") && e.text.includes("截税"))).toBe(true);
  });

  it("断路暂停恢复，不扣人口或永久控制，守军不能抵消封锁", () => {
    let s = start();
    const c = town(s, "扬浦");
    c.incomeBonus = 4;
    c.control!.value = 68;
    addUnit(s, 0, "warrior", c.x, c.y);
    const blocker = cut(s);
    for (let i = 0; i < 6; i++) {
      expect(view(s, c.name)).toMatchObject({
        value: 20, delta: 0, garrison: true, blockaded: true, recipient: 1,
        base: 6, tax: 3, retained: 1, lost: 2,
      });
      expect(getCityIncome(s, c.id)).toBe(1);
      s = nextRound(s);
    }
    expect(town(s, c.name)).toMatchObject({ owner: 0, connected: true, population: c.population, control: { value: 68 } });
    s.units = s.units.filter(u => u.id !== blocker.id);
    expect(view(s, c.name)).toMatchObject({ ...clear, limit: 80, value: 68, delta: 12, retained: 4 });
    expect(getDivertedIncome(s, 1)).toBe(0);
    expect(view(nextRound(s), c.name)).toMatchObject({ value: 80, delta: 0, retained: 4 });
  });

  it("控制度低于 20 时，截路不会抬升控制度或实收，截税方仍收原税基的一半", () => {
    const s = start();
    const c = town(s, "扬浦");
    c.control!.value = 13;
    c.incomeBonus = 8;
    cut(s);
    expect(view(s, c.name)).toMatchObject({
      limit: 20, value: 13, delta: 0, weak: true, recipient: 1, retained: 1, tax: 5, lost: 4,
    });
    expect(getCityIncome(s, c.id)).toBe(1);
    expect(getDivertedIncome(s, 1)).toBe(5);
    expect(view(nextRound(s), c.name)).toMatchObject({ value: 13, retained: 1 });
  });

  it("同一条上游道路截断两座城，按城分别取整，收税方不重复计入", () => {
    const s = start();
    town(s, "扬浦").incomeBonus = 1;
    town(s, "砾都").incomeBonus = 1;
    addUnit(s, 1, "warrior", 17, 26);
    for (const name of ["砾都", "扬浦"]) {
      expect(view(s, name)).toMatchObject({ blockaded: true, recipient: 1, base: 3, tax: 1, retained: 0, lost: 2 });
      expect(getCityIncome(s, town(s, name).id)).toBe(0);
    }
    expect(getDivertedIncome(s, 1)).toBe(2);
  });

  it("多国分段占据同一路线时，每城只向从该城出发先遇到的一方分税", () => {
    const s = start();
    town(s, "扬浦").incomeBonus = 8;
    const downstream = cut(s);
    addUnit(s, 3, "warrior", 17, 26);
    expect(view(s, "扬浦")).toMatchObject({ recipient: 1, tax: 5, retained: 2, lost: 3 });
    expect(view(s, "砾都")).toMatchObject({ recipient: 3, tax: 1 });
    s.units.reverse();
    expect(getDivertedIncome(s, 1)).toBe(5);
    expect(getDivertedIncome(s, 3)).toBe(1);
    s.units = s.units.filter(u => u !== downstream);
    expect(view(s, "扬浦")).toMatchObject({ recipient: 3, tax: 5 });
    expect(getDivertedIncome(s, 1)).toBe(0);
    expect(getDivertedIncome(s, 3)).toBe(6);
  });

  it("两条平行路各被一国占住才分税，任意一方离开即止税", () => {
    const s = start();
    tile(s, 19, 27).road = true;
    const main = cut(s);
    expect(view(s, "扬浦")).toMatchObject({ ...clear, retained: 1, delta: 0 });
    const bypass = addUnit(s, 3, "warrior", 19, 27);
    const report = view(s, "扬浦");
    expect(report).toMatchObject({ blockaded: true, tax: 1, delta: 0 });
    expect(getDivertedIncome(s, 1) + getDivertedIncome(s, 3)).toBe(1);
    s.units.reverse();
    expect(view(s, "扬浦")).toEqual(report);
    for (const unit of [main, bypass]) {
      const open = { ...s, units: s.units.filter(u => u !== unit) };
      expect(view(open, "扬浦")).toMatchObject({ ...clear, retained: 1, delta: 0 });
    }
  });

  it("石渠的桥梁也是交通节点，敌军占桥才触发截税", () => {
    const s = start();
    const bridge = tile(s, 10, 13);
    Object.assign(bridge, { terrain: "shallow", building: "bridge", bridgeAxis: "westEast", road: false });
    expect(view(s, "石渠")).toMatchObject(clear);
    addUnit(s, 0, "warrior", bridge.x, bridge.y);
    expect(view(s, "石渠")).toMatchObject({ blockaded: true, recipient: 0, tax: 1, value: 20, delta: 0 });
    expect(getDivertedIncome(s, 0)).toBe(1);
  });

  it("丰化港是海陵与首都间的必经港口，敌舰停港不能代替占路", () => {
    const s = start();
    const port = town(s, "丰化").territory.map(i => s.tiles[i]).find(t => t.building === "port")!;
    addUnit(s, 0, "scout", port.x, port.y);
    expect(view(s, "海陵")).toMatchObject({ ...clear, delta: 0 });
    expect(getDivertedIncome(s, 0)).toBe(0);
  });

  it("隐身、欠费和已签和约的军队占据必经道路也不截税", () => {
    const s = start();
    const blocker = cut(s);
    blocker.hidden = true;
    expect(view(s, "扬浦")).toMatchObject({ ...clear, delta: 0 });
    blocker.hidden = false;
    blocker.upkeep = "suspended";
    expect(view(s, "扬浦")).toMatchObject({ ...clear, delta: 0 });
    delete blocker.upkeep;
    blocker.owner = 4;
    expect(view(s, "扬浦")).toMatchObject({ ...clear, delta: 0 });
  });

  it("撤回同一辖区的普通地块、签和约或另铺道路均即时止税", () => {
    const initial = start();
    const guest = cut(initial);
    const standby = addUnit(initial, 1, "warrior", 20, 26);
    const s = nextRound(initial);
    expect(view(s, "扬浦").recipient).toBe(1);
    const road = applyAction(s, { type: "ROAD", tileId: tile(s, 19, 27).id });
    const enemyTurn = pass(s);
    const outside = tile(s, 19, 27).id;
    expect(getReachableTiles(enemyTurn, guest.id)).toContain(outside);
    const move = applyAction(enemyTurn, { type: "MOVE", unitId: guest.id, to: outside });
    enemyTurn.players[1].peaceOffers.push(0);
    const treaty = applyAction(enemyTurn, { type: "PEACE", targetPlayer: 0 });
    for (const result of [move, treaty, road]) {
      expect(result.ok, result.error).toBe(true);
      expect(view(result.state, "扬浦")).toMatchObject({ ...clear, limit: 80, value: 80, weak: false, retained: 1 });
      expect(getDivertedIncome(result.state, 1)).toBe(0);
      expect(getCityIncome(result.state, town(s, "扬浦").id)).toBe(1);
      expect(view(deserializeGame(serializeGame(result.state)), "扬浦")).toMatchObject(clear);
    }
    const back = applyAction(move.state, { type: "MOVE", unitId: standby.id, to: tile(s, 19, 26).id });
    expect(back.ok, back.error).toBe(true);
    expect(view(back.state, "扬浦")).toMatchObject({ value: 20, blockaded: true, recipient: 1, tax: 1 });
  });

  it("两港间可走水路时陆路被占也不能截税，水路不通后才算全断", () => {
    const s = start();
    cut(s);
    expect(view(s, "扬浦").recipient).toBe(1);
    // 两港相隔一格，只有经中间的浅水才能绕行。
    for (const x of [18, 19, 20]) {
      const water = tile(s, x, 28);
      water.terrain = "shallow";
      water.building = x === 19 ? null : "port";
    }
    expect(view(s, "扬浦")).toMatchObject({ ...clear, value: 80, retained: 1 });
    expect(getDivertedIncome(s, 1)).toBe(0);
    tile(s, 19, 28).terrain = "plain";
    expect(view(s, "扬浦")).toMatchObject({ blockaded: true, recipient: 1, tax: 1 });
  });

  it("原本未通首都的城市保持控制，敌军驻扎当地道路不产生税权", () => {
    const s = start();
    const c = town(s, "丹阳");
    expect(c.connected).toBe(false);
    const road = c.territory.map(i => s.tiles[i]).find(t => t.road && !unitAt(s, t))!;
    addUnit(s, 1, "warrior", road.x, road.y);
    expect(view(s, c.name)).toMatchObject({
      ...clear, unconnected: true, limit: 70, value: 70, retained: 1, lost: 1, delta: 0,
    });
    expect(view(nextRound(s), c.name)).toMatchObject({ ...clear, value: 70 });
    c.control!.value = 62;
    expect(view(s, c.name)).toMatchObject({ value: 62, delta: 0 });
    expect(view(nextRound(s), c.name)).toMatchObject({ value: 62 });
    addUnit(s, 1, "warrior", c.x, c.y);
    expect(view(s, c.name)).toMatchObject({
      ...clear, besieged: true, unconnected: false, base: 0, retained: 0, lost: 0, limit: 0, value: 0, delta: 0,
    });
    expect(getCityIncome(s, c.id)).toBe(0);
  });

  it("围城优先于断路，即刻清零实际控制和税收，解围后重新判断通路", () => {
    const s = start();
    const c = town(s, "扬浦");
    const blocker = cut(s);
    expect(view(s, c.name).tax).toBe(1);
    const besieger = addUnit(s, 1, "warrior", c.x, c.y);
    expect(view(s, c.name)).toMatchObject({
      ...clear, besieged: true, limit: 0, value: 0, weak: true, delta: 0,
    });
    expect(getCityIncome(s, c.id)).toBe(0);
    expect(getCityBaseIncome(s, c.id)).toBe(0);
    expect(getDivertedIncome(s, 1)).toBe(0);
    const next = nextRound(s);
    expect(view(next, c.name)).toMatchObject({ value: 0, besieged: true });
    next.units = next.units.filter(u => u.id !== besieger.id);
    expect(view(next, c.name)).toMatchObject({ value: 20, blockaded: true, tax: 1 });
    next.units = next.units.filter(u => u.id !== blocker.id);
    expect(view(next, c.name)).toMatchObject({ ...clear, value: 80, weak: false, retained: 1 });
  });

  it("已接首都的失联城市只能征召国民步兵，驻军后逐轮恢复地方税收", () => {
    const s = start();
    const c = town(s, "扬浦");
    expect(c.connected).toBe(true);
    const cost = getTechCost(s, c.owner!, "hunting");
    c.control!.value = 25;
    expect(getTechCost(s, c.owner!, "hunting")).toBeLessThan(cost);
    c.incomeBonus = 1;
    s.currentPlayer = c.owner!;
    expect(validateAction(s, { type: "TRAIN", cityId: c.id, unitType: "defender" })).toContain("失联");
    const guard = applyAction(s, { type: "TRAIN", cityId: c.id, unitType: "warrior" });
    expect(guard.ok, guard.error).toBe(true);
    expect(view(guard.state, c.name)).toMatchObject({ ...clear, unconnected: false, retained: 0, lost: 3, delta: 15 });
    const recovered = nextRound(guard.state);
    expect(view(recovered, c.name)).toMatchObject({ ...clear, unconnected: false, value: 40, retained: 1, lost: 2 });
    expect(getCityIncome(recovered, c.id)).toBe(1);
    const growing = nextRound(recovered);
    expect(view(growing, c.name)).toMatchObject({ value: 55, retained: 1, lost: 2 });
    expect(getCityIncome(nextRound(growing), c.id)).toBe(2);
  });

  it("旧存档丢弃原辖区兵力产生的税权，按实际道路重算，保留原有年表", () => {
    const s = start();
    delete s.story!.roadTax;
    const c = town(s);
    deployOffRoad(s, c.name, 1);
    c.control = { value: 25, recipient: 1 };
    const entry = { round: s.round, owner: c.owner!, cityId: c.id, value: 25, recipient: 1 };
    s.story!.controlLog = [entry];
    cut(s);
    const loaded = deserializeGame(serializeGame(s));
    expect(loaded.story!.roadTax).toBe(true);
    expect(loaded.story!.controlLog).toContainEqual(entry);
    expect(town(loaded).control).toEqual({ value: 25, recipient: null });
    expect(view(loaded)).toMatchObject(clear);
    expect(view(loaded, "扬浦")).toMatchObject({ blockaded: true, recipient: 1, tax: 1 });
    expect(getDivertedIncome(loaded, 1)).toBe(1);
    expect(view(deserializeGame(serializeGame(loaded)), "扬浦")).toEqual(view(loaded, "扬浦"));
    // 旧版只能在控制度不足 60 时生成辖区税权。
    c.control.value = 60;
    expect(() => deserializeGame(serializeGame(s))).toThrow(/截税/);
  });

  it("真实占领清除原截税权并重新治理", () => {
    const s = start();
    const c = town(s);
    s.currentPlayer=1; s.round=2;
    const unit=addUnit(s,1,"warrior",c.x,c.y);
    unit.capturedTurn=1;
    c.control!.value=20;
    const result=applyAction(s,{type:"CAPTURE",unitId:unit.id});
    expect(result.ok,result.error).toBe(true);
    expect(town(result.state)).toMatchObject({owner:1,control:{value:20,recipient:null}});
    expect(view(nextRound(result.state)).value).toBe(30);
  });

  it("新旧存档都拒绝控制度越界、收税者越界或向自己截税", () => {
    for (const legacy of [true, false]) {
      const s = start();
      if (legacy) delete s.story!.roadTax;
      for (const value of [-1, 100.2, 101]) {
        town(s).control!.value = value;
        expect(() => deserializeGame(serializeGame(s))).toThrow(/控制度/);
      }
      for (const recipient of [-1, town(s).owner, s.players.length]) {
        town(s).control = { value: 20, recipient };
        expect(() => deserializeGame(serializeGame(s))).toThrow(/截税/);
      }
    }
  });

  it("新存档拒绝未部署、仅占普通地块或冒领他国截税的记录", () => {
    const s = start();
    const c = town(s, "扬浦");
    c.control = { value: 20, recipient: 2 };
    expect(() => deserializeGame(serializeGame(s))).toThrow(/截税/);
    deployOffRoad(s, c.name, 2);
    expect(() => deserializeGame(serializeGame(s))).toThrow(/截税/);
    cut(s);
    expect(() => deserializeGame(serializeGame(s))).toThrow(/截税/);
    c.control.recipient = 1;
    expect(view(deserializeGame(serializeGame(s)), c.name).recipient).toBe(1);
  });

  it("自由和公平玩法不启用控制度和截税", () => {
    for (const scenario of ["free","fair"] as const) {
      const s=newGame({scenario});
      expect(getCityControl(s,s.cities[0])).toBeNull();
      expect(getDivertedIncome(s,0)).toBe(0);
    }
  });

  it("简报关注进出本土的外军，略过第三国国内调动", () => {
    const s=start();
    s.currentPlayer=1;
    const u=s.units.find(unit=>unit.owner===1)!;
    const move={type:"MOVE" as const,unitId:u.id,to:town(s,"石渠").territory[0]};
    expect(affectsHomeFront(s,s,move)).toBe(false);
    expect(affectsHomeFront(s,s,{...move,to:town(s,"孤泉").territory[0]})).toBe(true);
    Object.assign(u,{x:town(s,"孤泉").x,y:town(s,"孤泉").y});
    expect(affectsHomeFront(s,s,move)).toBe(true);
  });
});
