import { describe, expect, it } from "vitest";
import {
  applyAction, getCityStats, getCityIncome, getIncome, getReachableTiles, getTechCost, unitAt,
  updateVisibility, validateAction, type GameState,
} from "../../src/game";
import { getCampaignView } from "../../src/game/story/campaign";
import { roadCuts } from "../../src/game/story/roadCuts";
import { affectsHomeFront } from "../../src/store/actionPlayback";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { addUnit, newGame } from "./helpers";

const start = () => newGame({ scenario: "story", civilization: "imperia", quickMode: true });
const town = (s: GameState, name = "镜川") => s.cities.find(c => c.name === name)!;
const view = (s: GameState, name?: string) => getCityStats(s, town(s, name));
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

// 中京—扬浦—柳梁。扬浦以南 (19,28) 是通往柳梁的必经点，东侧可绕行。
const tile = (s: GameState, x: number, y: number) => s.tiles[y * s.options.size + x];
const cut = (s: GameState) => addUnit(s, 1, "warrior", 19, 28);
const opening = { population: 1, connected: true, blockaded: false, capacity: 3, retained: 3 };
const blocked = { population: 0, connected: false, blockaded: true, capacity: 3, retained: 3 };

describe("通路与城市发展度", () => {
  it("普通道路接通时，两端各加 1 发展度，税收与科研费用维持原值", () => {
    let s = start();
    const before = getIncome(s, 0), cost = getTechCost(s, 0, "hunting");
    for (const [x, y] of [[16, 23], [16, 22]]) {
      expect(view(s, "漠海")).toMatchObject({ connected: false, population: 0, retained: 3 });
      expect(town(s, "中京").population).toBe(2);
      const road = applyAction(s, { type: "ROAD", tileId: tile(s, x, y).id });
      expect(road.ok, road.error).toBe(true);
      s = road.state;
    }
    expect(view(s, "漠海")).toMatchObject(opening);
    expect(town(s, "中京").population).toBe(3);
    expect(getIncome(s, 0)).toBe(before);
    expect(getTechCost(s, 0, "hunting")).toBe(cost);
    expect(view(nextRound(s), "漠海")).toMatchObject(opening);
  });

  it("敌军走上最后一条通路即时撤回两端各 1 点，多轮和读档保持，双方收入与训练不受影响", () => {
    const s = start();
    const unit = addUnit(s, 1, "warrior", 20, 28);
    const before = pass(s);
    const incomes = [getIncome(before, 0), getIncome(before, 1)];
    const cost = getTechCost(s, 0, "hunting");
    expect(view(before, "柳梁")).toMatchObject(opening);
    const move = applyAction(before, { type: "MOVE", unitId: unit.id, to: tile(s, 19, 28).id });
    expect(move.ok, move.error).toBe(true);
    let next = move.state;
    for (let i = 0; i < 3; i++) {
      expect(view(next, "柳梁")).toMatchObject({ ...blocked, roadId: tile(s, 19, 28).id });
      expect(town(next, "柳梁").connected).toBe(false);
      expect(view(next, "扬浦")).toMatchObject(opening);
      expect(town(next, "中京").population).toBe(1);
      expect(getCityIncome(next, town(next, "柳梁").id)).toBe(3);
      expect(getTechCost(next, 0, "hunting")).toBe(cost);
      expect([getIncome(next, 0), getIncome(next, 1)]).toEqual(incomes);
      const prev = next;
      next = nextRound(deserializeGame(serializeGame(next)));
      expect(next.players[0].resources - prev.players[0].resources).toBe(getIncome(next, 0));
    }
    expect(validateAction(next, { type: "TRAIN", cityId: town(next, "柳梁").id, unitType: "defender" })).toBeNull();
    expect(view(before, "柳梁")).toMatchObject(opening);
  });

  it("出城、议和或铺设绕路均补回两端的 1 点，再断路只扣一次", () => {
    const initial = start();
    const guest = cut(initial);
    const standby = addUnit(initial, 1, "warrior", 18, 28);
    const s = nextRound(initial);
    expect(view(s, "柳梁")).toMatchObject(blocked);
    const road = applyAction(s, { type: "ROAD", tileId: tile(s, 20, 28).id });
    const enemyTurn = pass(s);
    const outside = tile(s, 20, 28).id;
    expect(getReachableTiles(enemyTurn, guest.id)).toContain(outside);
    const move = applyAction(enemyTurn, { type: "MOVE", unitId: guest.id, to: outside });
    enemyTurn.players[1].peaceOffers.push(0);
    const treaty = applyAction(enemyTurn, { type: "PEACE", targetPlayer: 0 });
    for (const result of [move, treaty, road]) {
      expect(result.ok, result.error).toBe(true);
      expect(view(result.state, "柳梁")).toMatchObject(opening);
      expect(town(result.state, "中京").population).toBe(2);
      expect(view(deserializeGame(serializeGame(result.state)), "柳梁")).toMatchObject(opening);
    }
    const back = applyAction(move.state, { type: "MOVE", unitId: standby.id, to: tile(s, 19, 28).id });
    expect(back.ok, back.error).toBe(true);
    expect(view(back.state, "柳梁")).toMatchObject(blocked);
    expect(town(back.state, "中京").population).toBe(1);
  });

  it("同一上游路段中断两条连接，首都扣 2 点，每个城市扣 1 点", () => {
    const s = start();
    const guest = addUnit(s, 1, "warrior", 17, 26);
    const next = nextRound(s);
    for (const name of ["扬浦", "柳梁"]) expect(view(next, name)).toMatchObject(blocked);
    expect(town(next, "中京").population).toBe(0);
    next.units = next.units.filter(u => u.id !== guest.id);
    const restored = nextRound(next);
    expect(town(restored, "中京").population).toBe(2);
    for (const name of ["扬浦", "柳梁"]) expect(view(restored, name)).toMatchObject(opening);
  });

  it("多国分别占住两条平行路才断路，任一路恢复即可", () => {
    const s = start();
    tile(s, 20, 28).road = true;
    const main = cut(s);
    expect(view(nextRound(s), "柳梁")).toMatchObject(opening);
    const bypass = addUnit(s, 3, "warrior", 20, 28);
    const next = nextRound(s);
    expect(view(next, "柳梁")).toMatchObject(blocked);
    next.units.reverse();
    for (const unit of [main, bypass]) {
      const open = { ...next, units: next.units.filter(u => u.id !== unit.id) };
      expect(view(nextRound(open), "柳梁")).toMatchObject(opening);
    }
  });

  it("桥梁被占与陆路被占相同，港口停船保留通路", () => {
    const s = start();
    const bridge = tile(s, 10, 13);
    Object.assign(bridge, { terrain: "shallow", building: "bridge", bridgeAxis: "westEast", road: false });
    expect(view(s, "石渠").connected).toBe(true);
    addUnit(s, 0, "warrior", bridge.x, bridge.y);
    const port = town(s, "丰化").territory.map(i => s.tiles[i]).find(t => t.building === "port")!;
    addUnit(s, 0, "scout", port.x, port.y);
    const next = nextRound(s);
    expect(view(next, "石渠")).toMatchObject({ blockaded: true, population: 0, retained: 4 });
    expect(view(next, "海陵")).toMatchObject({ blockaded: false, connected: true, population: 1 });
  });

  it("港口提供合法绕路，最后一条航线失效才断路", () => {
    const s = start();
    cut(s);
    for (const [x, y] of [[18, 27], [18, 28], [19, 29]]) {
      const water = tile(s, x, y);
      water.terrain = "shallow";
      water.owner = 0;
      water.building = y === 28 ? null : "port";
    }
    expect(view(nextRound(s), "柳梁")).toMatchObject(opening);
    tile(s, 18, 28).terrain = "plain";
    expect(view(nextRound(s), "柳梁")).toMatchObject(blocked);
  });

  it.each(["hidden", "suspended", "treaty"])("隐蔽、停用或和约部队保留通路 %s", status => {
    const s = start();
    const unit = cut(s);
    if (status === "hidden") unit.hidden = true;
    else if (status === "suspended") unit.upkeep = "suspended";
    else unit.owner = 4;
    expect(view(pass(s), "柳梁")).toMatchObject(opening);
  });

  it.each(["望川", "石渠", "海陵", "砂屿", "镜川"])("%s 辖区驻军和路外敌军不改变连接", name => {
    const s = start();
    const c = town(s, name);
    const id = s.players.find(p => p.id !== c.owner && !p.peaceWith.includes(c.owner!))!.id;
    const before = view(s, name);
    deployOffRoad(s, name, id);
    deployOffRoad(s, name, id);
    expect(view(nextRound(s), name)).toEqual(before);
  });

  it("未接首都的道路被占仍保持原值", () => {
    const s = start();
    const c = town(s, "丹阳");
    const road = c.territory.map(i => s.tiles[i]).find(t => t.road && !unitAt(s, t))!;
    addUnit(s, 1, "warrior", road.x, road.y);
    expect(view(nextRound(s), c.name)).toMatchObject({ blockaded: false, connected: false, population: 0, retained: 3 });
  });

  it("升级后反复断开、恢复不重复获得发展度和升级奖励", () => {
    let s = start();
    const c = town(s, "柳梁");
    c.population = 2;
    const field = tile(s, 20, 31);
    field.resource = "fruit";
    const gain = applyAction(s, { type: "HARVEST", tileId: field.id });
    expect(gain.ok, gain.error).toBe(true);
    s = gain.state;
    expect(town(s, c.name)).toMatchObject({ level: 3, population: 0, pendingRewardLevels: [3] });
    s = applyAction(s, { type: "CITY_REWARD", cityId: c.id, reward: "resources" }).state;
    for (let n = 0; n < 2; n++) {
      const unit = cut(s);
      s = nextRound(s);
      expect(view(s, c.name)).toMatchObject({ level: 3, population: -1, capacity: 4, retained: 4 });
      s.units = s.units.filter(u => u.id !== unit.id);
      s = nextRound(s);
      expect(town(s, c.name)).toMatchObject({ level: 3, population: 0, pendingRewardLevels: [] });
    }
  });

  it("常规模式的高阶训练在断路期间照常交付", () => {
    const initial = newGame({ scenario: "story", civilization: "imperia", quickMode: false });
    const c = town(initial, "柳梁");
    initial.players[0].technologies.push("mathematics");
    const result = applyAction(initial, { type: "TRAIN", cityId: c.id, unitType: "catapult" });
    expect(result.ok, result.error).toBe(true);
    let s = result.state;
    const order = town(s, c.name).training!;
    cut(s);
    while (s.round < order.readyRound) s = nextRound(s);
    expect(view(s, c.name)).toMatchObject(blocked);
    expect(town(s, c.name).training).toBeUndefined();
    expect(unitAt(s, c)).toMatchObject({ owner: 0, type: "catapult" });
  });

  it("城中心被围停征，解围后按原等级收税", () => {
    const s = start();
    const c = town(s, "柳梁");
    const guest = addUnit(s, 1, "warrior", c.x, c.y);
    expect(view(s, c.name)).toMatchObject({ besieged: true, retained: 0 });
    s.units = s.units.filter(u => u !== guest);
    expect(view(s, c.name)).toMatchObject(opening);
  });

  it("旧版存档只移除一次旧通路增益，清理旧控制与分税记录", () => {
    const s = start();
    cut(s);
    const raw = JSON.parse(serializeGame(s));
    for (const c of raw.game.cities) {
      c.control = { value: 80, recipient: c.name === "柳梁" ? 1 : null };
      c.connectionRewarded = c.connected;
    }
    Object.assign(raw.game.story, { roadTax: true, controlLog: [] });
    const loaded = deserializeGame(JSON.stringify(raw));
    const saved = serializeGame(loaded);
    expect(saved).not.toMatch(/"control"|"controlLog"|"roadTax"|"connectionRewarded"/);
    for (const game of [loaded, deserializeGame(saved)]) {
      expect(view(game, "柳梁")).toMatchObject(blocked);
      expect(town(game, "中京").population).toBe(1);
      expect(roadCuts(game).size).toBe(1);
    }
  });

  it("续玩旧议案时纳入旧边城，保留已完成的任务进度", () => {
    const s = start();
    const choiceId = getCampaignView(s, 0)!.choices[0].id;
    const current = applyAction(s, { type: "STORY_CHOICE", choiceId }).state;
    const raw = JSON.parse(serializeGame(current));
    const city = raw.game.cities.find((c: { name: string }) => c.name === "春州");
    city.control = { value: 20, recipient: null };
    // The former weak district's mill was never counted toward this mission.
    const mill = raw.game.tiles[city.territory.find((id: number) => !raw.game.tiles[id].cityId && !raw.game.tiles[id].building)];
    Object.assign(mill, { terrain: "plain", resource: null, ruin: false, building: "sawmill" });
    const baseline = raw.game.story.mandates[0].baseline;
    baseline.levels -= city.level;
    baseline.ports--;
    baseline.works--;
    const loaded = deserializeGame(JSON.stringify(raw));
    expect(loaded.story!.mandates[0].baseline).toEqual(current.story!.mandates[0].baseline);
    expect(getCampaignView(loaded, 0)!.progress).toBe(getCampaignView(current, 0)!.progress);
    expect(deserializeGame(serializeGame(loaded))).toEqual(loaded);
  });

  it("封路国退出时清空其通路加成，原路立即恢复", () => {
    const s = start();
    cut(s);
    const turn = pass(s);
    expect(view(turn, "柳梁")).toMatchObject(blocked);
    expect(view(turn, "定衡").population).toBe(2);
    const result = applyAction(turn, { type: "RESIGN" });
    expect(result.ok, result.error).toBe(true);
    expect(view(result.state, "柳梁")).toMatchObject(opening);
    expect(town(result.state, "中京").population).toBe(2);
    for (const name of ["定衡", "石渠", "关朔"]) {
      expect(town(result.state, name)).toMatchObject({ connected: false, population: 0, owner: null });
      expect(view(result.state, name).retained).toBe(0);
    }
  });

  it("已断路城市易手时不会再次扣除原首都的发展度", () => {
    const s = start();
    cut(s);
    const c = town(s, "柳梁");
    const unit = addUnit(s, 1, "warrior", c.x, c.y);
    unit.capturedTurn = 1;
    const turn = pass(nextRound(s));
    const result = applyAction(turn, { type: "CAPTURE", unitId: unit.id });
    expect(result.ok, result.error).toBe(true);
    expect(town(result.state, "中京").population).toBe(1);
    expect(town(result.state, "柳梁")).toMatchObject({ owner: 1, population: 0, connected: false });
    expect(view(result.state, "柳梁").retained).toBe(3);
  });

  it("自由和公平模式保留基础交通", () => {
    for (const scenario of ["free","fair"] as const) {
      const s = newGame({ scenario });
      expect(roadCuts(s).size).toBe(0);
      expect(getCityIncome(s, s.cities[0].id)).toBe(s.cities[0].level + 2);
    }
  });

  it("简报跟随本土城市目击的敌军进出", () => {
    const s = start();
    s.currentPlayer = 1;
    const soldier = addUnit(s, 1, "warrior", 20, 28);
    updateVisibility(s);
    const move = { type: "MOVE" as const, unitId: soldier.id, to: tile(s, 19, 28).id };
    const seen = applyAction(s, move);
    expect(seen.ok, seen.error).toBe(true);
    expect(view(seen.state, "柳梁").blockaded).toBe(true);
    expect(affectsHomeFront(s, seen.state, move)).toBe(true);
  });
});
