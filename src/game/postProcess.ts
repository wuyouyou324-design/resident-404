import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const HorrorGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uChromatic: { value: 0.0008 },
    uGrain: { value: 0.004 },
    uVignette: { value: 0.24 },
    uAnomaly: { value: 0.0 },
    uBlackout: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uChromatic;
    uniform float uGrain;
    uniform float uVignette;
    uniform float uAnomaly;
    uniform float uBlackout;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 dir = vUv - 0.5;
      float dist = length(dir);
      float ca = uChromatic + uAnomaly * 0.0045;

      float r = texture2D(tDiffuse, vUv - dir * ca * dist * 2.2).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv + dir * ca * dist * 2.2).b;
      vec3 col = vec3(r, g, b);

      // Clear eerie cold cyan-blue glow tint preserving authentic tile & prop colors
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 coldTint = vec3(0.88, 0.99, 1.06);
      vec3 anomalyTint = vec3(1.06, 0.88, 0.92);
      vec3 tint = mix(coldTint, anomalyTint, uAnomaly);
      col = mix(vec3(luma), col, 0.90) * tint;

      // Ultra-subtle film grain (keeps smooth plaster walls clean)
      float n = (rand(vUv * 512.0 + uTime * 17.0) - 0.5) * uGrain;
      col += n;

      // Gentle framing vignette (keeps corners clearly readable!)
      float vig = smoothstep(0.95, 0.28, dist * (1.0 + uVignette));
      col *= mix(0.68, 1.0, vig);

      // Reality-shift blackout dip
      col *= (1.0 - uBlackout * 0.92);

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};

export interface PostProcessPipeline {
  composer: EffectComposer;
  gradePass: ShaderPass;
  bloomPass: UnrealBloomPass;
  resize: (width: number, height: number) => void;
  updateUniforms: (elapsed: number, anomaly: number, blackout: number) => void;
  render: () => void;
  dispose: () => void;
}

export function createPostProcessPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
): PostProcessPipeline {
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, Math.floor(width / 3)), Math.max(1, Math.floor(height / 3))),
    0.34, // crisp eerie cold glow halo limited strictly to emissive fluorescent tubes & exit signs
    0.46,
    0.95,
  );
  composer.addPass(bloomPass);

  const gradePass = new ShaderPass(HorrorGradeShader);
  composer.addPass(gradePass);

  return {
    composer,
    gradePass,
    bloomPass,
    resize: (w: number, h: number) => {
      composer.setSize(w, h);
      bloomPass.resolution.set(Math.max(1, Math.floor(w / 3)), Math.max(1, Math.floor(h / 3)));
    },
    updateUniforms: (elapsed: number, anomaly: number, blackout: number) => {
      gradePass.uniforms.uTime.value = elapsed;
      gradePass.uniforms.uAnomaly.value = anomaly;
      gradePass.uniforms.uBlackout.value = blackout;
    },
    render: () => {
      composer.render();
    },
    dispose: () => {
      composer.dispose();
    },
  };
}
