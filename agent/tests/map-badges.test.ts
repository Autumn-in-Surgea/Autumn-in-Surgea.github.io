import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Matrix4, OrthographicCamera, Vector3 } from "three";
import { getMapBadges, MapBadgeLayer, projectMapBadge } from "../../src/scene/ActionBadges";
import { planEncounter } from "../../src/scene/combatMotion";
import { terrainHeight } from "../../src/scene/terrainElevation";
import { BOARD_FACILITY_SCALE } from "../../src/scene/buildingVisualTier";
import { unitHealthAnchor } from "../../src/scene/unitModels";
import { unitBoardPosition } from "../../src/scene/unitMotion";
import { cityLayoutSeed } from "../../src/nations/models";
import { cityPlan } from "../../src/nations/_shared/danubian/cityPlan";
import { applyAction } from "../../src/game";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { addCity, addUnit, battlefield } from "./helpers";

describe("map action badges", () => {
  it("anchors promotion and melee contact to the same pawn beside a farm", () => {
    const game = battlefield(), size = game.options.size, offset = (size - 1) / 2;
    const attacker = addUnit(game, 0, "warrior", 5, 5);
    const defender = addUnit(game, 1, "warrior", 6, 5);
    game.tiles[attacker.y * size + attacker.x].building = "farm";
    attacker.kills = 3;
    const [x, , z] = unitBoardPosition(game, attacker, offset);
    const [tx, , tz] = unitBoardPosition(game, defender, offset);
    expect(x).toBeGreaterThan(attacker.x - offset);
    const [badge] = getMapBadges(game);
    expect(badge.position[0]).toBe(x);
    expect(badge.position[2]).toBe(z);
    const after = applyAction(game, { type: "ATTACK", unitId: attacker.id, targetId: defender.id }).state;
    const { strikes } = planEncounter(game, after);
    expect(strikes[0].contact?.gap).toBeCloseTo(Math.hypot(tx - x, tz - z));
  });

  it.each([[5, 1.23], [6, 1.56], [7, 1.69], [8, 1.83], [10, 1.83]])("keeps level %i upgrades above the skyline", (level, roof) => {
    const game = battlefield(), city = game.cities[0];
    city.level = level;
    city.pendingRewardLevels = [level];
    addUnit(game, 0, "warrior", city.x, city.y).kills = 3;
    const badges = getMapBadges(game);
    expect(badges.map(b => b.action)).toEqual(["upgrade","promote"]);
    const clearance = roof * BOARD_FACILITY_SCALE + .13;
    const [upgrade, promote] = badges;
    const floor = terrainHeight(game.tiles[upgrade.tileId]);
    expect(upgrade.position[1]).toBeGreaterThanOrEqual(floor + clearance);
    expect(promote.position[1]).toBeLessThan(floor + clearance);
    expect(promote.position[0]).toBeGreaterThan(upgrade.position[0]);
  });

  it("follows an offset tower and its rampart through all high stages", () => {
    const game = battlefield(), city = game.cities[0];
    const offset = (game.options.size - 1) / 2;
    city.pendingRewardLevels = [5];
    for (const level of [5, 6, 7, 8]) {
      city.level = level;
      const { landmark } = cityPlan(cityLayoutSeed(game.options.seed, city), level);
      for (const walls of [false, true]) {
        city.defenseBonus = Number(walls);
        const [reward] = getMapBadges(game);
        const scale = BOARD_FACILITY_SCALE * (walls ? .499 / .635 : .978);
        expect(reward.position[0]).toBeCloseTo(city.x - offset + landmark.x * scale, 6);
        expect(reward.position[2]).toBeCloseTo(city.y - offset + landmark.z * scale, 6);
      }
    }
  });

  it("marks the player's queued training while it lasts and keeps rival orders private", () => {
    const game = battlefield();
    const city = game.cities[0];
    const result = applyAction(game, { type: "TRAIN", unitType: "archer", cityId: city.id });
    expect(result.ok).toBe(true);
    const after = result.state;
    after.cities[1].training = { unitType: "knight", readyRound: game.round + 3 };
    expect(getMapBadges(after)).toMatchObject([{ action: "training", cityName: city.name }]);
    after.currentPlayer = 1;
    expect(getMapBadges(after, false)).toMatchObject([{ action: "training", cityName: city.name }]);
    after.currentPlayer = 0;
    after.players[0].visible = [];
    expect(getMapBadges(after)).toEqual([]);
    after.players[0].visible = game.players[0].visible;
    const canceled = applyAction(after, { type: "CANCEL_TRAINING", cityId: city.id });
    expect(canceled.ok).toBe(true);
    expect(getMapBadges(canceled.state)).toEqual([]);
  });

  it("keeps training clear of a city upgrade under a garrison", () => {
    const game = battlefield();
    const city = game.cities[0];
    city.training = { unitType: "archer", readyRound: game.round + 2 };
    city.pendingRewardLevels = [2];
    addUnit(game, 0, "warrior", city.x, city.y).kills = 3;
    const [upgrade, promote, training] = getMapBadges(game);
    expect(promote.action).toBe("promote");
    expect(promote.position).not.toEqual(upgrade.position);
    expect([upgrade.action, training.action]).toEqual(["upgrade", "training"]);
    expect(training.position).toEqual(upgrade.position);
    expect(training.column! - upgrade.column!).toBeGreaterThan(1.25);
  });

  it("opens the city reward even when a garrison is on the same tile", () => {
    const game = battlefield();
    const capital = game.cities[0];
    capital.pendingRewards = 1;
    capital.pendingRewardLevels = [2];
    game.cities[1].pendingRewards = 1;
    game.cities[1].pendingRewardLevels = [2];
    addUnit(game, 0, "warrior", capital.x, capital.y);
    expect(getMapBadges(game)).toMatchObject([
      { action: "upgrade", cityName: capital.name },
    ]);
    expect(getMapBadges(game)[0].unitId).toBeUndefined();
  });

  it("offers the occupying unit only once it can capture", () => {
    const game = battlefield();
    const village = addCity(game, 3, 3);
    const unit = addUnit(game, 0, "warrior", village.x, village.y);
    unit.capturedTurn = game.round;
    expect(getMapBadges(game)).toEqual([]);
    game.round++;
    const [flag] = getMapBadges(game);
    const [x,,z] = unitBoardPosition(game, unit, (game.options.size - 1) / 2);
    expect(flag).toMatchObject({ action: "capture", unitId: unit.id, unitName: expect.any(String) });
    expect(flag.cityName).toBeUndefined();
    expect(flag.column).toBeUndefined();
    expect(flag.position).toEqual([x, expect.any(Number), z]);
    unit.attacked = true;
    expect(getMapBadges(game)).toEqual([]);
  });

  it("offers promotion on ordinary tiles only when the visible unit can promote", () => {
    const game = battlefield();
    const unit = addUnit(game, 0, "warrior", 3, 3);
    addUnit(game, 1, "warrior", 5, 3).kills = 4;
    addUnit(game, 0, "giant", 4, 3).kills = 4;
    unit.kills = 2;
    expect(getMapBadges(game)).toEqual([]);
    unit.kills++;
    unit.moved = unit.attacked = true;
    const badges = getMapBadges(game);
    expect(badges).toMatchObject([{ action: "promote", unitId: unit.id }]);
    game.players[0].visible = game.players[0].visible.filter((id) => id !== badges[0].tileId);
    expect(getMapBadges(game)).toEqual([]);
    game.players[0].visible.push(badges[0].tileId);

    const promoted = applyAction(game, { type: "PROMOTE", unitId: unit.id });
    expect(promoted.ok).toBe(true);
    expect(getMapBadges(promoted.state)).toEqual([]);
    const restored = deserializeGame(serializeGame(promoted.state));
    expect(restored.events.at(-1)).toMatchObject({ type: "promotion", unitId: unit.id });
  });

  it("marks a ruin only after the occupying unit can examine it", () => {
    const game = battlefield();
    const unit = addUnit(game, 0, "warrior", 3, 3);
    const tile = game.tiles[unit.x + unit.y * game.options.size];
    tile.ruin = true;
    unit.moved = true;
    expect(getMapBadges(game)).toEqual([]);
    unit.moved = false;
    unit.kills = 3;
    expect(getMapBadges(game)).toMatchObject([
      { action: "promote", unitId: unit.id, column: -1 },
      { action: "examine", unitId: unit.id, column: 1 },
    ]);
    const result = applyAction(game, { type: "EXAMINE", unitId: unit.id });
    expect(result.ok).toBe(true);
    expect(getMapBadges(result.state).some(badge => badge.action === "examine")).toBe(false);
  });

  it("leaves reactivation in the unit panel", () => {
    const game = battlefield();
    const unit = addUnit(game, 0, "warrior", 3, 3);
    unit.upkeep = "suspended";
    expect(getMapBadges(game)).toEqual([]);
    unit.upkeep = "reactivation";
    game.players[0].resources = 0;
    expect(getMapBadges(game)).toEqual([]);
    expect(getMapBadges(game, false)).toEqual([]);
    game.players[0].resources = 10;
    const result = applyAction(game, { type: "REACTIVATE", unitId: unit.id });
    expect(result.ok).toBe(true);
    expect(getMapBadges(result.state)).toEqual([]);
  });

  it("separates the city's reward above the roof from promotion above the pawn", () => {
    const game = battlefield();
    const city = game.cities[0];
    city.pendingRewardLevels = [2];
    const unit = addUnit(game, 0, "warrior", city.x, city.y);
    unit.kills = 3;
    const [site, promotion] = getMapBadges(game);
    const [x,,z] = unitBoardPosition(game, unit, (game.options.size - 1) / 2);
    expect(site.action).toEqual("upgrade");
    expect(promotion.action).toEqual("promote");
    expect(promotion.position[0]).toBe(x);
    expect(promotion.position[2]).toBe(z);
    expect(promotion.position[0]).toBeGreaterThan(site.position[0]);
    expect(promotion.column).toBeUndefined();
  });

  it.each([null, 1])("centers capture and promotion together over the occupying unit (owner %s)", owner => {
    const game = battlefield();
    const city = addCity(game, 3, 3, owner);
    city.level = owner === null ? 1 : 6;
    const unit = addUnit(game, 0, "warrior", city.x, city.y);
    unit.capturedTurn = game.round - 1;
    unit.kills = 3;
    const [flag, medal] = getMapBadges(game);
    expect(flag).toMatchObject({ action: "capture", unitId: unit.id, column: -1 });
    expect(medal).toMatchObject({ action: "promote", unitId: unit.id, column: 1 });
    expect(flag.position).toEqual(medal.position);
    unit.kills = 0;
    const [single] = getMapBadges(game);
    expect(single.position).toEqual(medal.position);
    expect(single.column).toBeUndefined();
  });

  it("spaces training and rewards one small icon apart at each zoom", () => {
    const game = battlefield(), city = game.cities[0];
    city.pendingRewardLevels = [2];
    city.training = { unitType: "catapult", readyRound: game.round + 3, orderedRound: game.round };
    addUnit(game, 0, "warrior", city.x, city.y);
    const badges = getMapBadges(game);
    expect(badges).toMatchObject([
      { action: "upgrade", column: -1 },
      { action: "training", column: 1 },
    ]);
    const [x, , z] = badges[0].position;
    const camera = new OrthographicCamera(-330, 330, 210, -210, 0.1, 240);
    camera.position.set(x + 13, 17, z + 13);
    camera.lookAt(x, 0, z);
    camera.updateMatrixWorld();
    const matrix = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const rendered = new Set([badges[0].tileId]);
    for (const compact of [false, true]) {
      const coordinates = badges.map((badge) => {
        const point = new Vector3();
        expect(projectMapBadge(badge, rendered, matrix, { width: 660, height: 420 }, point, compact)).toBe(true);
        return point;
      });
      expect(coordinates[0].y).toBe(coordinates[1].y);
      expect(coordinates[1].x - coordinates[0].x).toBeCloseTo(compact ? 23 : 34);
    }
  });

  it.each(["warrior", "swordsman", "knight", "rider", "giant"] as const)(
    "keeps the %s flag tip clear of its HP label while zooming and panning",
    (type) => {
      const game = battlefield();
      game.round++;
      const city = addCity(game, 3, 3);
      const unit = addUnit(game, 0, type, city.x, city.y);
      unit.capturedTurn = game.round - 1;
      const badge = getMapBadges(game)[0];
      const rendered = new Set([badge.tileId]);
      const size = { width: 980, height: 720 };
      const camera = new OrthographicCamera(-490, 490, 360, -360, 0.1, 240);
      const screen = new Vector3();
      const matrix = new Matrix4();
      const [x, , z] = badge.position;
      camera.position.set(x - 13, 17, z + 13);
      camera.lookAt(x, 0, z);
      camera.updateMatrixWorld();
      for (const zoom of [20, 70, 150]) {
        camera.zoom = zoom;
        camera.updateProjectionMatrix();
        matrix.multiplyMatrices(
          camera.projectionMatrix,
          camera.matrixWorldInverse,
        );
        expect(projectMapBadge(badge, rendered, matrix, size, screen)).toBe(
          true,
        );
        const [healthX, healthY, healthZ] = unitHealthAnchor(type);
        const health = new Vector3(
          x + healthX,
          terrainHeight(game.tiles[badge.tileId]) + 0.08 + healthY,
          z + healthZ,
        ).project(camera);
        const healthLabelTop =
          ((1 - health.y) * size.height) / 2 - (0.34 * 0.7 * zoom) / 2;
        expect(screen.y).toBeLessThan(healthLabelTop);
      }
      expect(projectMapBadge(badge, new Set(), matrix, size, screen)).toBe(
        false,
      );
      camera.position.x += 30;
      camera.updateMatrixWorld();
      matrix.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      );
      expect(projectMapBadge(badge, rendered, matrix, size, screen)).toBe(
        false,
      );
    },
  );

  it("hides model actions outside current vision, during AI turns and after the game", () => {
    const game = battlefield();
    game.cities[0].pendingRewards = 1;
    game.cities[0].pendingRewardLevels = [2];
    game.currentPlayer = 1;
    expect(getMapBadges(game)).toEqual([]);
    game.currentPlayer = 0;
    game.status = "finished";
    expect(getMapBadges(game)).toEqual([]);
    game.status = "playing";
    game.players[0].visible = [];
    expect(getMapBadges(game)).toEqual([]);
  });
});

