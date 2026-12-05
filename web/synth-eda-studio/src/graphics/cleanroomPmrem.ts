import * as THREE from 'three';
import type { StudioPmremRig } from './proceduralPmrem';

interface CleanroomPanelSpec {
  readonly position: readonly [number, number, number];
  readonly lookAt: readonly [number, number, number];
  readonly size: readonly [number, number];
  readonly colorHex: string;
  readonly intensity: number;
}

function bakeCleanroomPmrem(
  renderer: THREE.WebGLRenderer,
  topHex: string,
  midHex: string,
  bottomHex: string,
  panels: readonly CleanroomPanelSpec[],
): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  const domeGeo = new THREE.SphereGeometry(40, 24, 16);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(topHex) },
      uMid: { value: new THREE.Color(midHex) },
      uBottom: { value: new THREE.Color(bottomHex) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uBottom;
      varying vec3 vDir;
      void main() {
        float y = clamp(vDir.y, -1.0, 1.0);
        vec3 col = y >= 0.0
          ? mix(uMid, uTop, pow(y, 0.72))
          : mix(uMid, uBottom, pow(-y, 0.72));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  const disposables: Array<{ dispose(): void }> = [domeGeo, domeMat];
  for (const spec of panels) {
    const geo = new THREE.PlaneGeometry(spec.size[0], spec.size[1]);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(spec.colorHex).multiplyScalar(spec.intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(spec.position[0], spec.position[1], spec.position[2]);
    mesh.lookAt(spec.lookAt[0], spec.lookAt[1], spec.lookAt[2]);
    envScene.add(mesh);
    disposables.push(geo, mat);
  }

  const target = pmrem.fromScene(envScene, 0.022);
  for (const d of disposables) {
    d.dispose();
  }
  pmrem.dispose();
  return target;
}

class CleanroomRig implements StudioPmremRig {
  private readonly target: THREE.WebGLRenderTarget;
  private readonly defaultIntensity: number;
  private isDisposed = false;

  public constructor(target: THREE.WebGLRenderTarget, defaultIntensity: number) {
    this.target = target;
    this.defaultIntensity = defaultIntensity;
  }

  public get texture(): THREE.Texture {
    return this.target.texture;
  }

  public applyToScene(scene: THREE.Scene, intensity = this.defaultIntensity): void {
    if (this.isDisposed) return;
    if (scene.environment !== this.target.texture) {
      scene.environment = this.target.texture;
    }
    scene.environmentIntensity = intensity;
  }

  public dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;
    this.target.dispose();
  }
}

/**
 * ISO-1 Semiconductor Cleanroom Lithography Chamber IBL:
 * Warm amber photolithography safelights + cool sapphire metrology fill + obsidian bounce.
 */
export class CleanroomAmberPMREM extends CleanroomRig {
  public constructor(renderer: THREE.WebGLRenderer) {
    super(
      bakeCleanroomPmrem(renderer, '#0b0e16', '#1a1510', '#06080d', [
        { position: [-8, 22, 3], lookAt: [-4, 0, 0], size: [4.4, 28], colorHex: '#ffbe6b', intensity: 5.2 },
        { position: [8, 22, -3], lookAt: [4, 0, 0], size: [3.8, 28], colorHex: '#fff0d8', intensity: 4.5 },
        { position: [20, 8, 14], lookAt: [0, 1, 0], size: [16, 5.5], colorHex: '#ff9b3d', intensity: 3.4 },
        { position: [-20, 9, -12], lookAt: [0, 1, 0], size: [16, 5.0], colorHex: '#7cc8ff', intensity: 2.6 },
        { position: [0, -14, 6], lookAt: [0, 0, 0], size: [22, 16], colorHex: '#3d2a1b', intensity: 0.85 },
      ]),
      1.08,
    );
  }
}

/**
 * 13.5nm High-NA EUV Actinic Metrology Chamber IBL:
 * High-contrast ultraviolet-indigo reticle collector overhead + gold wafer bevel rim.
 */
export class EuvMetrologyPMREM extends CleanroomRig {
  public constructor(renderer: THREE.WebGLRenderer) {
    super(
      bakeCleanroomPmrem(renderer, '#060814', '#10152a', '#04050b', [
        { position: [0, 23, 0], lookAt: [0, 0, 0], size: [12, 12], colorHex: '#c4b5fd', intensity: 5.4 },
        { position: [-16, 10, 10], lookAt: [0, 1, 0], size: [16, 4.5], colorHex: '#60a5fa', intensity: 3.5 },
        { position: [18, 7, -12], lookAt: [0, 1, 0], size: [14, 4.0], colorHex: '#f59e0b', intensity: 2.8 },
      ]),
      1.05,
    );
  }
}
