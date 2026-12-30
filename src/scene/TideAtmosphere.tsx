import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { CanvasTexture, LinearFilter } from "three";
import { createTidePainter, tidePassSeconds, type TideSky } from "./tidePainter";

type AtmosphereProps = TideSky & {
  reducedMotion?: boolean;
  paused?: boolean;
};

/** One clock per view. No playback state is stored in the match. */
function film(canvas: HTMLCanvasElement) {
  const paint = createTidePainter(canvas);
  let previous: TideSky | null = null, current: TideSky | null = null;
  let time = 0, passedAt = 0, elapsed = 0, still = false;

  return (width: number, height: number, dt: number, props: AtmosphereProps) => {
    if (!width || !height || document.hidden) return false;
    const small = Math.min(width, height) < 600;
    // Thin particles need a little extra resolution on phones, but a full
    // device-pixel-ratio upload competes with the board and shadow map.
    const scale = Math.min(small ? 1.25 : 1, Math.sqrt((small ? 400000 : 950000)/(width*height)));
    const w = Math.round(width*scale), h = Math.round(height*scale);
    const resized = canvas.width !== w || canvas.height !== h;
    const reduced = !!props.reducedMotion;
    let changed = resized || still !== reduced;
    if (!current || (current.phase !== props.phase || current.strong !== props.strong) && !props.paused) {
      previous = current;
      current = { phase: props.phase, strong: props.strong };
      passedAt = time;
      changed = true;
    }
    still = reduced;
    if (still) {
      previous = null;
    }
    if (still || props.paused) {
      if (!changed) return false;
    } else {
      const delta = Math.min(dt, .1);
      time += delta;
      elapsed += delta;
      const interval = 1/(previous ? 30 : small ? 20 : 24);
      if (!changed && elapsed < interval) return false;
      if (time - passedAt >= tidePassSeconds) previous = null;
      elapsed %= interval;
    }
    if (resized) {
      canvas.width = w;
      canvas.height = h;
    }
    paint(time, current, previous, (time - passedAt)/tidePassSeconds, still);
    return true;
  };
}

/** Standalone view for a positioned preview, independent of the 3D camera. */
export function TideAtmosphere({ phase, strong, reducedMotion, paused }: AtmosphereProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const draw = useRef<ReturnType<typeof film> | null>(null);
  useLayoutEffect(() => {
    const canvas = ref.current!;
    const frame = draw.current ??= film(canvas);
    const props = { phase, strong, reducedMotion, paused };
    let last = performance.now(), id = 0;
    const tick = (now: number) => {
      frame(canvas.clientWidth, canvas.clientHeight, Math.max(0,now-last)/1000, props);
      last = now;
      if (!paused && !reducedMotion) id = requestAnimationFrame(tick);
    };
    const resize = new ResizeObserver(() => frame(canvas.clientWidth, canvas.clientHeight, 0, props));
    resize.observe(canvas);
    tick(last);
    return () => {
      cancelAnimationFrame(id);
      resize.disconnect();
    };
  }, [phase, strong, reducedMotion, paused]);
  return <canvas ref={ref} aria-hidden style={{position:"absolute",inset:0,width:"100%",height:"100%",pointerEvents:"none"}} />;
}

const ignoreRaycast = () => {};

/** Composite after terrain and before borders (-.25), selection and labels.
 * The canvas stores display colours. Sample them directly in screen space. */
export const BoardTideAtmosphere = memo(function BoardTideAtmosphere(props: AtmosphereProps) {
  const [{ draw, texture, uniforms }] = useState(() => {
    const canvas = document.createElement("canvas");
    const texture = new CanvasTexture(canvas);
    texture.generateMipmaps = false;
    texture.minFilter = LinearFilter;
    return { draw: film(canvas), texture, uniforms: { film: { value: texture } } };
  });
  useEffect(() => () => texture.dispose(), [texture]);
  useFrame(({ size }, dt) => {
    if (draw(size.width, size.height, dt, props)) texture.needsUpdate = true;
  });
  return <mesh name="world-tide" renderOrder={-.255} frustumCulled={false} raycast={ignoreRaycast}>
    <planeGeometry args={[2,2]} />
    <shaderMaterial transparent depthTest={false} depthWrite={false} toneMapped={false}
      uniforms={uniforms}
      vertexShader={`
        varying vec2 screenUV;
        void main() {
          screenUV = uv;
          gl_Position = vec4(position.xy, 0., 1.);
        }`}
      fragmentShader={`
        uniform sampler2D film;
        varying vec2 screenUV;
        void main() {
          gl_FragColor = texture2D(film, screenUV);
        }`} />
  </mesh>;
});
