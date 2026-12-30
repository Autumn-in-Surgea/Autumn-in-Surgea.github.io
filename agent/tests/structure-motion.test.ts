import { describe, expect, it } from "vitest";
import { applyAction, BUILDINGS, getBuildingLevel, getCityIncome } from "../../src/game";
import { getIndustryLevel, isIndustry } from "../../src/game/rules/cityEconomy";
import { facilityTier, roadSurfaceHeight, roadVisualTier } from "../../src/scene/buildingVisualTier";
import { roadGeometry } from "../../src/scene/RoadInlay";
import { buildTileTiers, exchangeDuration, exchangePause, planStructurePlayback, riseSeconds, roadPlaybackRate, sinkSeconds } from "../../src/store/structurePlayback";
import { exposedHeight, structureStretch } from "../../src/scene/structureMotion";
import { battlefield } from "./helpers";

describe("city and improvement exchanges", () => {
  it.each(["rise","replace"] as const)("settles a %s without lifting the foundation or extending the replay", phase => {
    const end = exchangeDuration(phase);
    const start = end - riseSeconds;
    const crest = start + .64*riseSeconds;
    expect(structureStretch(phase,start)).toBe(0);
    expect(structureStretch(phase,start+.44*riseSeconds)).toBeLessThan(0);
    expect(structureStretch(phase,crest)).toBeGreaterThan(.08);
    expect(exposedHeight(phase,true,crest,true)).toBeCloseTo(1);
    expect(structureStretch(phase,start+.84*riseSeconds)).toBeLessThan(0);
    expect(structureStretch(phase,end)).toBe(0);
    expect(structureStretch("sink",crest)).toBe(0);
    for (let ms=0; ms<=1000; ms+=8) {
      const t = ms/1000;
      const visible = exposedHeight(phase,true,t,true);
      expect(visible).toBeLessThanOrEqual(1);
      expect(visible*exposedHeight(phase,false,t)).toBe(0);
    }
  });

  it("keeps road and ordinary facility tiers local to the administering city", () => {
    const game = battlefield();
    const [capital, rival] = game.cities;
    capital.level = 4;
    rival.level = 6;
    const tiers = buildTileTiers(game.cities, game.tiles.length);
    expect(tiers[capital.territory[0]]).toBe(2);
    expect(tiers[rival.territory[0]]).toBe(3);
    expect(tiers[5 * 12 + 5]).toBe(1);
  });

  it("paves four eras of roads without adding a fourth facility stage", () => {
    const streets = [0,1,2,3,4,5,6,7,8,9,20].map(roadVisualTier);
    expect(streets).toEqual([1,1,1,2,2,3,3,4,4,4,4]);
    expect(streets.map(tier => facilityTier(tier, undefined))).toEqual([1,1,1,2,2,3,3,3,3,3,3]);
    expect(facilityTier(4, 0)).toBe(1);
  });

  it.each([true,false])("keeps all four surfaces distinct with flush paving at mixed-tier seams (overview %s)", simple => {
    const colors = new Set<string>();
    for (const tier of [1,2,3,4] as const) {
      const curve = roadGeometry(5, [], tier, simple);
      const edge: number[] = [];
      const positions = curve.getAttribute("position");
      const tint = curve.getAttribute("color");
      colors.add([tint.getX(0), tint.getY(0), tint.getZ(0)].join());
      for (let i = 0; i < positions.count; i++) {
        if (positions.getX(i) === .5 && Math.abs(positions.getY(i) - roadSurfaceHeight) < 1e-6)
          edge.push(positions.getZ(i));
      }
      expect(Math.max(...edge) - Math.min(...edge)).toBeCloseTo(.12 * .76, 5);
      curve.dispose();
    }
    expect(colors.size).toBe(4);
  });

  it("limits adjacency grades to the two processors and their town, including level zero", () => {
    expect(Object.values(BUILDINGS).map(b => b.id).filter(isIndustry)).toEqual(["granary", "factory", "town"]);
    const game = battlefield();
    const tile = game.tiles[26];
    expect(getIndustryLevel(game, tile)).toBeUndefined();
    expect(facilityTier(3, undefined)).toBe(3);
    for (const building of ["granary", "factory", "town"] as const) {
      tile.building = building;
      expect(getIndustryLevel(game, tile)).toBe(0);
      expect(facilityTier(3, getIndustryLevel(game, tile))).toBe(1);
    }
    expect([0,1,2,3,4,5,6,7,8].map(level => facilityTier(3, level))).toEqual([1,1,1,2,2,2,3,3,3]);
  });

  it.each([["granary","farm"],["factory","mine"]] as const)(
    "tracks the supply chain through %s and town without replacing the roads beneath", (building, source) => {
      const before = battlefield(), city = before.cities[0];
      city.level = 7;
      const work = 26, town = 27, sources = [14,25,15,37,38,39];
      city.territory.push(town, ...sources.slice(2));
      Object.assign(before.tiles[work], { building, road: true });
      Object.assign(before.tiles[town], { building: "town", owner: 0, road: true });
      for (const id of sources) Object.assign(before.tiles[id], { owner: 0, building: source });
      before.tiles[39].owner = 1;
      const base = getCityIncome(before, city.id);
      expect(getBuildingLevel(before, before.tiles[town])).toBe(5);
      const after = structuredClone(before);
      after.tiles[39].owner = 0;
      expect(getCityIncome(after, city.id)).toBe(base + 1);
      const rise = planStructurePlayback(before, after).structures;
      const drop = planStructurePlayback(after, before).structures;
      for (const id of [work, town]) {
        expect(getIndustryLevel(after, after.tiles[id])).toBe(6);
        expect(rise.get(id)).toMatchObject({ scenery: "replace", road: null, previousTier: 2 });
        expect(drop.get(id)).toMatchObject({ scenery: "replace", road: null, previousTier: 3 });
      }
      const promoted = structuredClone(before);
      promoted.cities[0].level = 4;
      const changes = planStructurePlayback(promoted, before).structures;
      for (const id of [work, town])
        expect(changes.get(id)).toMatchObject({ scenery: null, road: "replace" });
    });

  it("plays a farm being planted, the capital upgrade, and the neighbouring mine / road tier change on the same action", () => {
    const game = battlefield();
    const capital = game.cities[0];
    capital.level = 2;
    capital.population = 2;
    const [field, mine, road] = capital.territory.filter(id => !game.tiles[id].cityId);
    game.tiles[field].resource = "crop";
    game.tiles[mine].building = "mine";
    game.tiles[road].road = true;
    const result = applyAction(game, { type: "BUILD", tileId: field, building: "farm" });
    expect(result.ok).toBe(true);
    expect(result.state.cities[0].level).toBe(3);
    const { structures, structureDuration } = planStructurePlayback(game, result.state);
    expect(structures.get(field)).toMatchObject({ scenery: "replace", road: null });
    expect(structures.get(mine)).toMatchObject({ scenery: "replace", road: null, previousTier: 1 });
    expect(structures.get(road)).toMatchObject({ scenery: null, road: "replace" });
    expect(structures.get(12 * capital.y + capital.x)?.scenery).toBe("replace");
    expect(structureDuration).toBe(exchangeDuration("replace"));
  });

  it("replaces roads and facilities at levels three and five, then roads alone at seven", () => {
    const game = battlefield();
    const city = game.cities[0];
    const id = city.territory.find(i => !game.tiles[i].cityId)!;
    game.tiles[id].building = "lumberHut";
    game.tiles[id].terrain = "forest";
    game.tiles[id].road = true;
    for (let level = 2; level <= 10; level++) {
      city.level = level - 1;
      const after = structuredClone(game);
      after.cities[0].level = level;
      const change = planStructurePlayback(game, after).structures.get(id);
      if (level === 3 || level === 5) {
        expect(change).toMatchObject({ scenery: "replace", road: "replace", previousTier: level === 3 ? 1 : 2 });
      } else if (level === 7) {
        expect(change).toMatchObject({ scenery: null, road: "replace", previousTier: 3, previousRoadTier: 3 });
        expect(planStructurePlayback(after, game).structures.get(id)).toMatchObject({
          scenery: null, road: "replace", previousTier: 3, previousRoadTier: 4,
        });
      } else {
        expect(change).toBeUndefined();
      }
    }
  });

  it("animates an empty plot, demolition, and a road laid without disturbing a forest", () => {
    const game = battlefield();
    const [id, road] = game.cities[0].territory.filter(i => !game.tiles[i].cityId);
    game.tiles[road].terrain = "forest";
    const built = structuredClone(game);
    built.tiles[id].building = "temple";
    built.tiles[road].road = true;
    expect(planStructurePlayback(game, built).structures.get(id)?.scenery).toBe("rise");
    expect(planStructurePlayback(built, game).structures.get(id)?.scenery).toBe("sink");
    expect(planStructurePlayback(game, built).structures.get(road)).toMatchObject({ scenery: null, road: "rise" });
  });

  it("joins both halves of a new road while keeping the neighbouring city's buildings still", () => {
    const game = battlefield();
    const city = game.cities[0], cityTile = city.y * 12 + city.x;
    const road = cityTile + 1;
    game.tiles[road].terrain = "forest";
    const built = structuredClone(game);
    built.tiles[road].road = true;
    const plan = planStructurePlayback(game, built);
    expect(plan.structures.get(road)).toMatchObject({ road: "rise", scenery: null });
    expect(plan.structures.get(cityTile)).toMatchObject({ road: "replace", scenery: null });
    const explored = plan.structures.get(road)?.previousExplored;
    expect(explored).toEqual(new Set(game.players[0].explored));
    expect(plan.structures.get(cityTile)?.previousExplored).toBe(explored);
    expect(plan.structureDuration).toBeCloseTo(exchangeDuration("replace") / roadPlaybackRate);
  });

  it("replaces the captured city's model while keeping its facilities and roads in place", () => {
    const game = battlefield();
    const city = game.cities[1];
    const [id] = city.territory.filter(i => !game.tiles[i].cityId);
    game.tiles[id].building = "port";
    const captured = structuredClone(game);
    captured.cities[1].owner = 0;
    for (const i of city.territory) captured.tiles[i].owner = 0;
    const plan = planStructurePlayback(game, captured);
    expect(plan.structures.get(city.x + city.y * 12)?.scenery).toBe("replace");
    expect(plan.structures.has(id)).toBe(false);
  });

  it("shows a newly discovered skyline once and never reconstructs a change hidden behind fog", () => {
    const game = battlefield();
    const city = game.cities[1], id = city.y * 12 + city.x;
    const after = structuredClone(game);
    after.cities[1].level++;
    after.players[0].visible = after.players[0].visible.filter(i => i !== id);
    expect(planStructurePlayback(game, after).structures.has(id)).toBe(false);
    const again = structuredClone(after);
    again.players[0].visible.push(id);
    expect(planStructurePlayback(after, again).structures.has(id)).toBe(false);
    after.players[0].explored = after.players[0].explored.filter(i => i !== id);
    expect(planStructurePlayback(after, again).structures.get(id)).toMatchObject({ scenery: "rise" });
    expect(planStructurePlayback(again, structuredClone(again)).structures.size).toBe(0);
  });

  it("finishes the whole outgoing silhouette before the new one clears the surface", () => {
    expect(exposedHeight("replace", false, 0)).toBe(1);
    expect(exposedHeight("replace", true, 0)).toBe(0);
    const gap = sinkSeconds + exchangePause / 2;
    expect(exposedHeight("replace", false, gap)).toBe(0);
    expect(exposedHeight("replace", true, gap)).toBe(0);
    for (let t = 0; t <= 1.1; t += 0.005)
      expect(exposedHeight("replace", false, t) * exposedHeight("replace", true, t)).toBe(0);
    expect(exposedHeight("replace", true, exchangeDuration("replace"))).toBe(1);
    expect(exposedHeight("sink", false, exchangeDuration("sink"))).toBe(0);
  });
});
