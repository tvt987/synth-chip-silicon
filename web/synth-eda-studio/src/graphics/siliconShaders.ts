import * as THREE from 'three';

/**
 * Wave 11 Squadron 11E Custom GLSL Shaders for SYNTH-CHIP-SILICON:
 *   1. SiliconThermalWarpageGLSL  — Bilinear 16x16 Gauss-Seidel thermal + IR-drop + CTE warpage
 *   2. WaferDiffractionGLSL       — 300mm EUV wafer iridescent diffraction grating + reticle scan
 *   3. ClockTreeSpineGLSL         — Multi-level H-tree clock spine + UCIe 2.0 coherent pulses
 *   4. ColdplateSectionGLSL       — Liquid coldplate / immersion micro-channel cutaway + flow
 *   5. CleanroomChamberGLSL       — ISO-1 amber/obsidian metrology bay horizon & EUV optics cone
 */

// ---------------------------------------------------------------------------
// 1. SiliconThermalWarpageGLSL (16x16 Gauss-Seidel DataTexture + CTE Warpage)
// ---------------------------------------------------------------------------

export const SILICON_THERMAL_WARPAGE_VERTEX = /* glsl */ `
  uniform float uWarpageUm;
  uniform float uPackageHalfSpan;
  uniform float uWarpVisualScale;

  varying vec2 vPkgUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vWarpDisp;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    // Map world XZ in [-uPackageHalfSpan, +uPackageHalfSpan] -> [0, 1] for 16x16 Gauss-Seidel grid
    vec2 normXz = clamp(
      (worldPos.xz / max(uPackageHalfSpan * 2.0, 0.001)) + 0.5,
      0.0,
      1.0
    );
    vPkgUv = normXz;

    // Timoshenko parabolic plate dome warpage (uWarpageUm microns -> subtle physical curvature)
    vec2 centered = (normXz - 0.5) * 2.0;
    float r2 = dot(centered, centered);
    float disp = (uWarpageUm / 250.0) * uWarpVisualScale * (r2 - 0.35);
    worldPos.y += disp;
    vWarpDisp = disp;

    // Analytic normal perturbation for parabolic plate curvature
    float slopeK = (uWarpageUm / 250.0) * uWarpVisualScale * 0.25;
    vec3 wNorm = normalize(mat3(modelMatrix) * normal);
    vec3 curvedNorm = normalize(wNorm + vec3(-centered.x * slopeK, 0.0, -centered.y * slopeK));
    vWorldNormal = curvedNorm;
    vWorldPos = worldPos.xyz;

    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const SILICON_THERMAL_WARPAGE_FRAGMENT = /* glsl */ `
  uniform sampler2D uThermalMap;
  uniform float uTime;
  uniform float uThermalBlend;
  uniform float uIrDropBlend;
  uniform float uIrDropPct;
  uniform float uEuvMode;
  uniform float uTjMaxC;
  uniform vec2 uHotspotUv;
  uniform vec3 uBaseTint;
  uniform vec3 uKeyLightDir;

  varying vec2 vPkgUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying float vWarpDisp;

  vec3 siliconThermalPalette(float normT) {
    float t = clamp(normT, 0.0, 1.0);
    // Cleanroom metrology thermal ramp: deep obsidian-teal -> sapphire -> amber-copper -> incandescent crimson
    vec3 c0 = vec3(0.05, 0.24, 0.36);
    vec3 c1 = vec3(0.08, 0.62, 0.54);
    vec3 c2 = vec3(0.88, 0.56, 0.16);
    vec3 c3 = vec3(0.98, 0.30, 0.10);
    vec3 c4 = vec3(1.00, 0.86, 0.58);
    if (t < 0.28) return mix(c0, c1, t / 0.28);
    if (t < 0.58) return mix(c1, c2, (t - 0.28) / 0.30);
    if (t < 0.84) return mix(c2, c3, (t - 0.58) / 0.26);
    return mix(c3, c4, (t - 0.84) / 0.16);
  }

  vec3 irDropPalette(float droop) {
    float d = clamp(droop, 0.0, 1.0);
    vec3 safeCol = vec3(0.07, 0.68, 0.58);
    vec3 warnCol = vec3(0.95, 0.64, 0.15);
    vec3 critCol = vec3(0.96, 0.22, 0.26);
    return d < 0.5 ? mix(safeCol, warnCol, d * 2.0) : mix(warnCol, critCol, (d - 0.5) * 2.0);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uKeyLightDir);
    vec3 H = normalize(V + L);

    // Bilinear sample from 16x16 Gauss-Seidel thermal DataTexture (R = normTemp [30..135C], G = powerNorm, B = zoneId)
    vec4 fea = texture2D(uThermalMap, vPkgUv);
    float normTemp = fea.r;
    float powerNorm = fea.g;

    // Fine 2nm GAA nanosheet silicon lithography reticle micro-pattern
    vec2 microUv = fract(vPkgUv * 32.0);
    float subGrid = smoothstep(0.05, 0.0, min(microUv.x, microUv.y))
                  + smoothstep(0.05, 0.0, min(1.0 - microUv.x, 1.0 - microUv.y));
    vec2 cellUv = fract(vPkgUv * 128.0);
    float finPattern = 0.5 + 0.5 * sin(cellUv.x * 6.28318 * 2.0) * sin(cellUv.y * 6.28318);

    // Mirror-finish silicon wafer base with copper/amber cleanroom specular reflection
    float NdotL = max(dot(N, L), 0.0);
    float NdotV = max(dot(N, V), 0.001);
    float NdotH = max(dot(N, H), 0.0);
    float fresnel = pow(1.0 - NdotV, 4.0);
    float spec = pow(NdotH, 68.0) * 1.15;

    vec3 mirrorSi = uBaseTint * (0.42 + 0.72 * NdotL)
                  + vec3(0.96, 0.68, 0.36) * (fresnel * 0.42 + spec * 0.55)
                  + vec3(0.24, 0.55, 0.82) * (finPattern * 0.06);

    // Subtle engraved lithography reticle copper trace glint
    mirrorSi += vec3(0.86, 0.52, 0.22) * subGrid * (0.14 + 0.22 * uEuvMode);

    // Continuous thermal radiance + isotherm contour lines
    vec3 thermalCol = siliconThermalPalette(normTemp);
    float isoWave = abs(fract(normTemp * 9.0) - 0.5);
    float isoLine = smoothstep(0.055, 0.015, isoWave) * uThermalBlend * 0.35;

    // Localized hotspot pulse when Tj exceeds 105C throttle limit
    float distHot = length(vPkgUv - uHotspotUv);
    float hotRing = exp(-distHot * 14.0) * smoothstep(0.62, 0.88, normTemp);
    float throttlePulse = uTjMaxC > 105.0 ? (0.65 + 0.35 * sin(uTime * 5.2)) : 0.28;

    // Live IR-drop spatial droop field centered on compute core high-current zones
    float irField = clamp((uIrDropPct / 8.5) * (0.45 + 0.75 * powerNorm), 0.0, 1.0);
    vec3 irCol = irDropPalette(irField);

    vec3 blended = mix(mirrorSi, thermalCol * (0.55 + 0.65 * NdotL) + spec * 0.25, uThermalBlend);
    blended = mix(blended, irCol * (0.62 + 0.45 * NdotL), uIrDropBlend * 0.68);
    blended += thermalCol * (hotRing * throttlePulse * (0.35 + 0.55 * uThermalBlend));
    blended += vec3(1.0, 0.85, 0.55) * isoLine;

    // Actinic 13.5nm EUV inspection sheen when EUV mode is active
    if (uEuvMode > 0.01) {
      float scanX = fract(uTime * 0.22);
      float beam = exp(-abs(vPkgUv.x - scanX) * 26.0);
      blended += vec3(0.62, 0.42, 0.98) * beam * uEuvMode * 0.52;
    }

    gl_FragColor = vec4(blended, 1.0);
  }
