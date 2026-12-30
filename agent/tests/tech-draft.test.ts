import { describe, expect, it } from "vitest";
import { ORIGINAL_TECHNOLOGIES, TECHNOLOGIES, techFaculty } from "../../src/game/data/config";
import {
  createTechDraft, parseTechDraft, serializeTechDraft, validateTechDraft, wouldCycle,
  type TechDraft,
} from "../../src/game/techDraft";

describe("科技树编辑器草稿", () => {
  it("初始草稿复制八学部、42 个独立节点与全部前置关系", () => {
    const draft = createTechDraft();
    expect(draft.nodes).toHaveLength(42);
    expect(draft.nodes.flatMap(n => n.requires)).toHaveLength(42);
    expect(draft.nodes.filter(n => n.requires.length === 2)).toHaveLength(8);
    expect(draft.nodes.find(n => n.id === "blueWaterNavy")?.requires).toEqual(["mining", "sailing"]);
    expect(draft).toStrictEqual({
      categories: ["工学", "海事", "农林", "医学", "文教", "法政", "商学", "兵学"],
      nodes: TECHNOLOGIES.map(t =>
        ({ id: t.id, name: t.name, category: techFaculty(t), requires: t.prerequisites })),
    });
    draft.nodes.forEach((n, i) => expect(n.requires).not.toBe(TECHNOLOGIES[i].prerequisites));
    expect(parseTechDraft(serializeTechDraft(draft))).toStrictEqual(draft);
  });

  it("五类旧草稿保留原有分类、改名、自建项和前置关系", () => {
    const draft: TechDraft = {
      categories: ["山地", "海洋", "森林", "城市", "骑乘"],
      nodes: ORIGINAL_TECHNOLOGIES.map(t =>
        ({ id: t.id, name: t.name, category: t.branch, requires: [...t.prerequisites] })),
    };
    expect(draft.nodes).toHaveLength(25);
    expect(parseTechDraft(JSON.stringify(draft))).toEqual(draft);
    draft.nodes[0].name = "旧稿攀登";
    draft.nodes.push({ id: "old-custom", name: "远洋海军", category: "海洋", requires: ["navigation", "mining"] });
    expect(parseTechDraft(serializeTechDraft(draft))).toEqual(draft);
  });

  it("改名、移动、跨类目多前置和自建节点可往返，草稿与原游戏互不影响", () => {
    const initial = createTechDraft();
    const draft = createTechDraft();
    draft.categories.push("自定义");
    draft.nodes[0].name = "更名一";
    draft.nodes[0].category = "自定义";
    draft.nodes.push({ id: "custom-1", name: "自建一", category: "自定义", requires: ["climbing", "fishing"] });
    draft.nodes[1].requires.push("custom-1");
    const loaded = parseTechDraft(serializeTechDraft(draft));
    expect(loaded).toStrictEqual(draft);
    loaded.nodes.pop();
    expect(() => serializeTechDraft(loaded)).toThrow(/前置科技不存在/);
    loaded.nodes[1].requires.pop();
    expect(() => validateTechDraft(loaded)).not.toThrow();
    expect(createTechDraft()).toStrictEqual(initial);
  });

  it("导入导出统一修剪两端空白并过滤多余字段，不修改原对象", () => {
    const expected = createTechDraft();
    const draft = { ...createTechDraft(), extra: true };
    draft.categories[0] = "  工学  ";
    Object.assign(draft.nodes[0], { name: " 攀登 ", category: " 工学 ", extra: 1 });
    expect(parseTechDraft(JSON.stringify(draft))).toStrictEqual(expected);
    expect(JSON.parse(serializeTechDraft(draft))).toStrictEqual(expected);
    expect(draft.nodes[0].name).toBe(" 攀登 ");
  });

  it("预判自连、直接依赖、间接依赖和跨类目循环", () => {
    const draft = createTechDraft();
    expect(wouldCycle(draft, "fishing", "fishing")).toBe(true);
    expect(wouldCycle(draft, "fishing", "sailing")).toBe(true);
    expect(wouldCycle(draft, "fishing", "navigation")).toBe(true);
    expect(wouldCycle(draft, "navigation", "fishing")).toBe(false);
    expect(wouldCycle(draft, "fishing", "smithery")).toBe(false);
    draft.nodes.find(n => n.id === "mining")!.requires.push("navigation");
    expect(wouldCycle(draft, "fishing", "smithery")).toBe(true);
    draft.nodes.find(n => n.id === "fishing")!.requires.push("smithery");
    expect(wouldCycle(draft, "riding", "smithery")).toBe(false);
    expect(() => validateTechDraft(draft)).toThrow(/循环/);
    expect(() => parseTechDraft(JSON.stringify(draft))).toThrow(/循环/);
  });

  const invalid: [string, (draft: TechDraft) => void, RegExp][] = [
    ["无类目", d => d.categories.splice(0), /至少保留一个类目/],
    ["空白类目", d => d.categories.push(" "), /类目名称不能为空/],
    ["类目重名", d => d.categories.push(" 工学 "), /类目名称不能重复/],
    ["空白科技名", d => d.nodes[0].name = " ", /科技名称不能为空/],
    ["科技重名", d => d.nodes[0].name = " 捕鱼 ", /科技名称.*重复/],
    ["多行名称", d => d.nodes[0].name = "攀\n登", /单行纯文本/],
    ["类目标记", d => d.categories.push("<b>山地</b>"), /单行纯文本/],
    ["空白标识", d => d.nodes[0].id = " ", /科技标识不能为空/],
    ["重复标识", d => d.nodes[0].id = "fishing", /科技标识不能重复/],
    ["无效类目", d => d.nodes[0].category = "未定义", /所属类目不存在/],
    ["原有科技丢失", d => d.nodes.shift(), /缺少原有科技/],
    ["缺少前置", d => d.nodes[0].requires.push("missing"), /前置科技不存在/],
    ["重复前置", d => d.nodes[1].requires.push("climbing"), /前置关系重复/],
    ["自己为前置", d => d.nodes[0].requires.push("climbing"), /自己的前置科技/],
  ];
  it.each(invalid)("拒绝%s", (_, edit, issue) => {
    const draft = createTechDraft();
    edit(draft);
    expect(() => validateTechDraft(draft)).toThrow(issue);
    expect(() => parseTechDraft(JSON.stringify(draft))).toThrow(issue);
    expect(() => serializeTechDraft(draft)).toThrow(issue);
  });

  it("草稿损坏时提示具体中文错误", () => {
    expect(() => parseTechDraft("{")).toThrow(/有效的 JSON/);
    expect(() => parseTechDraft("null")).toThrow(/草稿/);
    expect(() => parseTechDraft("{}")).toThrow(/草稿/);
    const draft = createTechDraft();
    Object.assign(draft.nodes[0], { requires: "climbing" });
    expect(() => parseTechDraft(JSON.stringify(draft))).toThrow(/前置关系格式/);
    expect(() => parseTechDraft('{"categories":["山地"],"nodes":[null]}')).toThrow(/科技标识/);
  });
});
