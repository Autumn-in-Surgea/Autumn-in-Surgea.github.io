import { describe, expect, it } from "vitest";
import { groundMarks } from "../../src/scene/BoardWeather";
import { battlefield } from "./helpers";

type Marks = ReturnType<typeof groundMarks>;

function sameBatches(actual: Marks, expected: Marks) {
  for (const name of ["shore", "shadows", "surf"] as const) {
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
    game.tiles[land].resource = "crop";
    game.players[0].technologies = [];
    const ids = [water,land], known = new Set(ids);
    const before = groundMarks(game,ids,known);
    const after = groundMarks(structuredClone(game),ids,new Set(known),before);
    expect(after.shore).toBe(before.shore);
    expect(after.surf).toBe(before.surf);
    expect(after.shadows).toBe(before.shadows);
    game.players[0].technologies.push("organization");
    const revealed = groundMarks(game,ids,known,after);
    expect(revealed.shore).toBe(before.shore);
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
      expect(last.edges.size).toBeLessThanOrEqual(ids.length*4);
    }
    check([inlet,sea]);
    check([sea,inlet]);
    known.delete(inlet+1);
    check([sea,inlet]);
    game.tiles[sea+1].terrain = "mountain";
    check([sea,inlet]);
    game.tiles[sea].building = "port";
    check([sea,inlet]);
    check([inlet]);
    game.tiles[inlet].lighthouse = true;
    check([inlet]);
    expect(last.edges.size).toBe(0);
  });
});