`;

export function createSiliconThermalWarpageMaterial(
  thermalTexture: THREE.DataTexture,
  options: {
    packageHalfSpan?: number;
    baseTint?: THREE.ColorRepresentation;
  } = {},
): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    vertexShader: SILICON_THERMAL_WARPAGE_VERTEX,
    fragmentShader: SILICON_THERMAL_WARPAGE_FRAGMENT,
    uniforms: {
      uThermalMap: { value: thermalTexture },
      uTime: { value: 0 },
      uWarpageUm: { value: 46.0 },
      uPackageHalfSpan: { value: options.packageHalfSpan ?? 7.4 },
      uWarpVisualScale: { value: 0.26 },
      uThermalBlend: { value: 0.42 },
      uIrDropBlend: { value: 0.0 },
      uIrDropPct: { value: 3.3 },
      uEuvMode: { value: 0.0 },
      uTjMaxC: { value: 95.0 },
      uHotspotUv: { value: new THREE.Vector2(0.5, 0.5) },
      uBaseTint: { value: new THREE.Color(options.baseTint ?? '#1e2736') },
      uKeyLightDir: { value: new THREE.Vector3(0.55, 0.78, 0.34).normalize() },
    },
  });
  mat.userData.tvtCustomShader = 'SiliconThermalWarpageGLSL';
  return mat;
}

// ---------------------------------------------------------------------------
// 2. WaferDiffractionGLSL (300mm EUV Silicon Wafer Iridescent Grating)
// ---------------------------------------------------------------------------

export const WAFER_DIFFRACTION_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;

  void main() {
    vUv = uv;
    vLocalPos = position;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const WAFER_DIFFRACTION_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uEuvIntensity;
  uniform float uDieGridScale;
  uniform vec3 uKeyLightDir;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;

  // Physically inspired spectral thin-film / 1st-order grating diffraction ramp
  vec3 spectralIridescence(float phase) {
    vec3 a = vec3(0.50, 0.48, 0.52);
    vec3 b = vec3(0.45, 0.42, 0.46);
    vec3 c = vec3(1.0, 1.0, 1.0);
    vec3 d = vec3(0.08, 0.34, 0.64);
    return a + b * cos(6.28318 * (c * phase + d));
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uKeyLightDir);
    vec3 H = normalize(V + L);

    // Radial coordinates across 300mm wafer top face
    vec2 diskPos = vLocalPos.xz;
    float radius = length(diskPos);
    float normR = radius / 12.6;

    // Reticle die stepping grid + 80um scribe lanes
    vec2 stepped = diskPos * uDieGridScale;
    vec2 cellFrac = fract(stepped);
    float scribeX = smoothstep(0.045, 0.0, min(cellFrac.x, 1.0 - cellFrac.x));
    float scribeY = smoothstep(0.045, 0.0, min(cellFrac.y, 1.0 - cellFrac.y));
    float scribe = clamp(scribeX + scribeY, 0.0, 1.0);

    // 3mm edge exclusion polished silicon rim (normR > 0.945)
    float insideActive = 1.0 - smoothstep(0.935, 0.955, normR);

    // Anisotropic diffraction grating phase driven by viewing + lighting azimuth against die axes
    float viewGrating = dot(normalize(V.xz + vec2(0.001)), vec2(0.866, 0.5));
    float lightGrating = dot(normalize(L.xz + vec2(0.001)), vec2(0.5, 0.866));
    float dieHash = fract(sin(dot(floor(stepped), vec2(12.9898, 78.233))) * 43758.5453);
    float phase = viewGrating * 1.45 + lightGrating * 0.85 + normR * 0.55 + dieHash * 0.14;

    float NdotV = max(dot(N, V), 0.001);
    float NdotL = max(dot(N, L), 0.0);
    float spec = pow(max(dot(N, H), 0.0), 96.0);
    float fresnel = pow(1.0 - NdotV, 3.2);

    // Monocrystalline mirror-silicon substrate base
    vec3 siliconBase = vec3(0.11, 0.13, 0.17) * (0.55 + 0.65 * NdotL);
    vec3 diffSpectrum = spectralIridescence(phase);

    // Combine mirror silicon, iridescent diffraction, and warm copper-amber cleanroom highlights
    float iridescenceStrength = (0.28 + 0.34 * fresnel + 0.30 * uEuvIntensity) * insideActive;
    vec3 color = mix(siliconBase, diffSpectrum * 0.72, iridescenceStrength);

    // Subtle micro-circuit reticle sub-bands inside each die
    float subBand = 0.5 + 0.5 * sin(cellFrac.x * 31.4159) * cos(cellFrac.y * 25.1327);
    color += diffSpectrum * subBand * 0.07 * insideActive;

    // Scribe lanes (champagne-copper etched channels) + polished bevel rim
    vec3 scribeCol = mix(vec3(0.76, 0.50, 0.24), vec3(0.54, 0.78, 0.98), uEuvIntensity);
    color = mix(color, scribeCol, scribe * 0.48 * insideActive);
    color += vec3(0.95, 0.72, 0.42) * spec * 0.9;
    color += vec3(0.82, 0.62, 0.36) * (1.0 - insideActive) * (0.22 + 0.35 * fresnel);

    // High-NA 0.55 NA EUV exposure scanner slit sweeping across wafer reticle columns
    float slitX = sin(uTime * 0.65) * 9.5;
    float slitGlow = exp(-abs(diskPos.x - slitX) * 2.4) * insideActive;
    vec3 slitColor = mix(vec3(0.96, 0.62, 0.22), vec3(0.58, 0.42, 0.99), uEuvIntensity);
    color += slitColor * slitGlow * (0.14 + 0.52 * uEuvIntensity);

    gl_FragColor = vec4(color, 1.0);
  }
`;