describe("seven map prompts", () => {
  it("uses one symbol per task, no text, and a ring only on the three timed orders", () => {
    const game = battlefield(), city = game.cities[0];
    city.pendingRewardLevels = [2];
    city.training = { unitType: "catapult", orderedRound: game.round, readyRound: game.round + 3 };
    Object.assign(game.tiles[3], {terrain:"deep", resource:"starfish"});
    addUnit(game, 0, "scout", 3, 0);
    Object.assign(game.tiles[1], { terrain: "forest", building: "lumberHut", loggingTurns: 1 });
    game.tiles[2].terrain = "shallow";
    addUnit(game, 0, "raft", 2, 0).navalTraining = {
      unitType: "bomber", orderedRound: game.round, readyRound: game.round + 3, paidStars: 8,
    };
    addCity(game, 4, 4);
    addUnit(game, 0, "warrior", 4, 4).capturedTurn = game.round - 1;
    game.tiles[5 * 12 + 5].ruin = true;
    addUnit(game, 0, "warrior", 5, 5);
    const badges = getMapBadges(game);
    expect(badges.map(b => b.action).sort()).toEqual([
      "capture", "examine", "harvest", "logging", "refitting", "training", "upgrade",
    ]);
    const html = renderToStaticMarkup(createElement(MapBadgeLayer, { badges, badgeElements: { current: new Map() } }));
    expect(html.replace(/<[^>]*>/g, "")).toBe("");
    expect(html.match(/aria-label=/g)).toHaveLength(7);
    expect(html.match(/class="order-ring"/g)).toHaveLength(3);
    expect(new Set(html.match(/<svg viewBox="0 0 24 24".*?<\/svg>/g)).size).toBe(7);
    expect(getMapBadges(game, false).map(b => b.action).sort()).toEqual(["logging", "refitting", "training"]);
  });

  it("does not mark ordinary development, naval upgrades or passive growth", () => {
    const game = battlefield();
    game.tiles[0].resource = "crop";
    Object.assign(game.tiles[1], { terrain: "mountain", resource: "ore" });
    Object.assign(game.tiles[12], { building: "temple", builtTurn: game.round });
    game.tiles[2].terrain = "shallow";
    addUnit(game, 0, "raft", 2, 0);
    expect(getMapBadges(game)).toEqual([]);
  });

  it.each(["fruit", "animal", "fish"] as const)("keeps %s harvestable without a dot", resource => {
    const game = battlefield();
    game.tiles[0].resource = resource;
    expect(applyAction(game, {type:"HARVEST",tileId:0}).ok).toBe(true);
    expect(getMapBadges(game)).toEqual([]);
  });

  it("marks free sea stars only on a ready ship even in neutral waters", () => {
    const game = battlefield();
    game.players[0].resources = 0;
    Object.assign(game.tiles[3], {terrain:"deep", resource:"starfish"});
    const ship = addUnit(game, 0, "scout", 3, 0);
    ship.moved = true;
    expect(getMapBadges(game)).toEqual([]);
    ship.moved = false;
    const [badge] = getMapBadges(game);
    const [x,y,z] = unitBoardPosition(game, ship, (game.options.size - 1) / 2);
    expect(badge).toMatchObject({ action: "harvest", unitId: ship.id, unitName: expect.any(String) });
    expect(badge.position).toEqual([x, expect.any(Number), z]);
    expect(badge.position[1]).toBeGreaterThan(y + .2);
    expect(badge.column).toBeUndefined();
    const after = applyAction(game, {type:"HARVEST", tileId:3});
    expect(after.ok).toBe(true);
    expect(getMapBadges(after.state)).toEqual([]);
    game.players[0].visible = [];
    expect(getMapBadges(game)).toEqual([]);
    game.players[0].visible = [3];
    game.players[0].technologies = ["fishing"];
    expect(getMapBadges(game)).toEqual([]);
  });

  it("updates the arcs on each instalment, and removes them outside vision and after cancellation", () => {
    const game = battlefield();
    Object.assign(game.tiles[0], {terrain:"forest", building:"lumberHut", loggingTurns:0});
    game.tiles[2].terrain = "shallow";
    const ship = addUnit(game, 0, "raft", 2, 0);
    ship.navalTraining = {unitType:"bomber", orderedRound:game.round, readyRound:game.round+3, paidStars:8};
    for(let i=0; i<3; ++i) {
      game.tiles[0].loggingTurns = i;
      const badges = getMapBadges(game);
      expect(badges.map(b=>b.action)).toEqual(["logging","refitting"]);
      for(const b of badges) expect(b.remaining).toBeCloseTo((3-i)/3);
      game.round++;
    }
    game.players[0].visible = [];
    expect(getMapBadges(game)).toEqual([]);
    game.players[0].visible = [0,2];
    ship.owner = 1;
    game.tiles[0].owner = 1;
    expect(getMapBadges(game)).toEqual([]);
    ship.owner = 0; delete ship.navalTraining;
    game.tiles[0].owner = 0; game.tiles[0].building = null;
    expect(getMapBadges(game)).toEqual([]);
  });
});
