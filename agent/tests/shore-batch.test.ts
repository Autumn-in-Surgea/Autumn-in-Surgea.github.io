import { describe, expect, it } from "vitest";
import { groundMarks } from "../../src/scene/BoardWeather";
import { battlefield } from "./helpers";

type Marks = ReturnType<typeof groundMarks>;

function sameBatches(actual: Marks, expected: Marks) {
  for (const name of ["shadows", "surf"] as const) {
    const a = actual[name], b = expected[name];
    for (const key of Object.keys(b.attributes)) {
      const left = a.getAttribute(key).array, right = b.getAttribute(key).array;
      expect(left.length).toBe(right.length);
      expect(left.every((value, i) => Object.is(value,right[i])),name + " " + key).toBe(true);
    }
    expect(a.index!.count).toBe(b.index!.count);
    expect(a.index!.array.every((value,i) => value === b.index!.array[i])).toBe(true);
  }
}

describe("coastal viewport reuse", () => {
  it("keeps all buffers through a cloned action, and only changes contact shadows on resource discovery", () => {
    const game = battlefield();
    const water = 4 * game.options.size + 4, land = water+1;
    game.tiles[water].terrain = "shallow";
    game.tiles[water].resource = "starfish";
    game.players[0].technologies = [];
    const ids = [water,land], known = new Set(ids);
    const before = groundMarks(game,ids,known);
    const after = groundMarks(structuredClone(game),ids,new Set(known),before);
    expect(after.surf).toBe(before.surf);
    expect(after.shadows).toBe(before.shadows);
    game.players[0].technologies.push("fishing");
    const revealed = groundMarks(game,ids,known,after);
    expect(revealed.surf).toBe(before.surf);
    expect(revealed.shadows).not.toBe(before.shadows);
    sameBatches(revealed,groundMarks(game,ids,known));
  });

  it("preserves exact vertices and draw order while panning, exploring, editing and building", () => {
    const game = battlefield();
    const sea = 4 * game.options.size + 4, inlet = sea+2;
    game.tiles[sea].terrain = "shallow";
    game.tiles[inlet].terrain = "deep";
    const known = new Set(game.tiles.map(t => t.id));
    let last = groundMarks(game,[sea],known);
    function check(ids: number[]) {
      last = groundMarks(game,ids,known,last);
      sameBatches(last,groundMarks(game,ids,known));
      expect(last.surf.index!.count).toBeLessThanOrEqual(ids.length * 4 * 6);
    }
    check([inlet,sea]);
    check([sea,inlet]);
    expect(last.surf.index!.count).toBe(8 * 6);
    known.delete(inlet+1);
    check([sea,inlet]);
    expect(last.surf.index!.count).toBe(7 * 6);
    game.tiles[sea+1].terrain = "mountain";
    check([sea,inlet]);
    const surf = last.surf;
    game.tiles[sea].building = "port";
    check([sea,inlet]);
    expect(last.surf).toBe(surf);
    expect(last.shadows.index!.count).toBe(6);
    check([inlet]);
    expect(last.shadows.index!.count).toBe(0);
    game.tiles[inlet].lighthouse = true;
    check([inlet]);
    expect(last.surf.index!.count).toBe(3 * 6);
    expect(last.shadows.index!.count).toBe(6);
  });
});
