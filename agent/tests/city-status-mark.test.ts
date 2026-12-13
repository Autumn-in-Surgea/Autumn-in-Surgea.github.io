import { describe, expect, it } from "vitest";
import { getCityStats } from "../../src/game";
import { roadCuts } from "../../src/game/story/roadCuts";
import { updateVisibility } from "../../src/game/rules/engine";
import { visibleCitySieges } from "../../src/scene/citySiege";
import { cityMarkWidth, cityStatusMark } from "../../src/scene/cityStatusMark";
import { addCity, addUnit, battlefield, newGame } from "./helpers";

function connectedDistrict() {
  const game = newGame({ scenario: "story", civilization: "determia" });
  const city = game.cities.find(c => c.name === "柳梁")!;
  const junction = game.cities.find(c => c.name === "扬浦")!;
  const road = junction.territory.map(i => game.tiles[i]).find(t => t.road && t.y > junction.y)!;
  game.units = [];
  const stats = () => getCityStats(game, city, roadCuts(game));
  const mark = () => {
    updateVisibility(game);
    const siege = visibleCitySieges(game, new Set(game.players[0].visible)).has(city.id);
    return cityStatusMark(stats(), city.owner === 0, siege);
  };
  return { game, city, road, stats, mark };
}

describe("city status marks", () => {
  it("keeps ordinary and unconnected cities clear of badges", () => {
    const { game, city, mark } = connectedDistrict();
    const town = game.cities.find(c => c.name === "镜川")!;
    expect(cityStatusMark(getCityStats(game, town), town.owner === 0, false)).toBeUndefined();
    const tile = city.territory.map(i => game.tiles[i]).find(t => !t.cityId && !t.road && !t.building)!;
    addUnit(game, 0, "warrior", tile.x, tile.y);
    expect(mark()).toBeUndefined();
    expect(cityMarkWidth(mark())).toBe(0);
  });

  it("reports an unseen cut only to its owner and never reveals an unseen siege", () => {
    const game = battlefield();
    const city = addCity(game, 7, 1, 0);
    for (let x = 2; x <= 6; x++) game.tiles[12 + x].road = true;
    addUnit(game, 1, "warrior", 4, 1);
    updateVisibility(game);
    expect(game.players[0].visible).not.toContain(16);
    const unseen = getCityStats(game, city);
    expect(unseen).toMatchObject({ blockaded: true, roadId: undefined });
    expect(cityStatusMark(unseen, true, false)).toBe("断路");
    expect(cityStatusMark(unseen, false, false)).toBeUndefined();
    addUnit(game, 0, "warrior", 4, 2);
    updateVisibility(game);
    expect(getCityStats(game, city).roadId).toBe(16);
    const home = game.cities[0];
    addUnit(game, 1, "cloak", home.x, home.y).hidden = true;
    updateVisibility(game);
    const siege = getCityStats(game, home);
    const shown = visibleCitySieges(game, new Set(game.players[0].visible));
    expect(siege.besieged).toBe(true);
    expect(cityStatusMark(siege, true, shown.has(home.id))).toBeUndefined();
  });

  it("marks only a real road cut and removes it on bypass or withdrawal", () => {
    const { game, road, stats, mark } = connectedDistrict();
    const income = stats().retained;
    const patrol = addUnit(game, 0, "warrior", road.x, road.y);
    expect(mark()).toBe("断路");
    expect(stats().retained).toBe(income);
    expect(stats().roadId).toBe(road.id);
    patrol.hidden = true;
    expect(mark()).toBeUndefined();
    patrol.hidden = false;
    const bypass = game.tiles[road.y * game.options.size + road.x + 1];
    bypass.road = true;
    expect(mark()).toBeUndefined();
    bypass.road = false;
    expect(mark()).toBe("断路");
    game.units = [];
    expect(mark()).toBeUndefined();
  });

  it("uses the same compact space for a siege and a blocked road, with siege taking priority", () => {
    const { game, city, road, stats, mark } = connectedDistrict();
    addUnit(game, 0, "warrior", road.x, road.y);
    const cutWidth = cityMarkWidth(mark());
    expect(cutWidth).toBeGreaterThan(0);
    expect(cutWidth).toBeLessThan(50);
    addUnit(game, 0, "warrior", city.x, city.y);
    expect(stats()).toMatchObject({ besieged: true, retained: 0 });
    expect(mark()).toBe("被围");
    expect(cityMarkWidth(mark())).toBe(cutWidth);
    game.units.pop();
    expect(mark()).toBe("断路");
  });
});
