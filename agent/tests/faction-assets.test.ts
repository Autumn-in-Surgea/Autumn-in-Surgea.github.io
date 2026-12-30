import { describe, expect, it } from "vitest";
import { Mesh, MeshBasicMaterial, OrthographicCamera, Raycaster, Vector3 } from "three";
import { CIVILIZATIONS, factionForOwner, getFactionPack } from "../../src/nations/registry";
import { applyAction } from "../../src/game";
import { cityPlan, districts } from "../../src/nations/_shared/danubian/cityPlan";
import { cityAppearance, MODEL_SETS } from "../../src/scene/factionModels";
import { deserializeGame, serializeGame } from "../../src/store/save";
import { addUnit, battlefield, newGame } from "./helpers";

describe("owner-selected faction assets", () => {
  it("restores each story owner and its own unit sculptures when loading a save", () => {
    const warriors = new Set(CIVILIZATIONS.map(nation => MODEL_SETS[nation.modelSet].unit("warrior")));
    expect(warriors.size).toBe(CIVILIZATIONS.length);
    for (const selected of CIVILIZATIONS) {
      const state = deserializeGame(serializeGame(newGame({ scenario: "story", civilization: selected.id })));
      expect(factionForOwner(state.players, 0)).toBe(selected);
      for (const unit of state.units) {
        const pack = factionForOwner(state.players, unit.owner);
        expect(pack.id).toBe(state.players[unit.owner].civilization);
        const expected = CIVILIZATIONS.find(nation => nation.id === state.players[unit.owner].civilization)!;
        expect(MODEL_SETS[pack.modelSet].unit(unit.type)).toBe(MODEL_SETS[expected.modelSet].unit(unit.type));
      }
    }
  });

  it.each(["fair", "free"] as const)("keeps custom names independent of the story asset registry in %s", scenario => {
    const state = newGame({ scenario, factionNames: ["铃亚", "帝国"] });
    const neutral = getFactionPack("neutral");
    for (const player of state.players) expect(factionForOwner(state.players, player.id)).toBe(neutral);
    expect(factionForOwner(state.players, null)).toBe(neutral);
  });

  it("uses the new owner of a converted piece", () => {
    const game = battlefield();
    game.players[0].civilization = "ida";
    game.players[1].civilization = "rina";
    const ally = addUnit(game, 0, "mindBender", 4, 4);
    const target = addUnit(game, 1, "warrior", 5, 4);
    expect(factionForOwner(game.players, target.owner).id).toBe("rina");
    const result = applyAction(game, { type: "CONVERT", unitId: ally.id, targetId: target.id });
    expect(result.ok).toBe(true);
    const converted = result.state.units.find(unit => unit.id === target.id)!;
    expect(factionForOwner(result.state.players, converted.owner).id).toBe("ida");
  });
});

