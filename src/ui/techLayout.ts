import { TECHNOLOGIES, TECH_FACULTIES } from "../game/data/config";

/** Square shared by the match and a fresh editor draft. Percent coordinates
 * leave room for 80px nodes when three outer leaves share a sector. */
export function technologyLayout() {
  const size = 940;
  const rings = [15, 29, 43];
  const points = new Map<string, { x: number; y: number }>();
  const sector = 2 * Math.PI / TECH_FACULTIES.length;
  function place(id: string, ring: number, angle: number) {
    points.set(id, {
      x: 50 + Math.sin(angle) * rings[ring],
      y: 50 - Math.cos(angle) * rings[ring],
    });
  }

  TECH_FACULTIES.forEach(({ root, left, right, joint }, index) => {
    const axis = index * sector;
    place(root, 0, axis);
    for (const branch of [left, right]) {
      const side = branch === left ? -1 : 1;
      place(branch, 1, axis + side * sector / 4);
      const leaf = TECHNOLOGIES.find(t => t.prerequisites.length === 1 && t.prerequisites[0] === branch);
      if (leaf) place(leaf.id, 2, axis + side * sector * .19);
    }
    // One node midway between faculties, with two incoming edges.
    place(joint, 2, axis + sector / 2);
  });
  return { size, rings, points };
}
