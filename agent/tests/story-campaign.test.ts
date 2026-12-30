import { describe, expect, it } from "vitest";
import { applyAction, assessRelations, canApplyAction, getIncome, getSpendableStars, runAiTurnDetailed, updateVisibility, validateAction } from "../../src/game";
import {
  advanceCampaign, getCampaignAiAction, getCampaignIncome, getCampaignProject, getCampaignView, isValidCampaign,
} from "../../src/game/story/campaign";
import type { GameState } from "../../src/game/types";
import type { NationId } from "../../src/nations/types";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { addUnit, advanceCalendar, newGame } from "./helpers";

const start = (civilization: NationId = "imperia") => newGame({ scenario: "story", civilization, aiCount: 4 });
const view = (s: GameState) => getCampaignView(s, s.currentPlayer)!;
const decision = (s: GameState, index: number) => ({
  type: "STORY_CHOICE" as const, choiceId: view(s).choices[index].id,
});
function choose(s: GameState, index = 0) {
  const action = decision(s, index);
  const result = applyAction(s, action);
  expect(result.error).toBeUndefined();
  expect(result.ok).toBe(true);
  expect(validateAction(result.state, action)).not.toBeNull();
  return result.state;
}
function advance(s: GameState, round: number) {
  s.currentPlayer = 0;
  advanceCalendar(s, round);
  advanceCampaign(s);
  expect(isValidCampaign(s)).toBe(true);
}

