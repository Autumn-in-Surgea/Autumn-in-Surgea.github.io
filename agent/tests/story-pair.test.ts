import { describe, expect, it } from "vitest";
import {
  applyAction, canApplyAction, getScore, getUnitVision, runAiTurnDetailed, tileAt, UNITS, unitAt,
  updateConnections, updateVisibility, type GameState, type Unit,
} from "../../src/game";
import {
  findHeroUnit, getHeroDiscount, getHeroSkill, getHeroStatus, getHeroUnitName, HEROES, restoreAllies,
} from "../../src/game/story/heroes";
import { roadCuts } from "../../src/game/story/roadCuts";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { addUnit, newGame } from "./helpers";

const start = () => newGame({ scenario: "story", civilization: "imperia", quickMode: false });
const reload = (s: GameState) => deserializeGame(serializeGame(s));
const primary = (s: GameState) => findHeroUnit(s, "myoukin")!;
const mate = (s: GameState) => findHeroUnit(s, "oriha")!;
const seat = (s: GameState) => s.players.find(p => p.civilization === "imperia")!;

function separate(s: GameState) {
  const u = primary(s);
  delete u.companionId;
  const capital = s.cities.find(c => c.capitalOf === u.owner)!;
  const tile = capital.territory.map(i => s.tiles[i]).find(t => t.terrain === "plain" && !unitAt(s, t))!;
  const oriha: Unit = { ...u, heroId: "oriha", id: `unit-${s.nextId++}`, x: tile.x, y: tile.y };
  expect(unitAt(s, oriha)).toBeUndefined();
  s.units.push(oriha);
  return oriha;
}

function board(s: GameState) {
  const u = primary(s);
  Object.assign(u, { x: 15, y: 23 });
  updateVisibility(s);
  const port = s.tiles[24 * s.options.size + 15];
  const result = applyAction(s, { type: "MOVE", unitId: u.id, to: port.id });
  expect(result.ok, result.error).toBe(true);
  return result.state;
}

describe("华明瑾与折葉同队", () => {
  it.each(["imperia", "determia", "nosta", "ida", "rina"] as const)("选择 %s 时，帝国仍只派出一队", civilization => {
    const s = newGame({ scenario: "story", civilization });
    const player = seat(s), pair = primary(s);
    expect(pair).toBe(mate(s));
    expect(pair).toMatchObject({ owner: player.id, heroId: "myoukin", companionId: "oriha", type: "mindBender" });
    expect(s.units.filter(u => u.heroId)).toHaveLength(10);
    expect(getHeroUnitName(pair)).toBe("华明瑾 × 折葉");
    expect(getHeroDiscount(s, player.id, 1)).toBe(3);
    expect(getHeroSkill(s, "myoukin").skill).toContain("听潮");
    expect(getHeroSkill(s, "oriha").description).toContain("+5");
    expect(getHeroStatus(s, pair, "myoukin")).toContain("−3");
    expect(getHeroStatus(s, pair, "oriha")).toContain("+5");
    expect(new Set(s.players.map(p => p.score)).size).toBe(1);
    expect(reload(s)).toEqual(s);
  });

  it("帝国 AI 只有一支双人队，玩家视野外的人物卡不泄露存亡", () => {
    const s = newGame({ scenario: "story", civilization: "nosta", quickMode: false });
    s.currentPlayer = seat(s).id;
    const { state, actions } = runAiTurnDetailed(s, 4);
    expect(actions.at(-1)?.type).toBe("END_TURN");
    const after = reload(state);
    expect(primary(after)).toBe(mate(after));
    expect(primary(after).id).toBe(primary(s).id);
    expect(after.players[0].visible).not.toContain(tileAt(after, primary(after)).id);
    const cards = () => [getHeroSkill(after, "myoukin"), getHeroSkill(after, "oriha")];
    const both = cards();
    delete primary(after).companionId;
    expect(cards()).toEqual(both);
    after.units = after.units.filter(u => u.heroId !== "myoukin");
    expect(cards()).toEqual(both);
  });

  it("同乘木筏、共同上岸，听潮只在陆地生效", () => {
    const s = start();
    expect(getUnitVision(s, primary(s))).toBe(2);
    const embarked = reload(board(s)), raft = primary(embarked);
    expect(raft).toBe(mate(embarked));
    expect(raft.type).toBe("raft");
    expect(getUnitVision(embarked, raft)).toBe(UNITS.raft.vision);
    expect(embarked.events.at(-1)?.message).toContain("华明瑾 × 折葉");
    expect(canApplyAction(embarked, { type: "UPGRADE_NAVAL", unitId: raft.id, unitType: "scout" })).toBe(false);
    raft.moved = raft.attacked = false;
    const landed = applyAction(embarked, { type: "MOVE", unitId: raft.id, to: 23 * s.options.size + 15 });
    expect(landed.ok, landed.error).toBe(true);
    const after = reload(landed.state);
    expect(primary(after)).toBe(mate(after));
    expect(primary(after)).toMatchObject({ type: "mindBender", id: raft.id, moved: true, attacked: true });
    expect(getUnitVision(after, primary(after))).toBe(2);
  });

  it("一同离场只计一次击溃，读档后两者都不再生效", () => {
    const s = start(), pair = primary(s);
    pair.hp = 1;
    const foe = addUnit(s, 1, "warrior", pair.x, pair.y - 1);
    s.currentPlayer = foe.owner;
    updateVisibility(s);
    const result = applyAction(s, { type: "ATTACK", unitId: foe.id, targetId: pair.id });
    expect(result.ok, result.error).toBe(true);
    const after = reload(result.state);
    expect(after.events.filter(e => e.type === "death").map(e => e.message)).toEqual(["华明瑾 × 折葉被击溃。"]);
    expect(after.players[foe.owner].stats.kills).toBe(1);
    expect(findHeroUnit(after, "myoukin")).toBeUndefined();
    expect(findHeroUnit(after, "oriha")).toBeUndefined();
    expect(getHeroDiscount(after, 0, 1)).toBe(0);
  });
});

