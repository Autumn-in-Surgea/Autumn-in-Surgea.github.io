import { useLayoutEffect, useRef } from "react";
import type { BuildingId, Resource } from "../game/types";
import type { NationId } from "../nations/types";
import { paint } from "../scene/atlas/plates";
import { groundRatio } from "../scene/atlas/iso";
import { Pen } from "../scene/atlas/pen";
import type { BuildingVisualTier } from "../scene/buildingVisualTier";
import { Citadel } from "./BoardInsignia";

// Reuse the same orthographic paths as the board, without the surrounding
// terrain. Each command gets its own small transparent insignia.
export function OrderArt({ building, resource, nation = "imperia", color, tier = 3 }: {
  building?: BuildingId;
  tier?: BuildingVisualTier;
  resource?: Resource;
  nation?: NationId;
  color: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.resetTransform();
    ctx.clearRect(0, 0, 120, 120);
    const pen = new Pen(ctx);
    if (resource) {
      const y = resource === "ore" ? 66 : resource === "fruit" ? 50 : 55;
      ctx.translate(60, 60);
      ctx.scale(1.92, 1.92);
      ctx.translate(-60, -y);
      paint(pen, { kind: "resource", type: resource });
    } else if (building && building !== "town") {
      const x = building === "port" ? 30 : building === "mine" ? 66 : building === "lumberHut" ? 55 : 60;
      const y = building === "lumberHut" || building === "mine" || building === "forestTemple" || building === "mountainTemple" ? 59 : 50;
      ctx.translate(60, 60);
      if (building === "bridge") {
        ctx.scale(1, groundRatio);
        ctx.rotate(-Math.PI / 4);
      } else {
        const scale = building === "port" ? 1.43 : 1.34;
        ctx.scale(scale, scale);
      }
      ctx.translate(-x, -y);
      paint(pen, { kind: "facility", type: building, nation, tier, color });
    }
  }, [resource, building, nation, color, tier]);
  if (building === "town") return <Citadel size={32} />;
  return <canvas ref={ref} width={120} height={120} className="hud-order-art" aria-hidden="true" />;
}
