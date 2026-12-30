import { ORIGINAL_TECHNOLOGIES, TECH_FACULTIES, TECHNOLOGIES, techFaculty } from "./data/config";

export interface TechDraft {
  categories: string[];
  nodes: { id: string; name: string; category: string; requires: string[] }[];
}

export function createTechDraft(): TechDraft {
  return {
    categories: TECH_FACULTIES.map(faculty => faculty.name),
    nodes: TECHNOLOGIES.map(tech => ({
      id: tech.id, name: tech.name, category: techFaculty(tech), requires: [...tech.prerequisites],
    })),
  };
}

/** A proposed prerequisite must not already depend on this node. */
export function wouldCycle(draft: TechDraft, nodeId: string, prerequisiteId: string): boolean {
  const links = new Map(draft.nodes.map(n => [n.id, n.requires]));
  const pending = new Set([prerequisiteId]);
  for (const id of pending) {
    if (id === nodeId) return true;
    for (const parent of links.get(id) ?? []) pending.add(parent);
  }
  return false;
}

function label(value: string, field: string): string {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${field}不能为空。`);
  const text = value.trim();
  if (/[<>\u0000-\u001f\u007f]/u.test(text)) throw new Error(`${field}只能使用单行纯文本。`);
  return text;
}

function identifier(value: string) {
  const id = label(value, "科技标识");
  if (/\s/u.test(value)) throw new Error("科技标识不能含有空白字符。");
  return id;
}

function normalize(draft: TechDraft): TechDraft {
  if (!Array.isArray(draft?.categories) || !Array.isArray(draft.nodes))
    throw new Error("请选择科技树编辑器导出的草稿。");
  if (!draft.categories.length) throw new Error("至少保留一个类目。");
  const categories = draft.categories.map(name => label(name, "类目名称"));
  const categoryNames = new Set(categories);
  if (categoryNames.size !== categories.length) throw new Error("类目名称不能重复。");

  const ids = new Set<string>(), names = new Set<string>();
  const nodes = draft.nodes.map(node => {
    const id = identifier(node?.id);
    const name = label(node.name, "科技名称");
    const category = label(node.category, "所属类目");
    if (ids.has(id)) throw new Error("科技标识不能重复。");
    if (names.has(name)) throw new Error(`科技名称「${name}」重复。`);
    if (!categoryNames.has(category)) throw new Error(`「${name}」的所属类目不存在。`);
    if (!Array.isArray(node.requires)) throw new Error(`「${name}」的前置关系格式有误。`);
    const requires = node.requires.map(identifier);
    if (requires.includes(id)) throw new Error(`「${name}」不能作为自己的前置科技。`);
    if (new Set(requires).size !== requires.length) throw new Error(`「${name}」的前置关系重复。`);
    ids.add(id);
    names.add(name);
    return { id, name, category, requires };
  });
  // Older drafts contain only the original technologies and the user's additions.
  for (const t of ORIGINAL_TECHNOLOGIES)
    if (!ids.has(t.id)) throw new Error(`草稿缺少原有科技「${t.name}」。`);

  // Count dependencies once for a full import, including cross-category edges.
  // An iterative topological walk also handles long chains without recursion.
  const dependents = new Map(nodes.map(n => [n.id, [] as string[]]));
  const remaining = new Map(nodes.map(n => [n.id, n.requires.length]));
  for (const node of nodes) for (const id of node.requires) {
    const children = dependents.get(id);
    if (!children) throw new Error(`「${node.name}」的前置科技不存在。`);
    children.push(node.id);
  }
  const ready = nodes.filter(n => !n.requires.length).map(n => n.id);
  for (const id of ready) for (const child of dependents.get(id)!) {
    const count = remaining.get(child)! - 1;
    remaining.set(child, count);
    if (!count) ready.push(child);
  }
  if (ready.length !== nodes.length) throw new Error("前置关系形成了循环，请检查科技之间的依赖。");
  return { categories, nodes };
}

export function validateTechDraft(draft: TechDraft): void {
  normalize(draft);
}

export function parseTechDraft(raw: string): TechDraft {
  let data: TechDraft;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error("科技树草稿不是有效的 JSON 文件。");
  }
  return normalize(data);
}

export function serializeTechDraft(draft: TechDraft): string {
  return JSON.stringify(normalize(draft), null, 2);
}