describe("旧档人物迁移", () => {
  it("原位并队，保留明瑾的船和战绩，生命取低值，行动合并，军队分数只补一次", () => {
    const original = start();
    separate(original);
    const s = board(original), u = primary(s), oriha = mate(s);
    Object.assign(u, { hp: 8, kills: 1, moved: true, attacked: false });
    Object.assign(oriha, { hp: 4, attacked: true, escapeUsed: true });
    const score = getScore(s, 0);
    const merged = reload(s);
    expect(primary(merged)).toBe(mate(merged));
    expect(primary(merged)).toMatchObject({
      id: u.id, x: u.x, y: u.y, homeCityId: u.homeCityId, hp: 4, kills: 1, moved: true, attacked: true,
      escapeUsed: true, type: "raft", carried: u.carried,
    });
    expect(merged.units.some(v => v.id === oriha.id)).toBe(false);
    expect(merged.players[0].score).toBe(score);
    expect(getScore(merged, 0)).toBe(score);
    expect(merged.players[0].bonusScore).toBe(s.players[0].bonusScore + 5 * UNITS.mindBender.cost);
    expect(reload(merged)).toEqual(merged);
  });

  it("收回旧折葉的视野和路障，听潮只扩展探索半径，恢复两端发展度", () => {
    const s = start(), u = primary(s), oriha = separate(s);
    Object.assign(oriha, { x: 11, y: 12, moved: true });
    Object.assign(u, { x: 6, y: 6, hp: 2 });
    updateVisibility(s);
    updateConnections(s);
    const city = (state: GameState, name: string) => state.cities.find(c => c.name === name)!;
    const road = tileAt(s, oriha).id, outer = 6 * s.options.size + 8;
    expect(s.players[0].visible).toContain(road);
    expect(s.players[0].visible).not.toContain(outer);
    expect(roadCuts(s).has(city(s, "石渠").id)).toBe(true);
    expect(city(s, "石渠").connected).toBe(false);
    const merged = reload(s);
    expect(primary(merged)).toMatchObject({ hp: 2, moved: true, x: 6, y: 6 });
    expect(merged.players[0].visible).not.toContain(road);
    expect(merged.players[0].explored).toContain(road);
    expect(getUnitVision(merged, primary(merged))).toBe(2);
    expect(merged.players[0].visible).not.toContain(outer);
    expect(merged.players[0].explored).toContain(outer);
    expect(roadCuts(merged).has(city(merged, "石渠").id)).toBe(false);
    expect(city(merged, "石渠").connected).toBe(true);
    for (const name of ["石渠", "定衡"])
      expect(city(merged, name).population).toBe(city(s, name).population + 1);
    for (const p of merged.players) expect(p.score).toBe(getScore(merged, p.id));
    expect(reload(merged)).toEqual(merged);
  });

  it.each(["myoukin", "oriha"] as const)("仅剩 %s 时不复活搭档，保留个人能力", id => {
    const s = start();
    separate(s);
    const dead = id === "myoukin" ? "oriha" : "myoukin";
    s.units = s.units.filter(u => u.heroId !== dead);
    const after = reload(s), survivor = findHeroUnit(after, id)!;
    expect(findHeroUnit(after, dead)).toBeUndefined();
    expect(survivor.companionId).toBeUndefined();
    expect(getHeroUnitName(survivor)).toBe(HEROES[id].name);
    expect(getHeroSkill(after, id).description).toContain(id === "myoukin" ? "−2" : "+2");
    expect(getHeroSkill(after, id).description).not.toContain("+5");
    expect(getHeroDiscount(after, 0, 2)).toBe(id === "myoukin" ? 2 : 0);
    expect(getUnitVision(after, survivor)).toBe(UNITS.mindBender.vision);
    survivor.hp = after.units[0].hp = 1;
    restoreAllies(after);
    expect(survivor.hp).toBe(1);
    expect(after.units[0].hp).toBe(id === "oriha" ? 3 : 1);
    expect(reload(after)).toEqual(after);
  });

  it("拒绝伪造搭档、重复折葉、非人物搭档和错误的运输身份", () => {
    const s = start();
    for (const companionId of ["myoukin", "batu", "constructor", 0, null, {}]) {
      Object.assign(primary(s), { companionId });
      expect(() => reload(s)).toThrow(/故事人物/);
    }
    delete primary(s).companionId;
    s.units[0].companionId = "oriha";
    expect(() => reload(s)).toThrow(/故事人物/);
    delete s.units[0].companionId;
    findHeroUnit(s, "batu")!.companionId = "oriha";
    expect(() => reload(s)).toThrow(/故事人物/);
    const legacy = start();
    separate(legacy);
    primary(legacy).companionId = "oriha";
    expect(() => reload(legacy)).toThrow(/故事人物/);
    legacy.units.reverse();
    expect(() => reload(legacy)).toThrow(/故事人物/);
    const ship = board(start());
    primary(ship).carried!.type = "warrior";
    expect(() => reload(ship)).toThrow(/故事人物/);
  });
});
