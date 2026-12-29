import { useRef } from "react";
import type { RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { Matrix4, Vector3 } from "three";
import type { MapBadge, OpenBadge } from "./mapOrders";
import { OrderMark } from "./OrderMark";
import "./actionBadges.css";

export { getMapBadges } from "./mapOrders";
export type { BadgeAction, MapBadge, OpenBadge } from "./mapOrders";

const badgeKey = ({ tileId, action }: MapBadge) => `${tileId}:${action}`;
const descriptions = {
  upgrade: "选择升级奖励", promote: "可晋升老兵", capture: "可占领", examine: "可探索遗迹", harvest: "可采集海星",
  logging: "正在伐木", training: "正在训练", refitting: "正在改装",
};

export interface MapBadgesProps {
  badges: MapBadge[];
  badgeElements: RefObject<Map<string, HTMLElement>>;
}

export function MapBadgeLayer({
  badges, badgeElements, onOpen,
}: MapBadgesProps & { onOpen?: OpenBadge }) {
  return (
    <div className="map-action-layer">
      {badges.map(badge => {
        const { tileId, action, unitId } = badge;
        const key = badgeKey(badge);
        return <button type="button" key={key} className="map-action-badge" data-action={action}
          data-phase={badge.remaining !== undefined ? "working" : "ready"}
          aria-label={`${badge.cityName ?? badge.unitName ?? ""}${action === "training" && badge.remaining === 0 ? "等待交付" : descriptions[action]}`}
          ref={el => {
            if (el) badgeElements.current.set(key, el);
            else badgeElements.current.delete(key);
          }}
          onClick={() => onOpen?.(tileId, action, unitId)}>
          <OrderMark badge={badge}/>
        </button>;
      })}
    </div>
  );
}

export function projectMapBadge(
  badge: MapBadge,
  renderedIds: Set<number>,
  viewProjection: Matrix4,
  size: { width: number; height: number },
  screen: Vector3,
  compact = false,
): boolean {
  if (!renderedIds.has(badge.tileId)) return false;
  screen.fromArray(badge.position).applyMatrix4(viewProjection);
  if (
    Math.abs(screen.x) > 1 ||
    Math.abs(screen.y) > 1 ||
    Math.abs(screen.z) > 1
  )
    return false;
  screen.x = ((screen.x + 1) * size.width) / 2 + (badge.column ?? 0) * (compact ? 11.5 : 17);
  screen.y = ((1 - screen.y) * size.height) / 2;
  return true;
}

// Keep badges anchored to their models without a React
// update on every camera frame. The same tile budget as the 3D models applies.
export function MapBadgePositions({
  badges,
  badgeElements,
  renderedIds,
}: MapBadgesProps & {
  renderedIds: Set<number>;
}) {
  const point = useRef(new Vector3());
  const matrix = useRef(new Matrix4());
  const previous = useRef({
    matrix: new Matrix4(),
    width: -1,
    height: -1,
    badges: null as MapBadge[] | null,
    renderedIds: null as Set<number> | null,
  });
  useFrame(({ camera, size }) => {
    if (badges.length === 0) return;
    const view = previous.current;
    camera.updateMatrixWorld();
    matrix.current.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    if (
      view.badges === badges &&
      view.renderedIds === renderedIds &&
      view.width === size.width &&
      view.height === size.height &&
      view.matrix.equals(matrix.current)
    )
      return;
    view.matrix.copy(matrix.current);
    Object.assign(view, {
      badges,
      renderedIds,
      width: size.width,
      height: size.height,
    });
    const compact = camera.zoom < 57;
    for (const badge of badges) {
      const element = badgeElements.current.get(badgeKey(badge));
      if (!element) {
        view.badges = null;
        continue;
      }
      const inView = projectMapBadge(
        badge,
        renderedIds,
        matrix.current,
        size,
        point.current,
        compact,
      );
      element.style.visibility = inView ? "visible" : "hidden";
      if (!inView) continue;
      element.style.left = `${point.current.x.toFixed(1)}px`;
      element.style.top = `${point.current.y.toFixed(1)}px`;
      element.toggleAttribute("data-compact", compact);
    }
  });
  return null;
}