export function createWaferDiffractionMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    vertexShader: WAFER_DIFFRACTION_VERTEX,
    fragmentShader: WAFER_DIFFRACTION_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uEuvIntensity: { value: 0.15 },
      uDieGridScale: { value: 0.52 },
      uKeyLightDir: { value: new THREE.Vector3(0.55, 0.78, 0.34).normalize() },
    },
  });
  mat.userData.tvtCustomShader = 'WaferDiffractionGLSL';
  return mat;
}

// ---------------------------------------------------------------------------
// 3. ClockTreeSpineGLSL (H-Tree Clock Spine & UCIe 2.0 Coherent Pulse)
// ---------------------------------------------------------------------------

export const CLOCK_TREE_SPINE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const CLOCK_TREE_SPINE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uClockFreqScale;
  uniform float uTimingHealth;
  uniform float uOpacity;
  uniform vec3 uSpineColor;
  uniform vec3 uAlertColor;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  float hTreeLevel(vec2 p, float width) {
    // Draws a crisp symmetric H-spine centered at (0.5, 0.5)
    vec2 q = abs(p - 0.5);
    float barH = step(q.y, width) * step(q.x, 0.26);
    float legV = step(abs(q.x - 0.25), width) * step(q.y, 0.26);
    return clamp(barH + legV, 0.0, 1.0);
  }

  void main() {
    // 2-level fractal H-tree clock distribution network
    float lvl1 = hTreeLevel(vUv, 0.022);
    vec2 quadUv = fract(vUv * 2.0);
    float lvl2 = hTreeLevel(quadUv, 0.028) * 0.78;
    float spineMask = clamp(lvl1 + lvl2, 0.0, 1.0);

    // Subtle perimeter power ring + pads
    vec2 edge = abs(vUv - 0.5);
    float borderRing = step(0.455, max(edge.x, edge.y)) * (1.0 - step(0.485, max(edge.x, edge.y)));
    float totalMask = clamp(spineMask + borderRing * 0.65, 0.0, 1.0);
    if (totalMask < 0.04) discard;

    // Outward Manhattan wave pulse from root PLL center (0.5, 0.5)
    float manhattan = abs(vUv.x - 0.5) + abs(vUv.y - 0.5);
    float wave = 0.5 + 0.5 * sin(manhattan * 16.0 - uTime * (3.2 * uClockFreqScale));
    float pulse = pow(wave, 3.0);

    vec3 baseCol = mix(uAlertColor, uSpineColor, clamp(uTimingHealth, 0.0, 1.0));
    vec3 col = baseCol * (0.65 + 0.95 * pulse) + vec3(1.0, 0.92, 0.78) * pulse * 0.35;

    gl_FragColor = vec4(col, totalMask * uOpacity);
  }