describe("故事议程", () => {
  it("开篇分列议案效果与下章目标，接案后显示协查、进度和表决时间", () => {
    const s = start();
    const first = view(s);
    expect(first.poll).toMatchObject({ round: 4, status: "0 国公开记录" });
    expect(first.choices[0]).toMatchObject({
      effect: "国库 −4 星 · 每回合 +1 星 · 公开记录",
      next: "设施净增 3",
    });
    const next = view(choose(s));
    expect(next.objective).toBe(first.choices[0].next);
    expect(next.poll?.status).toBe("1 国公开记录");
    expect(next.task).toMatchObject({ gain: 0, votingRound: 4, assistance: expect.stringContaining("夏雨前") });
  });

  it("只在带议程的新故事局开启，不能跨国、重复或透支表决", () => {
    const s = start();
    const action = decision(s, 0);
    const fair = newGame();
    expect(getCampaignView(fair, 0)).toBeNull();
    expect(getCampaignIncome(fair, 0)).toBe(0);
    expect(validateAction(fair, action)).not.toBeNull();
    const legacy = { ...s, story: undefined };
    expect(isValidCampaign(legacy)).toBe(true);
    expect(validateAction(legacy, action)).not.toBeNull();
    expect(validateAction(s, { ...action, choiceId: "nosta.0.open" })).not.toBeNull();
    const original = s.players[0].resources;
    const next = choose(s);
    expect(s.players[0].resources).toBe(original);
    expect(next.players[0].resources).toBe(original - 4);
    expect(getIncome(next, 0)).toBe(getIncome(s, 0) + 1);
    expect(view(next)).toMatchObject({ stage: 2, lead: "yuqian", deadline: 9, choices: [] });
    expect(view(choose(s, 1))).toMatchObject({ stage: 2, lead: "batu" });
    s.players[0].resources = 4;
    expect(getSpendableStars(s, 0)).toBeLessThan(4);
    expect(validateAction(s, action)).not.toBeNull();
    expect(validateAction(s, decision(s, 1))).toBeNull();
  });

  it("帝国的开销随丢城下降，狄忒弥亚的排程和铃亚的贸易取决于版图与外交", () => {
    const s = start();
    const id = (nation: NationId) => s.players.find(p => p.civilization === nation)!.id;
    const core = id("determia"), islands = id("rina");
    expect(getCampaignIncome(s, 0)).toBe(-11);
    expect(getCampaignIncome(s, core)).toBe(2);
    for (const city of s.cities.filter(c => c.owner === 0).slice(-2)) city.owner = core;
    expect(getCampaignIncome(s, 0)).toBe(-10);
    expect(getCampaignIncome(s, core)).toBe(1);
    expect(getCampaignIncome(s, islands)).toBeGreaterThan(0);
    s.players.forEach(p => { p.embassies = []; p.peaceWith = []; });
    expect(getCampaignIncome(s, islands)).toBe(-1);
  });

  it("角色在场抵一点进度，离场后仍可独立完成；援助转入伙伴国库且仅能领取一次", () => {
    const s = choose(start());
    advance(s, 4);
    const works = s.cities.find(c => c.capitalOf === 0)!.territory.map(id => s.tiles[id]).filter(t => !t.cityId && !t.building);
    works[0].building = works[1].building = "farm";
    expect(view(s)).toMatchObject({ progress: 3, target: 3 });
    const action = decision(s, 0);
    const engineer = s.units.find(u => u.heroId === "yuqian")!;
    engineer.x += 5;
    expect(view(s).progress).toBe(2);
    expect(validateAction(s, action)).not.toBeNull();
    s.units = s.units.filter(u => u !== engineer);
    expect(view(s).lead).toBeNull();
    works[2].building = "farm";
    const partner = s.players.find(p => p.civilization === "rina")!;
    const next = choose(s);
    expect(next.players[partner.id].resources).toBe(partner.resources + 3);
    const aid = (game: GameState) => assessRelations(game, partner.id).get(0)?.factors.find(f => f.label === "协查援助");
    expect(aid(next)?.weight).toBe(22);
    expect(aid({ ...next, round: next.round + 12 })).toBeUndefined();
    expect(view(next)).toMatchObject({ stage: 3, lead: "linling" });
    const capitalTask = choose(s, 1);
    expect(view(capitalTask)).toMatchObject({ stage: 3, lead: "tangxu" });
    expect(view(capitalTask).task?.assistance).toContain("中京");
    const original = view(capitalTask).progress;
    capitalTask.cities.find(c => c.capitalOf === 0)!.name = "衡宁";
    const restored = deserializeGame(serializeGame(capitalTask));
    expect(view(restored).task?.assistance).toContain("衡宁");
    expect(view(restored).progress).toBe(original);
  });

  it("内廷路线可以用开局国库打通漠海，巴图协查达标并在结局减免行政开销", () => {
    let s = choose(start(), 1);
    const startGrowth = s.cities.find(c => c.name === "漠海")!.population;
    expect(view(s)).toMatchObject({ lead: "batu", target: 2, progress: 1 });
    for (const [x, y] of [[16, 23], [16, 22]]) {
      const result = applyAction(s, { type: "ROAD", tileId: y * s.options.size + x });
      expect(result.ok).toBe(true);
      s = result.state;
    }
    const checkRoad = (connected: boolean) => {
      const city = s.cities.find(c => c.name === "漠海")!;
      expect(city.connected).toBe(connected);
      expect(city.population).toBe(startGrowth + Number(connected));
      expect(getCampaignView(s, 0)).toMatchObject({ progress: connected ? 2 : 1, choices: [] });
    };
    checkRoad(true);
    const income = getIncome(s, 0);
    const guard = addUnit(s, 1, "warrior", 17, 22);
    s.currentPlayer = guard.owner;
    const move = (x: number) => {
      const result = applyAction(s, { type: "MOVE", unitId: guard.id, to: 22 * s.options.size + x });
      expect(result.ok, result.error).toBe(true);
      s = result.state;
    };
    move(16);
    checkRoad(false);
    expect(getIncome(s, 0)).toBe(income);
    for (let i = 0; i < s.players.length; i++) s = applyAction(s, { type: "END_TURN" }).state;
    move(17);
    checkRoad(true);
    advance(s, 4);
    s = choose(s, 1);
    advance(s, 10);
    expect(view(s).task?.relief).toMatchObject({ target: 2, objective: "连通首都的城市净增 2" });
    s.cities.find(c => c.capitalOf === 0)!.level += 4;
    const charge = getCampaignIncome(s, 0);
    expect(view(s).choices[1].effect).toContain("减免");
    s = choose(s, 1);
    expect(getCampaignIncome(s, 0)).toBe(charge + 3);
    expect(view(s).stage).toBe(4);
  });

  it("错过期限会进入后续章节，跨轮、读档和重复检查不会重复结算", () => {
    let s = start("nosta");
    advanceCalendar(s, 3);
    s.currentPlayer = s.players.length - 1;
    const result = applyAction(s, { type: "END_TURN" });
    expect(result.ok).toBe(true);
    s = result.state;
    expect(view(s)).toMatchObject({ phase: "各自校时", stage: 2, deadline: 9 });
    expect(getCampaignIncome(s, 0)).toBe(-1);
    advance(s, 10);
    expect(view(s)).toMatchObject({ phase: "航路失序", stage: 3, deadline: 17 });
    advance(s, 18);
    const done = view(s);
    expect(done).toMatchObject({ phase: "地方历法", stage: 4, choices: [], deadline: null });
    expect(done.history).toHaveLength(18);
    advanceCampaign(s);
    expect(view(deserializeGame(serializeGame(s)))).toEqual(done);
  });

  it("跨国公开票数、四港易手及真实和约改变全球结果", () => {
    let s = start();
    for (const p of s.players) {
      s.currentPlayer = p.id;
      s = choose(s);
    }
    advance(s, 4);
    expect(view(s).phase).toBe("共用时标");
    // The two partners undertake their respective works and port surveys.
    const rina = s.players.find(p => p.civilization === "rina")!.id;
    for (const id of [0, rina]) {
      s.currentPlayer = id;
      s.players[id].resources = 100;
      for (let n = 0; n < 3; n++) {
        const project = getCampaignProject(s, canApplyAction);
        if (!project) break;
        s = applyAction(s, project).state;
      }
      s = choose(s);
    }
    const closed = structuredClone(s);
    for (const c of closed.cities) if (["大台", "丰化"].includes(c.name)) c.owner = rina;
    advance(closed, 10);
    advance(s, 10);
    expect(view(closed).phase).toBe("航路失序");
    expect(view(s).phase).toBe("联合预警");
    expect(getCampaignIncome(s, rina) - getCampaignIncome(closed, rina)).toBe(2);
    s = applyAction(s, getCampaignProject(s, canApplyAction)!).state;
    s = choose(s);
    s.currentPlayer = rina;
    for (const techId of ["riding", "roads"]) {
      const result = applyAction(s, { type: "RESEARCH", techId });
      expect(result.ok).toBe(true);
      s = result.state;
    }
    s = choose(s);
    const isolated = structuredClone(s);
    isolated.players.forEach(p => { p.peaceWith = []; p.embassies = []; });
    advance(isolated, 18);
    advance(s, 18);
    expect(view(isolated).phase).toBe("地方历法");
    expect(view(s)).toMatchObject({ phase: "沿岸公约", stage: 4, choices: [] });
    expect(getCampaignIncome(s, 0) - getCampaignIncome(isolated, 0)).toBe(2);
    expect(view(deserializeGame(serializeGame(s)))).toEqual(view(s));
  });

  it("缺少第四张公开票时各自校时，航路中断可用应急任务替代主线目标", () => {
    let s = start("rina");
    for (let id = 0; id < 3; id++) {
      s.currentPlayer = id;
      s = choose(s);
    }
    advance(s, 4);
    expect(view(s).phase).toBe("各自校时");
    advance(s, 10);
    expect(view(s).phase).toBe("航路失序");
    s.players[0].resources = 60;
    // Two new harbours complete the alternate survey. Even with Mio's
    // contribution the original four-facility assignment is still short.
    for (let i = 0; i < 2; i++) {
      const project = getCampaignProject(s, canApplyAction)!;
      expect(project).toMatchObject({ type: "BUILD", building: "port" });
      s = applyAction(s, project).state;
    }
    expect(view(s).choices).toHaveLength(2);
    expect(view(choose(s)).stage).toBe(4);
  });

  it("五国都能经规则接口执行 AI 议案，Worker 规划能重放", () => {
    const s = start("ida");
    for (const p of s.players) {
      s.currentPlayer = p.id;
      const action = getCampaignAiAction(s, getSpendableStars(s, p.id))!;
      expect(action.type).toBe("STORY_CHOICE");
      expect(validateAction(s, action)).toBeNull();
      expect(getCampaignAiAction(applyAction(s, action).state, p.resources)).toBeNull();
    }
    const ai = runAiTurnDetailed(s, 2);
    expect(ai.actions.some(a => a.type === "STORY_CHOICE")).toBe(true);
    const replay = ai.actions.reduce((prev, action) => applyAction(prev, action).state, s);
    expect(replay.story).toEqual(ai.state.story);
  });

  it("AI 为当前议案优先安排建设，达标或城市遭围时暂停", () => {
    for (const id of ["imperia", "rina"] as const) {
      const s = choose(start(id));
      const action = getCampaignProject(s, canApplyAction)!;
      expect(action.type).toBe("BUILD");
      expect(validateAction(s, action)).toBeNull();
      const before = view(s).progress;
      const next = applyAction(s, action).state;
      expect(view(next).progress).toBe(before + 1);
      if (id === "rina") {
        expect(action).toMatchObject({ building: "port" });
        expect(getCampaignProject(next, canApplyAction)).toBeNull();
      }
      const city = s.cities.find(c => c.owner === 0 && !s.units.some(u => u.x === c.x && u.y === c.y))!;
      const enemy = s.units.find(u => u.owner !== 0 && !s.players[0].peaceWith.includes(u.owner))!;
      enemy.x = city.x;
      enemy.y = city.y;
      expect(getCampaignProject(s, canApplyAction)).toBeNull();
    }
  });

  it("多座旧锯木厂保留当章应急任务进度，逾期后不结转", () => {
    const s = start("nosta");
    Object.assign(s.tiles[916], { building: "lumberHut", resource: null });
    advance(s, 10);
    // The two starting ports and a single camp are the whole chapter baseline.
    const baseline = s.story!.mandates[0].baseline;
    Object.assign(s.tiles[1305], { building: "lumberHut", resource: null });
    for (const id of [852, 1241]) Object.assign(s.tiles[id], { building: "factory", resource: null });
    const raw = serializeGame(s).replaceAll('"building":"factory"', '"building":"sawmill"');
    const loaded = deserializeGame(raw);
    expect(loaded.story!.mandates[0].baseline).toEqual({ ...baseline, retiredMills: 2 });
    expect(view(loaded).task?.relief).toMatchObject({ gain: 3, target: 3 });
    expect(view(loaded).choices).toHaveLength(2);
    expect(view(loaded)).toEqual(view(s));
    advance(loaded, 18);
    expect(loaded.story!.mandates[0].baseline.retiredMills).toBeUndefined();
    expect(loaded.story!.mandates[0].baseline.works).toBe(4);
  });

  it("旧厂记录只接受进行中章节的正整数，禁止与未迁移旧厂同时存在", () => {
    const s = start();
    const opening = structuredClone(s);
    opening.story!.mandates[0].baseline.retiredMills = 1;
    expect(isValidCampaign(opening)).toBe(false);
    const playing = choose(s);
    const baseline = playing.story!.mandates[0].baseline;
    for (const count of [null, "1", -1, 0, 1.5, playing.tiles.length + 1]) {
      Object.assign(baseline, { retiredMills: count });
      expect(isValidCampaign(playing)).toBe(false);
    }
    baseline.retiredMills = 1;
    const site = playing.tiles.find(t => t.owner === 0 && t.terrain === "plain" && !t.cityId && !t.ruin && !t.building)!;
    Object.assign(site, { building: "factory", resource: null });
    const mixed = serializeGame(playing).replace('"building":"factory"', '"building":"sawmill"');
    expect(() => deserializeGame(mixed)).toThrow(/故事进度/);
  });

  it("伐木场须留存至表决时才会被选为调查项目，采完后不再计入设施净增", () => {
    let s = choose(start());
    const p = s.players[0];
    p.resources = 100;
    if (!p.technologies.includes("forestry")) p.technologies.push("forestry");
    const tile = s.cities.find(c => c.capitalOf === 0)!.territory.map(id => s.tiles[id])
      .find(t => p.visible.includes(t.id) && !t.cityId && !t.building && !t.ruin)!;
    Object.assign(tile, { terrain: "forest", resource: null });
    const findCamp = (game: GameState) => getCampaignProject(game, (state, action) =>
      action.type === "BUILD" && action.building === "lumberHut" && action.tileId === tile.id && canApplyAction(state, action));
    expect(view(s).task?.votingRound).toBe(4);
    expect(findCamp(s)).toBeNull();
    advance(s, 2);
    const camp = findCamp(s);
    expect(camp).toMatchObject({ type: "BUILD", building: "lumberHut" });
    s = applyAction(s, camp!).state;
    for (let round = 3; round <= 5; round++) {
      for (let i = 0; i < s.players.length; i++) s = applyAction(s, { type: "END_TURN" }).state;
      expect(s.round).toBe(round);
      expect(view(s).task?.gain).toBe(round < 5 ? 1 : 0);
    }
  });

  it("AI 可在未通首都的松津建港，设施立即计入调查进度", () => {
    const s = choose(start("rina"));
    const town = s.cities.find(c => c.name === "松津")!;
    expect(town.connected).toBe(false);
    expect(view(s).progress).toBe(1);
    const action = getCampaignProject(s, (state, candidate) => candidate.type === "BUILD" &&
      town.territory.includes(candidate.tileId) && canApplyAction(state, candidate));
    expect(action).toMatchObject({ type: "BUILD", building: "port" });
    const next = applyAction(s, action!).state;
    expect(view(next)).toMatchObject({ progress: 2, task: { gain: 1 } });
    expect(getCampaignProject(next, canApplyAction)).toBeNull();
  });

  it("港口易手、被围或断路会暂停潮报，敌军靠近时仍正常通报", () => {
    let s = start();
    // 打通扬浦、望川到大台的驿道，随后占住大台西侧的必经道路。
    s.players[0].resources = 30;
    for (const x of [21, 24, 26]) addUnit(s, 0, "warrior", x, 27);
    updateVisibility(s);
    for (let x = 20; x < 27; x++) {
      const road = applyAction(s, { type: "ROAD", tileId: 27 * s.options.size + x });
      expect(road.ok, road.error).toBe(true);
      s = road.state;
    }
    advance(s, 4);
    const town = (name: string) => s.cities.find(c => c.name === name)!;
    expect(view(s).poll?.status).toContain("4 港通报");
    const settled = view(s).world;
    const near = town("丰化");
    addUnit(s, 0, "warrior", near.x + 1, near.y);
    expect(view(s).poll?.status).toContain("4 港通报");
    const port = town("春州");
    const enemy = s.units.find(u => u.owner === 1 && !u.hidden)!;
    enemy.x = port.x;
    enemy.y = port.y;
    expect(town("大台").connected).toBe(true);
    const guard = addUnit(s, 1, "warrior", 29, 27);
    town("千华").owner = 0;
    expect(view(s).world).toBe(settled);
    expect(view(s).poll?.status).toContain("1 港通报");
    for (const impact of ["春州", "大台断路", "千华易手"]) expect(view(s).poll?.detail).toContain(impact);
    updateVisibility(s);
    expect(view(s).poll?.detail).toContain("春州被围");
    expect(getCampaignView(s, 4)?.poll?.detail).not.toContain("春州被围");
    advance(s, 10);
    expect(s.story!.reports[1].ports).toBe(1);
    s.units = s.units.filter(u => u !== guard);
    expect(s.story!.reports[1].ports).toBe(1);
    expect(view(s).history.find(e => e.round === 10 && e.playerId === null)?.text).toContain("1 港通报");
  });

  it("拒绝损坏、重复和伪造进度的议程存档", () => {
    const s = choose(start());
    expect(view(deserializeGame(serializeGame(s)))).toEqual(view(s));
    for (const corrupt of [
      { mandates: [], reports: [] },
      { ...s.story, reports: [{ votes: 5, ports: 4, linked: true }] },
      { ...s.story, mandates: [null, ...s.story!.mandates.slice(1)] },
    ]) {
      expect(() => deserializeGame(JSON.stringify({ format: "autumn-v2", game: { ...s, story: corrupt } }))).toThrow();
    }
    const self = s.story!.mandates[0];
    self.decisions.push(self.decisions[0]);
    expect(isValidCampaign(s)).toBe(false);
  });
});
