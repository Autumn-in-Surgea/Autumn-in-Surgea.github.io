import { MeshBasicMaterial, ShaderMaterial } from "three";

export const paperSides = new MeshBasicMaterial({toneMapped:false});

// The wash and paper tooth are anchored to the sheet, crossing tile edges
// without repeating a texture on every square. Fade out subpixel fibres.
export const paperSurface = new ShaderMaterial({
  toneMapped: false,
  vertexShader: `
    attribute float joins;
    varying vec4 sharedSide;
    varying vec2 paper;
    varying vec3 tint;
    varying float face;
    varying vec2 tile;
    void main(){
      vec4 p = instanceMatrix * vec4(position,1.);
      paper = vec2(p.x+p.z,p.x-p.z)*.7071;
      tint = instanceColor;
      face = normal.y;
      tile = position.xz;
      sharedSide = mod(floor(joins / vec4(1.,2.,4.,8.)),2.);
      gl_Position = projectionMatrix * modelViewMatrix * p;
    }
  `,
  fragmentShader: `
    varying vec4 sharedSide;
    varying vec2 paper;
    varying vec3 tint;
    varying float face;
    varying vec2 tile;
    float hash(vec2 p) {
      vec3 v = fract(p.xyx * vec3(.1031,.1030,.0973));
      v += dot(v,v.yzx+33.33);
      return fract((v.x+v.y)*v.z);
    }
    float noise(vec2 p) {
      vec2 q = floor(p), r = fract(p);
      r = r*r*(3.-2.*r);
      return mix(mix(hash(q),hash(q+vec2(1,0)),r.x),
                 mix(hash(q+vec2(0,1)),hash(q+vec2(1)),r.x),r.y);
    }
    void main(){
      float soft = noise(paper*vec2(.91,1.85));
      float spread = noise(paper*vec2(4.,8.));
      float scale = fwidth(paper.x);
      float fibre = (noise(paper*vec2(29.,65.))-.5)*(1.-smoothstep(.009,.023,scale));
      float edge = max(abs(tile.x),abs(tile.y));
      float ruled = smoothstep(.5-max(.006,scale),.5,edge);
      vec2 same = mix(sharedSide.zw, sharedSide.xy, step(vec2(0.),tile));
      float sharedEdge = mix(same.y,same.x,step(abs(tile.y),abs(tile.x)));
      // Let the wash run through a bank of the same terrain. Keep a faint
      // registration mark at the corners to retain the picking grid.
      ruled *= 1. - sharedEdge * .87 * (1. - smoothstep(.38,.5,min(abs(tile.x),abs(tile.y))));
      vec3 result = tint*(1.+(soft-.5)*.135+(spread-.5)*.042+fibre*.068-ruled*.06);
      if (tint.b > tint.r*1.38) {
        float swell = paper.y*13. + soft*2.9 + sin(4.*paper.x)*.65;
        float gleam = smoothstep(.968,1.,sin(swell))*smoothstep(.58,.9,spread);
        result += tint * gleam*.28;
      }
      gl_FragColor = vec4(result * mix(.87,1.,smoothstep(.45,.91,face)),1.);
      #include <colorspace_fragment>
    }
  `,
});