`;

export function createClockTreeSpineMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    vertexShader: CLOCK_TREE_SPINE_VERTEX,
    fragmentShader: CLOCK_TREE_SPINE_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uClockFreqScale: { value: 1.0 },
      uTimingHealth: { value: 1.0 },
      uOpacity: { value: 0.76 },
      uSpineColor: { value: new THREE.Color('#f5a623') },
      uAlertColor: { value: new THREE.Color('#ef4444') },
    },
  });
  mat.userData.tvtCustomShader = 'ClockTreeSpineGLSL';
  return mat;
}

// ---------------------------------------------------------------------------
// 4. ColdplateSectionGLSL (Liquid Coldplate / Immersion Cutaway Micro-Channels)
// ---------------------------------------------------------------------------

export const COLDPLATE_SECTION_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const COLDPLATE_SECTION_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uFlowSpeed;
  uniform float uHeatRatio;
  uniform float uImmersionMode;
  uniform float uOpacity;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.8);

    // Skived micro-channel laminar coolant jets along X axis
    float channel = 0.5 + 0.5 * sin(vUv.y * 94.247);
    float stream = 0.5 + 0.5 * sin(vUv.x * 28.0 - uTime * uFlowSpeed + channel * 2.1);
    float bubble = pow(0.5 + 0.5 * sin(vUv.x * 46.0 - uTime * (uFlowSpeed * 1.45)) * cos(vUv.y * 52.0), 4.0);

    // Coolant shifts from cold supply teal-sapphire -> warm return amber as heat rises
    vec3 coldCol = mix(vec3(0.06, 0.64, 0.88), vec3(0.28, 0.82, 0.96), uImmersionMode);
    vec3 warmCol = vec3(0.96, 0.48, 0.16);
    float gradX = clamp(vUv.x * 0.75 + uHeatRatio * 0.45, 0.0, 1.0);
    vec3 fluidCol = mix(coldCol, warmCol, gradX * 0.65);

    // Copper skived fins embedded between micro-channels
    vec3 copperFin = vec3(0.84, 0.48, 0.22);
    vec3 col = mix(fluidCol * (0.72 + 0.35 * stream), copperFin, smoothstep(0.68, 0.88, channel) * 0.52);
    col += vec3(0.88, 0.96, 1.0) * bubble * (0.28 + 0.48 * uImmersionMode);
    col += vec3(0.95, 0.78, 0.46) * fresnel * 0.55;

    float alpha = clamp(uOpacity * (0.48 + 0.42 * fresnel + 0.18 * stream), 0.15, 0.92);
    gl_FragColor = vec4(col, alpha);
  }
`;

