import { describe, expect, it } from "vitest";
import { ORIGINAL_TECHNOLOGIES } from "../../src/game/data/config";
import { createTechDraft, type TechDraft } from "../../src/game/techDraft";
import { techDraftLayout } from "../../src/ui/techDraftLayout";
import { technologyLayout } from "../../src/ui/techLayout";

function checkSpacing(draft: TechDraft) {
  const { size, points, rings } = techDraftLayout(draft);
  expect(points.size).toBe(draft.nodes.length);
  expect(Number.isFinite(size)).toBe(true);
  expect(size).toBeGreaterThanOrEqual(720);
  expect(rings.at(-1)).toBeLessThanOrEqual(43);
  const cards = [...points.values()];
  for (const [i, { x, y }] of cards.entries()) {
    expect(Math.min(x, y, 100 - x, 100 - y) * size / 100).toBeGreaterThan(40);
    for (let j = 0; j < i; j++) {
      const dx = Math.abs(cards[j].x - x) * size / 100;
      const dy = Math.abs(cards[j].y - y) * size / 100;
      if (dx < 80 && dy < 56) throw new Error(`节点 ${i} 与 ${j} 重叠`);
    }
  }
}

describe("科技树编辑器放射布局", () => {
  it("八学部初始草稿与正式对局共用布局，合研项只占一个位置", () => {
    const draft = createTechDraft();
    const layout = techDraftLayout(draft);
    expect(layout).toEqual(technologyLayout());
    expect(layout.points.size).toBe(42);
    checkSpacing(draft);
  });

  it("五类旧草稿保留原有的根、分叉与末端坐标", () => {
    const draft = {
      categories: ["山地", "海洋", "森林", "城市", "骑乘"],
      nodes: ORIGINAL_TECHNOLOGIES.map(t => ({
        id: t.id, name: t.name, category: t.branch, requires: [...t.prerequisites],
      })),
    };
    const { size, rings, points } = techDraftLayout(draft);
    expect(size).toBe(720);
    expect(rings).toEqual([16, 30, 43]);
    expect(points.size).toBe(25);
    draft.categories.forEach((category, i) => {
      const axis = -Math.PI / 2 + i * Math.PI * 2 / 5;
      const nodes = draft.nodes.filter(n => n.category === category);
      const expected = [[axis, 16], [axis - .29, 30], [axis - .29, 43], [axis + .29, 30], [axis + .29, 43]];
      nodes.forEach(({ id }, index) => {
        const [angle, r] = expected[index];
        expect(points.get(id)).toEqual({ x: 50 + Math.cos(angle) * r, y: 50 + Math.sin(angle) * r });
      });
    });
  });

  it("空类目和改名不挤动现有分支，不修改草稿", () => {
    const draft = createTechDraft();
    const old = techDraftLayout(draft);
    draft.categories[0] = "工程";
    for (const node of draft.nodes) if (node.category === "工学") node.category = "工程";
    draft.categories.unshift("空一", "空二");
    draft.nodes[0].name = "改名";
    const snapshot = structuredClone(draft);
    expect(techDraftLayout(draft)).toEqual(old);
    expect(draft).toEqual(snapshot);
    expect(techDraftLayout({ categories: ["空"], nodes: [] })).toEqual({
      size: 720, rings: [], points: new Map(),
    });
  });

  it("改变合研前置会重新分层，恢复两条原前置后回到正式布局", () => {
    const draft = createTechDraft();
    const navy = draft.nodes.find(n => n.id === "blueWaterNavy")!;
    navy.requires = ["navigation", "smithery"];
    const { rings, points } = techDraftLayout(draft);
    const { x, y } = points.get(navy.id)!;
    expect(rings).toHaveLength(4);
    expect(Math.hypot(x - 50, y - 50)).toBeCloseTo(rings[3]);
    checkSpacing(draft);
    navy.requires = ["sailing", "mining"];
    expect(techDraftLayout(draft)).toEqual(technologyLayout());
  });

  it("跨类目多前置按最深的一支计算，节点顺序不影响圈层", () => {
    const draft = createTechDraft();
    draft.nodes.unshift({ id: "custom", category: "农林", name: "自建", requires: ["fishing", "smithery"] });
    draft.nodes.find(n => n.id === "roads")!.requires.push("custom");
    const { size, rings, points } = techDraftLayout(draft);
    expect(size).toBeGreaterThan(720);
    expect(rings).toHaveLength(6);
    ["climbing", "mining", "smithery", "custom", "roads", "trade"].forEach((id, depth) => {
      const { x, y } = points.get(id)!;
      expect(Math.hypot(x - 50, y - 50)).toBeCloseTo(rings[depth]);
    });
    checkSpacing(draft);
  });

  it("迁入新类目后仍保留原有依赖深度，密集根节点和扇区接缝处保持间距", () => {
    const draft = createTechDraft();
    draft.categories.push("新类目");
    draft.nodes.find(n => n.id === "navigation")!.category = "新类目";
    const moved = techDraftLayout(draft);
    const { x, y } = moved.points.get("navigation")!;
    expect(Math.hypot(x - 50, y - 50)).toBeCloseTo(moved.rings[2]);
    expect(x).toBeLessThan(50);
    expect(y).toBeLessThan(50);
    checkSpacing(draft);
    for (let i = 0; i < 50; i++) {
      const id = `test-${i}`;
      const category = i % 3 ? "工学" : "新类目";
      draft.nodes.push({ id, category, name: id, requires: i % 4 ? [] : ["climbing"] });
    }
    checkSpacing(draft);
    for (const node of draft.nodes) node.category = "工学";
    checkSpacing(draft);
  });

  it("单支深链可不断延伸，连续层级间距足够", () => {
    const draft = createTechDraft();
    for (let i = 0; i < 100; i++) {
      const id = `test-${i}`;
      draft.nodes.push({ id, category: "工学", name: id, requires: [i ? draft.nodes.at(-1)!.id : "navigation"] });
    }
    expect(techDraftLayout(draft).rings).toHaveLength(103);
    checkSpacing(draft);
  });
});
