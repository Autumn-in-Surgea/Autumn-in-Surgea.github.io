import { BOARD_FACILITY_SCALE } from "../../src/scene/buildingVisualTier";
import { AmbientLight, DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial,
  OrthographicCamera, Scene, WebGLRenderer } from "three";
import type { NationId } from "../../src/nations/types";
import { satellite } from "../../src/nations/_shared/danubian/satellite";
import { mapCameraOffset } from "../../src/scene/boardView";
import type { BuildingVisualTier } from "../../src/scene/buildingVisualTier";
import { miniatureMaterial } from "../../src/scene/miniature";

function studio() {
  const renderer = new WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(420, 420, false);
  const scene = new Scene();
  const camera = new OrthographicCamera(-.7, .7, .7, -.7, .1, 60);
  camera.position.copy(mapCameraOffset);
  camera.lookAt(0, 0, 0);
  const key = new DirectionalLight("#ffefd5", 1.95);
  key.position.set(-10, 16, 5);
  const fill = new DirectionalLight("#e1ecfa", .65);
  fill.position.set(8, 6, -10);
  scene.add(key, fill, new AmbientLight("#fffaff", .62), new HemisphereLight("#edf3ff", "#afb5c6", 1.18));
  const solid = new MeshBasicMaterial({color:"#26383e"});
  return (ctx: CanvasRenderingContext2D, nation: NationId, color: string, tier: BuildingVisualTier, far: boolean, mono: boolean) => {
    const geometry = satellite(nation, color, tier, far);
    const model = new Mesh(geometry, mono ? solid : miniatureMaterial);
    model.scale.setScalar(BOARD_FACILITY_SCALE);
    scene.add(model);
    renderer.render(scene, camera);
    ctx.drawImage(renderer.domElement, -10, -10, 140, 140);
    scene.remove(model);
    geometry.dispose();
  };
}

let render: ReturnType<typeof studio> | undefined;
export function drawTown(...args: Parameters<ReturnType<typeof studio>>) {
  (render ??= studio())(...args);
}