export function createColdplateSectionMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    vertexShader: COLDPLATE_SECTION_VERTEX,
    fragmentShader: COLDPLATE_SECTION_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uFlowSpeed: { value: 3.4 },
      uHeatRatio: { value: 0.45 },
      uImmersionMode: { value: 0.0 },
      uOpacity: { value: 0.78 },
    },
  });
  mat.userData.tvtCustomShader = 'ColdplateSectionGLSL';
  return mat;
}

// ---------------------------------------------------------------------------
// 5. CleanroomChamberGLSL (ISO-1 Cleanroom Amber/Obsidian Litho Bay Backdrop)
// ---------------------------------------------------------------------------

export const CLEANROOM_CHAMBER_VERTEX = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const CLEANROOM_CHAMBER_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uModeBlend; // 0 = Amber Cleanroom, 1 = EUV Darkroom, 2 = Thermal IR
  uniform vec3 uAmberGlow;
  uniform vec3 uEuvGlow;
  uniform vec3 uThermalGlow;

  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vec3 dir = normalize(vWorldPos);
    float elev = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);

    // Architectural ISO-1 bay gradients (zero sunset pink, deep obsidian + calibrated lithography bays)
    vec3 zenithCol = mix(vec3(0.035, 0.045, 0.068), vec3(0.025, 0.030, 0.075), clamp(uModeBlend, 0.0, 1.0));
    vec3 wallCol = mix(vec3(0.075, 0.068, 0.062), vec3(0.055, 0.065, 0.115), clamp(uModeBlend, 0.0, 1.0));
    vec3 floorCol = vec3(0.028, 0.032, 0.044);

    vec3 col = elev > 0.48
      ? mix(wallCol, zenithCol, smoothstep(0.48, 0.92, elev))
      : mix(floorCol, wallCol, smoothstep(0.08, 0.48, elev));

    // Recessed cleanroom overhead lightbar strips & vertical wall louvers
    float bandH = smoothstep(0.045, 0.0, abs(dir.y - 0.18));
    float louver = 0.5 + 0.5 * cos(atan(dir.z, dir.x) * 16.0);
    vec3 accent = uModeBlend < 1.0
      ? mix(uAmberGlow, uEuvGlow, uModeBlend)
      : mix(uEuvGlow, uThermalGlow, clamp(uModeBlend - 1.0, 0.0, 1.0));

    col += accent * bandH * (0.28 + 0.18 * louver);

    // Overhead HEPA laminar filter ceiling panels
    float ceilingGlow = smoothstep(0.62, 0.94, dir.y);
    float panelGrid = smoothstep(0.25, 0.85, abs(sin(dir.x * 14.0)) * abs(sin(dir.z * 14.0)));
    col += accent * ceilingGlow * panelGrid * 0.16;

    // Gentle cleanroom optical metrology scan horizon
    float pulse = 0.92 + 0.08 * sin(uTime * 0.9);
    gl_FragColor = vec4(col * pulse, 1.0);
  }
`;

export function createCleanroomChamberMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    vertexShader: CLEANROOM_CHAMBER_VERTEX,
    fragmentShader: CLEANROOM_CHAMBER_FRAGMENT,
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uModeBlend: { value: 0.0 },
      uAmberGlow: { value: new THREE.Color('#f59e0b') },
      uEuvGlow: { value: new THREE.Color('#818cf8') },
      uThermalGlow: { value: new THREE.Color('#ea580c') },
    },
  });
  mat.userData.tvtCustomShader = 'CleanroomChamberGLSL';
  return mat;
}