describe("Danubian cities", () => {
  it("grows a distinct single-mesh skyline at each of the eight levels and keeps it inside its tile", () => {
    let previousHeight = 0;
    let previousWidth = 0;
    for (let level = 0; level <= 8; level++) {
      const geometry = MODEL_SETS.danubian.city("#705868", level, false, false);
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox!;
      expect(max.y).toBeGreaterThan(previousHeight + 0.05);
      if (level < 6) expect(max.x - min.x).toBeGreaterThan(previousWidth);
      if (level >= 5) expect(max.x - min.x).toBeGreaterThan(level <= 6 ? .93 : .84);
      expect(Math.max(-min.x, -min.z, max.x, max.z)).toBeLessThan(0.50);
      expect(geometry.getAttribute("color").count).toBe(geometry.getAttribute("position").count);
      const fortified = MODEL_SETS.danubian.city("#705868", level, true, true);
      fortified.computeBoundingBox();
      const { min: wallMin, max: wallMax } = fortified.boundingBox!;
      expect(Math.max(-wallMin.x, -wallMin.z, wallMax.x, wallMax.z)).toBeLessThan(0.5);
      fortified.dispose();
      previousHeight = max.y;
      previousWidth = max.x - min.x;
      geometry.dispose();
    }
  });

  it("raises the level-four skyline visibly above level three from the board camera", () => {
    const camera = new OrthographicCamera();
    camera.position.set(13, 17, 13);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const projected = new Vector3();
    const [third, fourth] = [3, 4].map(level => {
      const geometry = MODEL_SETS.danubian.city("#576e63", level, false, false);
      const positions = geometry.getAttribute("position");
      let top = -Infinity;
      for (let i = 0; i < positions.count; i++) {
        projected.fromBufferAttribute(positions, i).applyMatrix4(camera.matrixWorldInverse);
        top = Math.max(top, projected.y);
      }
      geometry.dispose();
      return top;
    });
    expect(fourth - third).toBeGreaterThan(0.09);
  });

  it.each([[2, 3], [3, 4], [4, 5]])("separates the level %i houses with streets", (level, expectedBlocks) => {
    const mesh = new Mesh(MODEL_SETS.danubian.city("#576e63", level, false, false), new MeshBasicMaterial());
    const ray = new Raycaster(), down = new Vector3(0, -1, 0), origin = new Vector3();
    const side = 61, occupied = new Set<number>();
    for (let z = 0; z < side; z++) for (let x = 0; x < side; x++) {
      ray.set(origin.set((x - 30) * 0.016, 2, (z - 30) * 0.016), down);
      if ((ray.intersectObject(mesh, false)[0]?.point.y ?? 0) > 0.085) occupied.add(z * side + x);
    }
    // Count disconnected roof footprints, ignoring freestanding chimneys and small ornaments.
    let blocks = 0;
    for (const start of occupied) {
      const pending = [start];
      occupied.delete(start);
      let area = 0;
      while (pending.length) {
        const id = pending.pop()!;
        area++;
        for (const next of [id - 1, id + 1, id - side, id + side])
          if (occupied.delete(next)) pending.push(next);
      }
      if (area >= 36) blocks++;
    }
    expect(blocks).toBeGreaterThanOrEqual(expectedBlocks);
    mesh.geometry.dispose();
    mesh.material.dispose();
  });

  it.each(districts)("leaves open streets and visible frontage in the %s district", district => {
    const seed = Array.from({length: 64}, (_, i) => i).find(seed => cityPlan(seed, 5).district === district)!;
    const ray = new Raycaster();
    const origin = new Vector3(), down = new Vector3(0, -1, 0);
    for (const level of [5, 6, 7, 8]) {
      const mesh = new Mesh(MODEL_SETS.danubian.city("#576e63", level, false, false, seed), new MeshBasicMaterial());
      const heightAt = (x: number, z: number) => {
        ray.set(origin.set(x, 2, z), down);
        return ray.intersectObject(mesh, false)[0]?.point.y ?? 0;
      };
      const heights = Array.from({ length: 15 }, (_, i) => (i - 7) * .06)
        .flatMap(p => [heightAt(-.425, p), heightAt(p, .425), heightAt(.425, p), heightAt(p, -.425)]);
      // An open frontage leaves part of the perimeter free of tall buildings.
      expect(heights.filter(h => h < .22).length).toBeGreaterThanOrEqual(16);
      expect(heights.filter(h => h > .22).length).toBeGreaterThanOrEqual(5);
      let open = 0;
      for (let x = -8; x <= 8; x++) for (let z = -8; z <= 8; z++)
        if (!heightAt(x * 0.05, z * 0.05)) open++;
      expect(open).toBeGreaterThan(44);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  });

  it("caps the sculpture and its cache variant at eight without capping the city itself", () => {
    const game = battlefield();
    const city = game.cities[0];
    city.level = 8;
    const atEight = cityAppearance(game.players, city);
    city.level = 12;
    expect(cityAppearance(game.players, city)).toEqual(atEight);
    const eight = MODEL_SETS.danubian.city(atEight.color, 8, true, true);
    const twelve = MODEL_SETS.danubian.city(atEight.color, 12, true, true);
    expect(twelve.getAttribute("position").array).toEqual(eight.getAttribute("position").array);
    expect(city.level).toBe(12);
    eight.dispose();
    twelve.dispose();
  });

  it("restyles a captured developed city using its new owner's asset pack and enamel", () => {
    const game = battlefield();
    game.players[0].civilization = "ida";
    game.players[1].civilization = "rina";
    const city = game.cities[1];
    city.level = 5;
    city.defenseBonus = 1;
    expect(cityAppearance(game.players, city).color).toBe(game.players[1].color);
    const unit = addUnit(game, 0, "warrior", city.x, city.y);
    unit.capturedTurn = game.round - 1;
    const captured = applyAction(game, { type: "CAPTURE", unitId: unit.id });
    expect(captured.ok).toBe(true);
    const changed = captured.state.cities.find(candidate => candidate.id === city.id)!;
    expect(changed.capitalOf).toBe(1);
    expect(cityAppearance(captured.state.players, changed)).toEqual({
      modelSet: getFactionPack("ida").modelSet, color: game.players[0].color,
      level: 5, capital: true, walls: true,
    });
    expect(cityAppearance(game.players, { ...city, owner: null })).toMatchObject({ level: 0, capital: false, walls: false });
  });
});
