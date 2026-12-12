import { useLayoutEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { springProgress } from "./motion";
import { usePlaybackClock } from "./playbackClock";

type Highlight = "selection" | "target";
type Outline = Highlight | "hover" | "reachable";

const opacity = .93;
const highlights = {
  selection: { rim: "#af7b29", light: "#fff0a9", glow: "#eab351" },
  target: { rim: "#982035", light: "#ff665f", glow: "#ed6046" },
  reachable: { rim: "#155471", light: "#93fff3", glow: "#57c9c1" },
  hover: { rim: "#9a9178", light: "#f6f0d9", glow: "#f6f0d9" },
};
const highlightPlane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const ignoreRaycast = () => {};

// Notched corners leave the middle of every reachable edge open.
function luminousMaterial(kind: Outline, round = false) {
  const palette = highlights[kind];
  const dot = !round && (kind === "reachable" || kind === "target");
  return new THREE.ShaderMaterial({
    uniforms: {
      rim: { value: new THREE.Color(palette.rim) },
      light: { value: new THREE.Color(palette.light) },
      glow: { value: new THREE.Color(palette.glow) },
      opacity: { value: opacity },
      radius: { value: round ? .372 : .43 },
      thickness: { value: kind === "hover" ? .016 : dot ? .021 : .037 },
      rounded: { value: round ? 1 : 0 },
      dotRadius: { value: dot ? .114 : 0 },
      dotPosition: { value: new THREE.Vector2(kind === "target" ? 0.255 : 0, kind === "target" ? 0.255 : 0) },
    },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
    vertexShader: `
      varying vec2 tilePoint;
      void main() {
        tilePoint = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 rim;
      uniform vec3 light;
      uniform vec3 glow;
      uniform float opacity;
      uniform float radius;
      uniform float thickness;
      uniform float rounded;
      uniform float dotRadius;
      uniform vec2 dotPosition;
      varying vec2 tilePoint;
      void main() {
        float box = max(abs(tilePoint.x), abs(tilePoint.y));
        float distanceFromLine = abs(mix(box, length(tilePoint), rounded) - radius);
        float aa = clamp(fwidth(distanceFromLine) * 0.66, 0.003, 0.035);
        float core = 1.0 - smoothstep(thickness * 0.46, thickness * 0.46 + aa, distanceFromLine);
        float edge = 1.0 - smoothstep(thickness, thickness + aa, distanceFromLine);
        float halo = 1.0 - smoothstep(thickness, thickness + 0.046, distanceFromLine);
        float coverage = max(edge, halo * halo * 0.36);
        vec3 color = mix(mix(glow, rim, edge), light, core);

        if (dotRadius > 0.0) {
          float corner = smoothstep(.29,.36,min(abs(tilePoint.x),abs(tilePoint.y)));
          coverage *= corner * (dotPosition.x > 0. ? .91 : .51);
          float distanceToDot = length(tilePoint - dotPosition);
          float dotEdge = 1.0 - smoothstep(dotRadius - aa * 0.6, dotRadius + aa * 0.6, distanceToDot);
          float dotCore = 1.0 - smoothstep(dotRadius * 0.66, dotRadius * 0.66 + aa, distanceToDot);
          float glint = 1. - smoothstep(.023,.032,length(tilePoint - dotPosition + vec2(-.027,.026)));
          vec3 bead = mix(rim, mix(light,vec3(1.),glint*.83), dotCore);
          color = mix(color, bead, dotEdge);
          coverage = max(coverage, dotEdge);
        }

        if (coverage < 0.004) discard;
        gl_FragColor = vec4(color, coverage * opacity);
        #include <colorspace_fragment>
      }
    `,
  });
}

const squareMaterials = {
  selection: luminousMaterial("selection"),
  target: luminousMaterial("target"),
  reachable: luminousMaterial("reachable"),
  hover: luminousMaterial("hover"),
};
const ringMaterials = {
  selection: luminousMaterial("selection", true),
  target: luminousMaterial("target", true),
};

// Share the board clock so the outline, halo and selected piece react
// together. Changing kind retriggers the spring even on a reused mesh.
function useOutlineSpring(kind: Outline, reducedMotion: boolean, size: number) {
  const mesh = useRef<THREE.Mesh>(null);
  const clock = usePlaybackClock();
  const start = useRef(-Infinity);
  useLayoutEffect(() => {
    start.current = reducedMotion || kind === "hover" ? -Infinity : clock.time;
    mesh.current?.scale.setScalar(start.current === -Infinity ? 1 : 1-size);
  },[clock,kind,reducedMotion,size]);
  useFrame(() => {
    if (start.current === -Infinity || !mesh.current) return;
    const t = (clock.time-start.current)/290;
    mesh.current.scale.setScalar(1-size*(1-springProgress(t)));
    if (t >= 1) start.current = -Infinity;
  });
  return mesh;
}

export function SquareOutline({ kind, height, reducedMotion }: { kind: Outline; height: number; reducedMotion: boolean }) {
  const square = useOutlineSpring(kind,reducedMotion,kind === "reachable" ? .19 : .32);
  return (
    <mesh
      ref={square}
      name={`tile-highlight-${kind}`}
      position={[0, height, 0]}
      geometry={highlightPlane}
      material={squareMaterials[kind]}
      renderOrder={2}
      raycast={ignoreRaycast}
      dispose={null}
    />
  );
}

export function SelectionHalo({
  kind,
  reducedMotion,
}: {
  kind: Highlight;
  reducedMotion: boolean;
}) {
  const ring = useOutlineSpring(kind,reducedMotion,.34);
  return (
    <mesh
      ref={ring}
      name={`unit-highlight-${kind}`}
      geometry={highlightPlane}
      material={ringMaterials[kind]}
      position={[0, 0.035, 0]}
      renderOrder={3}
      raycast={ignoreRaycast}
      dispose={null}
    />
  );
}
