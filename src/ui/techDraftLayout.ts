import { createTechDraft, type TechDraft } from "../game/techDraft";
import { technologyLayout } from "./techLayout";

type Point = { x: number; y: number };
const baseSize = 720;
const gameRings = [16, 30, 43];
// Work in percent of the original canvas, leaving room for fixed 80 × 56 cards.
const spacing = (Math.hypot(80, 56) + 6) * 100 / baseSize;

const template = createTechDraft();

/** Renaming a node or faculty and adding empty categories keep the game's positions. */
function matchesTemplate({ categories, nodes }: TechDraft) {
  if (nodes.length !== template.nodes.length) return false;
  const used = new Set(nodes.map(n => n.category));
  const sectors = categories.filter(name => used.has(name));
  return nodes.every((node, i) => {
    const source = template.nodes[i];
    return node.id === source.id &&
      node.category === sectors[template.categories.indexOf(source.category)] &&
      node.requires.length === source.requires.length &&
      node.requires.every(id => source.requires.includes(id));
  });
}

/** Assign the ring after the deepest prerequisite, even across categories. */
function depths({ nodes }: TechDraft) {
  const children = new Map(nodes.map(n => [n.id, [] as string[]]));
  const pending = new Map(nodes.map(n => [n.id, n.requires.length]));
  const depth = new Map(nodes.map(n => [n.id, 0]));
  for (const node of nodes)
    for (const id of node.requires) children.get(id)!.push(node.id);
  const ready = nodes.filter(n => !n.requires.length).map(n => n.id);
  for (const id of ready) for (const child of children.get(id)!) {
    depth.set(child, Math.max(depth.get(child)!, depth.get(id)! + 1));
    const left = pending.get(child)! - 1;
    pending.set(child, left);
    if (!left) ready.push(child);
  }
  return depth;
}

export function techDraftLayout(draft: TechDraft): {
  size: number; rings: number[]; points: Map<string, Point>;
} {
  if (matchesTemplate(draft)) return technologyLayout();
  const depth = depths(draft);
  const byCategory = new Map(draft.categories.map(category => [category, {
    layers: new Map<number, TechDraft["nodes"]>(), width: 1,
  }]));
  for (const node of draft.nodes) {
    const sector = byCategory.get(node.category)!;
    const level = depth.get(node.id)!;
    const layer = sector.layers.get(level) ?? [];
    layer.push(node);
    sector.layers.set(level, layer);
    sector.width = Math.max(sector.width, layer.length);
  }

  // Empty categories don't displace existing nodes. Wider branches get more arc.
  const sectors = [...byCategory.values()].filter(s => s.layers.size);
  const total = sectors.reduce((sum, s) => sum + s.width, 0);
  const radial: { id: string; angle: number }[][] = [];
  let start = -(sectors[0]?.width ?? 0) / 2;
  for (const { layers, width } of sectors) {
    const axis = -Math.PI / 2 + (start + width / 2) * Math.PI * 2 / total;
    // Retain the angles of five-branch drafts saved before the faculty expansion.
    const spread = 5.8 * width / total;
    const offsets = new Map<string, number>();
    for (const [level, layer] of [...layers].sort(([a], [b]) => a - b)) {
      const ordered = layer.map(node => {
        const parents = node.requires.filter(id => offsets.has(id));
        const mean = parents.reduce((sum, id) => sum + offsets.get(id)!, 0) / (parents.length || 1);
        return { id: node.id, mean };
      }).sort((a, b) => a.mean - b.mean);
      ordered.forEach(({ id, mean }, i) => {
        const offset = layer.length === 1 ? mean : ((i + 0.5) / layer.length - 0.5) * spread;
        offsets.set(id, offset);
        (radial[level] ??= []).push({ id, angle: axis + offset });
      });
    }
    start += width;
  }

  const classic = sectors.length === 5 && radial.length === 3 && sectors.every(({ layers }) =>
    layers.get(0)?.length === 1 && layers.get(1)?.length === 2 && layers.get(2)?.length === 2);
  const radii: number[] = [];
  for (const [level, ring] of radial.entries()) {
    if (classic) {
      radii.push(gameRings[level]);
      continue;
    }
    let radius = level === 0 ? gameRings[0] : radii[level - 1] + spacing;
    // In angular order the closest pair is adjacent, including across the seam.
    if (ring.length > 1) {
      let previous = ring.at(-1)!.angle - Math.PI * 2;
      for (const { angle } of ring) {
        radius = Math.max(radius, spacing / (2 * Math.sin((angle - previous) / 2)));
        previous = angle;
      }
    }
    radii.push(radius);
  }
  const size = Math.max(baseSize, Math.ceil((radii.at(-1) ?? 0) * baseSize / 43));
  const rings = radii.map(radius => radius * baseSize / size);
  const points = new Map<string, Point>();
  radial.forEach((ring, level) => {
    for (const { id, angle } of ring)
      points.set(id, { x: 50 + Math.cos(angle) * rings[level], y: 50 + Math.sin(angle) * rings[level] });
  });
  return { size, rings, points };
}
