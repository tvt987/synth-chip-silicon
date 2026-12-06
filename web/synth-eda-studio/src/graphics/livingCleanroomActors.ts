import * as THREE from 'three';
import type { CleanroomChoreographyPose } from '../engines/cleanroomActivityDirector';
import type { DisposableRegistry } from './proceduralPbrFoundry';
import { dampValue } from './studioStageRuntime';

export interface LivingCleanroomActorsOptions {
  readonly isSwiftShader: boolean;
}

export interface LivingCleanroomActorsHandle {
  readonly root: THREE.Group;
  update(
    pose: CleanroomChoreographyPose,
    dt: number,
    elapsedSec: number,
    euvModeOverride: boolean
  ): void;
}

const ACCENT_COLORS = [
  new THREE.Color('#f59e0b'), // 0: FOUP Load Amber
  new THREE.Color('#a78bfa'), // 1: EUV 13.5nm Violet
  new THREE.Color('#38bdf8'), // 2: Metrology QC Cyan
  new THREE.Color('#34d399'), // 3: Yield Bin Emerald
] as const;

const CONSOLE_EMISSIVE_COLORS = [
  new THREE.Color('#d97706'),
  new THREE.Color('#8b5cf6'),
  new THREE.Color('#0ea5e9'),
  new THREE.Color('#10b981'),
] as const;

function createTransferWaferTexture(size: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size * 0.5;
    const cy = size * 0.5;
    const r = size * 0.48;

    ctx.fillStyle = '#0c1322';
    ctx.fillRect(0, 0, size, size);

    // Rainbow silicon thin-film iridescent sweep
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0.0, '#1e3a8a');
    grad.addColorStop(0.18, '#38bdf8');
    grad.addColorStop(0.36, '#a78bfa');
    grad.addColorStop(0.54, '#f472b6');
    grad.addColorStop(0.72, '#fbbf24');
    grad.addColorStop(0.88, '#34d399');
    grad.addColorStop(1.0, '#2563eb');

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Anisotropic metallic reflection highlight band
    const sheen = ctx.createRadialGradient(cx * 0.78, cy * 0.72, r * 0.04, cx, cy, r * 1.05);
    sheen.addColorStop(0.0, 'rgba(255, 255, 255, 0.72)');
    sheen.addColorStop(0.28, 'rgba(186, 230, 253, 0.25)');
    sheen.addColorStop(0.68, 'rgba(15, 23, 42, 0.32)');
    sheen.addColorStop(1.0, 'rgba(248, 250, 252, 0.45)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, size, size);

    // Precision 300mm EUV die stepping grid & copper-gold scribe lanes
    const step = Math.max(14, Math.floor(size / 14));
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.58)';
    ctx.lineWidth = Math.max(1, size / 256);
    for (let x = 0; x <= size; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }
    for (let y = 0; y <= size; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }

    // Subtle micro-reticle bands inside dies
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    for (let x = 2; x < size; x += step) {
      for (let y = 2; y < size; y += step) {
        if (((x + y) / step) % 2 === 0) {
          ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
        }
      }
    }

    ctx.restore();

    // Polished 3mm silicon bevel perimeter + notch
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = Math.max(3, size * 0.018);
    ctx.beginPath();
    ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createTelemetryConsoleTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 320;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep cleanroom holographic console backing
    ctx.fillStyle = '#07101f';
    ctx.fillRect(0, 0, w, h);

    // Subtle blueprint grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Top telemetry header bar
    ctx.fillStyle = '#0f213d';
    ctx.fillRect(10, 10, w - 20, 34);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 10, w - 20, 34);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 15px Consolas, monospace';
    ctx.fillText('SYNTH-FAB // 0.55NA EUV YIELD CONSOLE', 22, 32);

    ctx.fillStyle = '#34d399';
    ctx.fillText('ISO-1 LIVE', w - 114, 32);

    // Left circular 300mm wafer die yield map
    const wCx = 132;
    const wCy = 182;
    const wR = 96;
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(wCx, wCy, wR, 0, Math.PI * 2);
    ctx.stroke();

    const cell = 15;
    for (let gx = -5; gx <= 5; gx++) {
      for (let gy = -5; gy <= 5; gy++) {
        const px = wCx + gx * cell;
        const py = wCy + gy * cell;
        if (Math.hypot(px - wCx, py - wCy) > wR - 10) continue;
        const hash = Math.abs((gx * 31 + gy * 17) % 19);
        ctx.fillStyle =
          hash === 3
            ? '#f87171'
            : hash === 7 || hash === 13
              ? '#f59e0b'
              : '#34d399';
        ctx.fillRect(px - 5, py - 5, 10, 10);
      }
    }

    // Cyan metrology crosshair over wafer map
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(wCx - wR - 6, wCy);
    ctx.lineTo(wCx + wR + 6, wCy);
    ctx.moveTo(wCx, wCy - wR - 6);
    ctx.lineTo(wCx, wCy + wR + 6);
    ctx.stroke();

    // Right metrics cards
    const cards: Array<[string, string, string, number]> = [
      ['KGD YIELD', '94.6%', '#34d399', 64],
      ['EUV 13.5nm', '55 mJ/cm2', '#a78bfa', 122],
      ['WARPAGE', '46.2 um', '#38bdf8', 180],
    ];
    for (const [k, v, col, cy] of cards) {
      ctx.fillStyle = '#0d182b';
      ctx.fillRect(256, cy, 240, 48);
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(256, cy, 240, 48);
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 12px Consolas, monospace';
      ctx.fillText(k, 268, cy + 19);
      ctx.fillStyle = col;
      ctx.font = 'bold 20px Consolas, monospace';
      ctx.fillText(v, 268, cy + 40);
    }

    // Bottom EUV dose waveform panel
    ctx.fillStyle = '#0a1424';
    ctx.fillRect(256, 238, 240, 68);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(256, 238, 240, 68);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i <= 44; i++) {
      const px = 264 + i * 5.1;
      const py = 274 + Math.sin(i * 0.45) * 16 + Math.cos(i * 0.9) * 6;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 11px Consolas, monospace';
    ctx.fillText('BIN-1 PASS // TAPE-OUT READY', 268, 254);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createTabletScreenTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 192;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#061121';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, w - 12, h - 12);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 14px Consolas, monospace';
    ctx.fillText('DIE METROLOGY QC', 18, 28);

    // 4-chiplet inspection mini-floorplan
    const rects: Array<[number, number, string]> = [
      [22, 44, '#34d399'],
      [132, 44, '#34d399'],
      [22, 114, '#38bdf8'],
      [132, 114, '#a78bfa'],
    ];
    for (const [rx, ry, col] of rects) {
      ctx.fillStyle = 'rgba(15, 33, 61, 0.95)';
      ctx.fillRect(rx, ry, 100, 56);
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.strokeRect(rx, ry, 100, 56);
      ctx.fillStyle = col;
      ctx.fillRect(rx + 8, ry + 10, 34, 8);
      ctx.fillRect(rx + 8, ry + 26, 62, 6);
      ctx.fillRect(rx + 8, ry + 38, 48, 6);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds and mounts all Wave 18 Living World 3D cleanroom actors into the scene:
 *  1. Sculpted 3D Cleanroom Process Engineer in ISO-Class-1 Bunny Suit (open bright face + visor + tablet)
 *  2. Illuminated Glass Yield & EUV Litho Telemetry Console
 *  3. 300mm FOUP Wafer Cassette Load-Port (6 racked wafers + animated door + beacon)
 *  4. Articulated 300mm FOUP Wafer-Handling Robot Arm + Shimmering Iridescent 300mm Wafer
 *  5. 13.5nm EUV Exposure Beam, Reticle Slit, Metrology QC Laser Grid & Emerald Yield Halo
 *
 * ZERO PointLights, ZERO rAF allocations, 100% DisposableRegistry tracked!
 */
export function createLivingCleanroomActors(
  scene: THREE.Scene,
  reg: DisposableRegistry,
  options: LivingCleanroomActorsOptions
): LivingCleanroomActorsHandle {
  const root = new THREE.Group();
  root.name = 'LivingCleanroomActorsRoot';
  scene.add(root);

  const trackMat = <T extends THREE.Material>(m: T): T => {
    m.userData.sharedManaged = true;
    return reg.track(m);
  };

  // Shared high-craft cleanroom materials (ZERO PointLights)
  const bunnySuitMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f1f5fb',
      emissive: new THREE.Color('#1e293b'),
      emissiveIntensity: 0.14,
      roughness: 0.48,
      metalness: 0.06,
    })
  );
  const cobaltTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#2563eb',
      emissive: new THREE.Color('#1d4ed8'),
      emissiveIntensity: 0.22,
      roughness: 0.36,
      metalness: 0.24,
    })
  );
  const bootieMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1d4ed8',
      roughness: 0.44,
      metalness: 0.12,
    })
  );
  const gloveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#bfdbfe',
      roughness: 0.42,
      metalness: 0.05,
    })
  );
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f4cba8',
      emissive: new THREE.Color('#4a2412'),
      emissiveIntensity: 0.16,
      roughness: 0.46,
      metalness: 0.02,
    })
  );
  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#271b16',
      roughness: 0.62,
      metalness: 0.08,
    })
  );
  const scleraMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: new THREE.Color('#e2e8f0'),
      emissiveIntensity: 0.24,
      roughness: 0.18,
    })
  );
  const irisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1e1b2e',
      roughness: 0.14,
      metalness: 0.18,
    })
  );
  const pupilMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#05050a' })
  );
  const catchlightMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#ffffff' })
  );
  const smileMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#c95c63',
      emissive: new THREE.Color('#7f1d1d'),
      emissiveIntensity: 0.14,
      roughness: 0.36,
    })
  );
  const blushMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#f4978e',
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    })
  );
  const visorGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#dbeafe',
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 0.08,
      transparent: true,
      opacity: 0.13,
      roughness: 0.08,
      metalness: 0.15,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const pearlRobotMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#edf2f7',
      emissive: new THREE.Color('#1e293b'),
      emissiveIntensity: 0.12,
      roughness: 0.28,
      metalness: 0.28,
    })
  );
  const brushedTiMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.26,
      metalness: 0.88,
    })
  );
  const darkChassisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.38,
      metalness: 0.72,
    })
  );
  const copperAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d97706',
      roughness: 0.26,
      metalness: 0.88,
    })
  );

  // =========================================================================
  // 1. SCULPTED 3D CLEANROOM PROCESS ENGINEER (ISO-CLASS-1 BUNNY SUIT)
  //    Grounded flush on optical bench at (+13.6, -1.66, +4.8) — full silhouette clear of console!
  // =========================================================================
  const engineerGroup = new THREE.Group();
  engineerGroup.name = 'CleanroomProcessEngineer';
  engineerGroup.position.set(13.6, -1.66, 4.8);
  engineerGroup.rotation.y = -0.44; // 3/4 toward glass console, wafer & viewer!
  root.add(engineerGroup);

  // Grounded Cleanroom Anti-Static Blue Booties & Legs (y = 0.0 .. 3.12)
  const legGeo = reg.track(new THREE.CapsuleGeometry(0.24, 1.02, 6, 12));
  const thighGeo = reg.track(new THREE.CapsuleGeometry(0.28, 1.04, 6, 12));
  const bootSoleGeo = reg.track(new THREE.BoxGeometry(0.46, 0.12, 0.94));
  const bootToeGeo = reg.track(new THREE.SphereGeometry(0.23, 12, 10));
  const bootCuffGeo = reg.track(new THREE.CylinderGeometry(0.24, 0.27, 0.38, 14));
  const seamStripeGeo = reg.track(new THREE.BoxGeometry(0.05, 2.35, 0.08));

  for (const side of [-1, 1]) {
    const lx = side * 0.34;
    // Boot sole seated cleanly at y = 0.06 (bottom flush at y = 0.0 -> world -1.66!)
    const sole = new THREE.Mesh(bootSoleGeo, bootieMat);
    sole.position.set(lx, 0.06, 0.10);
    sole.castShadow = true;
    engineerGroup.add(sole);

    const toe = new THREE.Mesh(bootToeGeo, bootieMat);
    toe.position.set(lx, 0.16, 0.44);
    toe.scale.set(0.95, 0.65, 1.1);
    engineerGroup.add(toe);

    const cuff = new THREE.Mesh(bootCuffGeo, cobaltTrimMat);
    cuff.position.set(lx, 0.30, 0.02);
    engineerGroup.add(cuff);

    const calf = new THREE.Mesh(legGeo, bunnySuitMat);
    calf.position.set(lx, 1.06, 0.0);
    calf.castShadow = true;
    engineerGroup.add(calf);

    const thigh = new THREE.Mesh(thighGeo, bunnySuitMat);
    thigh.position.set(lx, 2.26, 0.0);
    thigh.castShadow = true;
    engineerGroup.add(thigh);

    const stripe = new THREE.Mesh(seamStripeGeo, cobaltTrimMat);
    stripe.position.set(lx + side * 0.25, 1.68, 0.0);
    engineerGroup.add(stripe);
  }

  // Pelvis & ESD Grounding Belt
  const pelvis = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.56, 0.54, 0.62, 18)),
    bunnySuitMat
  );
  pelvis.position.set(0, 3.04, 0);
  pelvis.scale.set(1.16, 1.0, 0.78);
  pelvis.castShadow = true;
  engineerGroup.add(pelvis);

  const esdBelt = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.60, 0.59, 0.18, 20)),
    darkChassisMat
  );
  esdBelt.position.set(0, 3.24, 0);
  esdBelt.scale.set(1.16, 1.0, 0.80);
  engineerGroup.add(esdBelt);

  const beltBuckle = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(0.28, 0.20, 0.12)),
    cobaltTrimMat
  );
  beltBuckle.position.set(0, 3.24, 0.46);
  engineerGroup.add(beltBuckle);

  const esdLedMat = trackMat(new THREE.MeshBasicMaterial({ color: '#34d399' }));
  const esdLed = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.10, 0.06, 0.04)), esdLedMat);
  esdLed.position.set(0.32, 3.24, 0.46);
  engineerGroup.add(esdLed);

  // Upper Body Pivot (breathing + gentle expressive stance sway)
  const upperBodyPivot = new THREE.Group();
  upperBodyPivot.position.set(0, 3.28, 0);
  engineerGroup.add(upperBodyPivot);

  const torso = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.68, 0.52, 1.88, 20)),
    bunnySuitMat
  );
  torso.position.set(0, 0.96, 0);
  torso.scale.set(1.18, 1.0, 0.74);
  torso.castShadow = true;
  upperBodyPivot.add(torso);

  // Rounded shoulder yoke
  const shoulderCap = new THREE.Mesh(
    reg.track(new THREE.SphereGeometry(0.76, 18, 12)),
    bunnySuitMat
  );
  shoulderCap.position.set(0, 1.82, 0);
  shoulderCap.scale.set(1.14, 0.36, 0.72);
  upperBodyPivot.add(shoulderCap);

  // Cobalt vertical ESD zipper piping & collar trim
  const chestZip = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(0.09, 1.76, 0.08)),
    cobaltTrimMat
  );
  chestZip.position.set(0, 0.96, 0.48);
  upperBodyPivot.add(chestZip);

  const collarRing = new THREE.Mesh(
    reg.track(new THREE.TorusGeometry(0.45, 0.085, 10, 24)),
    cobaltTrimMat
  );
  collarRing.rotation.x = Math.PI * 0.5;
  collarRing.position.set(0, 2.02, 0.02);
  upperBodyPivot.add(collarRing);

  // Cleanroom Fab ID Badge on left chest
  const idBadge = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(0.28, 0.36, 0.05)),
    cobaltTrimMat
  );
  idBadge.position.set(0.36, 1.38, 0.48);
  upperBodyPivot.add(idBadge);

  const idCardFace = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(0.22, 0.24, 0.02)),
    bunnySuitMat
  );
  idCardFace.position.set(0.36, 1.36, 0.51);
  upperBodyPivot.add(idCardFace);

  // Cleanroom HEPA micro-air pack neatly mounted on upper back
  const hepaPack = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(0.76, 1.08, 0.34)),
    pearlRobotMat
  );
  hepaPack.position.set(0, 1.12, -0.58);
  upperBodyPivot.add(hepaPack);

  // =========================================================================
  // 1B. EXPRESSIVE SCULPTED 3D HEAD & OPEN-FACE ANTI-FOG CLEANROOM HOOD VISOR
  //     CRITICAL: Hair & hood cap strictly tilted BACKWARD so front (+Z) face
  //     with 3D eyes/catchlights, arched brows, nose & smile is 100% OPEN!
  // =========================================================================
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 2.08, 0.02);
  upperBodyPivot.add(headPivot);

  // Neck
  const neck = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.22, 0.25, 0.38, 14)),
    skinMat
  );
  neck.position.set(0, 0.14, 0);
  headPivot.add(neck);

  // Warm sculpted oval head centered at y = 0.68
  const headMesh = new THREE.Mesh(
    reg.track(new THREE.SphereGeometry(0.60, 24, 20)),
    skinMat
  );
  headMesh.position.set(0, 0.68, 0);
  headMesh.scale.set(0.94, 1.07, 0.96);
  headMesh.castShadow = true;
  headPivot.add(headMesh);

  // Hair cap STRICTLY tilted backward (thetaLength = 0.44*PI, rotation.x = -0.62, z = -0.10)
  // NEVER touches forehead, eyebrows, eyes, or smile!
  const hairCap = new THREE.Mesh(
    reg.track(new THREE.SphereGeometry(0.62, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.44)),
    hairMat
  );
  hairCap.position.set(0, 0.78, -0.10);
  hairCap.rotation.x = -0.62;
  headPivot.add(hairCap);

  // Cleanroom ISO-1 Pearl-White Hood enveloping back/top/sides (100% open front face!)
  const hoodBackShell = new THREE.Mesh(
    reg.track(new THREE.SphereGeometry(0.69, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.56)),
    bunnySuitMat
  );
  hoodBackShell.position.set(0, 0.68, -0.12);
  hoodBackShell.rotation.x = -Math.PI * 0.54;
  hoodBackShell.castShadow = true;
  headPivot.add(hoodBackShell);

  // Tailored cobalt cleanroom face-seal gasket hugging cheeks/forehead cleanly
  const faceSealRing = new THREE.Mesh(
    reg.track(new THREE.TorusGeometry(0.55, 0.038, 10, 32)),
    cobaltTrimMat
  );
  faceSealRing.position.set(0, 0.67, 0.14);
  faceSealRing.scale.set(0.95, 1.09, 0.58);
  headPivot.add(faceSealRing);

  // Distinct 3D Sculpted Eyes (Sclera + Dark Iris + Pupil + Bright White Catchlight)
  const scleraGeo = reg.track(new THREE.SphereGeometry(0.098, 14, 12));
  const irisGeo = reg.track(new THREE.SphereGeometry(0.060, 12, 10));
  const pupilGeo = reg.track(new THREE.SphereGeometry(0.034, 10, 8));
  const catchGeo = reg.track(new THREE.SphereGeometry(0.022, 8, 8));
  const browGeo = reg.track(new THREE.TorusGeometry(0.104, 0.021, 8, 12, Math.PI * 0.62));
  const lashGeo = reg.track(new THREE.TorusGeometry(0.096, 0.014, 6, 12, Math.PI * 0.68));
  const blushGeo = reg.track(new THREE.CircleGeometry(0.092, 12));

  for (const side of [-1, 1]) {
    const ex = side * 0.20;
    const ey = 0.74;
    const ez = 0.522;

    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.position.set(ex, ey, ez);
    sclera.scale.set(1.06, 0.90, 0.76);
    headPivot.add(sclera);

    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(ex, ey, ez + 0.046);
    iris.scale.set(1.0, 1.0, 0.66);
    headPivot.add(iris);

    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(ex, ey, ez + 0.068);
    headPivot.add(pupil);

    const catchlight = new THREE.Mesh(catchGeo, catchlightMat);
    catchlight.position.set(ex + 0.024, ey + 0.026, ez + 0.084);
    headPivot.add(catchlight);

    // Subtle upper lash line framing each eye warmly
    const lash = new THREE.Mesh(lashGeo, hairMat);
    lash.position.set(ex, ey + 0.018, ez + 0.032);
    lash.rotation.z = Math.PI * 0.16;
    headPivot.add(lash);

    // Arched expressive eyebrow cleanly above eye
    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(ex, ey + 0.135, ez + 0.010);
    brow.rotation.z = Math.PI * 0.19 - side * 0.06;
    headPivot.add(brow);

    // Warm cheek blush
    const blush = new THREE.Mesh(blushGeo, blushMat);
    blush.position.set(side * 0.295, 0.57, 0.495);
    blush.rotation.y = side * 0.42;
    headPivot.add(blush);
  }

  // Refined sculpted nose
  const nose = new THREE.Mesh(
    reg.track(new THREE.SphereGeometry(0.056, 10, 8)),
    skinMat
  );
  nose.position.set(0, 0.62, 0.584);
  nose.scale.set(0.84, 1.22, 0.94);
  headPivot.add(nose);

  // Expressive warm smiling mouth (smooth upturned arc, zero blocky teeth bar!)
  const smileArc = new THREE.Mesh(
    reg.track(new THREE.TorusGeometry(0.125, 0.020, 8, 18, Math.PI * 0.66)),
    smileMat
  );
  smileArc.position.set(0, 0.535, 0.532);
  smileArc.rotation.z = Math.PI + Math.PI * 0.17;
  headPivot.add(smileArc);

  // Curved Translucent Anti-Fog Cleanroom Visor Shield + Slim Cobalt Brow Rim
  const visorShield = new THREE.Mesh(
    reg.track(
      new THREE.CylinderGeometry(0.66, 0.63, 0.90, 24, 1, true, -Math.PI * 0.34, Math.PI * 0.68)
    ),
    visorGlassMat
  );
  visorShield.position.set(0, 0.68, 0.06);
  headPivot.add(visorShield);

  const visorRimTop = new THREE.Mesh(
    reg.track(new THREE.TorusGeometry(0.65, 0.022, 8, 24, Math.PI * 0.68)),
    cobaltTrimMat
  );
  visorRimTop.position.set(0, 1.12, 0.06);
  visorRimTop.rotation.x = Math.PI * 0.5;
  visorRimTop.rotation.z = Math.PI * 0.16;
  headPivot.add(visorRimTop);

  // =========================================================================
  // 1C. ARTICULATED ARMS & ILLUMINATED INSPECTION TABLET
  // =========================================================================
  const upperArmGeo = reg.track(new THREE.CapsuleGeometry(0.19, 0.78, 6, 12));
  const forearmGeo = reg.track(new THREE.CapsuleGeometry(0.165, 0.74, 6, 12));
  const handGeo = reg.track(new THREE.SphereGeometry(0.16, 10, 10));

  // Left Arm (holds glowing Inspection Tablet cleanly in front of torso)
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.84, 1.66, 0.04);
  upperBodyPivot.add(leftArmPivot);

  const leftUpper = new THREE.Mesh(upperArmGeo, bunnySuitMat);
  leftUpper.position.set(-0.08, -0.44, 0.14);
  leftUpper.rotation.x = -0.34;
  leftUpper.rotation.z = -0.14;
  leftUpper.castShadow = true;
  leftArmPivot.add(leftUpper);

  const leftForearmPivot = new THREE.Group();
  leftForearmPivot.position.set(-0.14, -0.84, 0.34);
  leftArmPivot.add(leftForearmPivot);

  const leftForearm = new THREE.Mesh(forearmGeo, bunnySuitMat);
  leftForearm.position.set(0.24, 0.04, 0.42);
  leftForearm.rotation.x = Math.PI * 0.46;
  leftForearm.rotation.z = -0.48;
  leftForearmPivot.add(leftForearm);

  const leftHand = new THREE.Mesh(handGeo, gloveMat);
  leftHand.position.set(0.46, 0.08, 0.78);
  leftForearmPivot.add(leftHand);

  // Illuminated Inspection Tablet gripped by left hand
  const tabletPivot = new THREE.Group();
  tabletPivot.position.set(0.68, 0.18, 0.92);
  tabletPivot.rotation.set(-0.46, 0.24, -0.06);
  leftForearmPivot.add(tabletPivot);

  const tabletChassis = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(1.10, 0.78, 0.07)),
    darkChassisMat
  );
  tabletPivot.add(tabletChassis);

  const tabletTex = reg.track(createTabletScreenTexture());
  const tabletScreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: tabletTex,
      emissiveMap: tabletTex,
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 0.92,
      roughness: 0.16,
      metalness: 0.1,
    })
  );
  const tabletScreen = new THREE.Mesh(
    reg.track(new THREE.PlaneGeometry(1.00, 0.68)),
    tabletScreenMat
  );
  tabletScreen.position.z = 0.042;
  tabletPivot.add(tabletScreen);

  // Right Arm (operates console, gestures toward EUV beam & tape-out pass!)
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.84, 1.66, 0.04);
  upperBodyPivot.add(rightArmPivot);

  const rightUpper = new THREE.Mesh(upperArmGeo, bunnySuitMat);
  rightUpper.position.set(0.08, -0.44, 0.14);
  rightUpper.rotation.x = -0.36;
  rightUpper.rotation.z = 0.16;
  rightUpper.castShadow = true;
  rightArmPivot.add(rightUpper);

  const rightForearm = new THREE.Mesh(forearmGeo, bunnySuitMat);
  rightForearm.position.set(-0.14, -0.78, 0.68);
  rightForearm.rotation.x = Math.PI * 0.44;
  rightForearm.rotation.z = 0.36;
  rightArmPivot.add(rightForearm);

  const rightHand = new THREE.Mesh(handGeo, gloveMat);
  rightHand.position.set(-0.30, -0.70, 1.06);
  rightArmPivot.add(rightHand);

  // =========================================================================
  // 2. ILLUMINATED GLASS YIELD & EUV LITHO TELEMETRY CONSOLE
  //    Grounded flush beside Engineer at (+10.1, -1.66, +9.4) — zero overlap with booties!
  // =========================================================================
  const consoleGroup = new THREE.Group();
  consoleGroup.name = 'YieldEuvTelemetryConsole';
  consoleGroup.position.set(10.1, -1.66, 9.4);
  consoleGroup.rotation.y = -0.32; // Angled gracefully toward Engineer & Camera
  root.add(consoleGroup);

  const consoleBaseFlange = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(2.6, 0.24, 1.85)),
    brushedTiMat
  );
  consoleBaseFlange.position.y = 0.12;
  consoleBaseFlange.castShadow = true;
  consoleBaseFlange.receiveShadow = true;
  consoleGroup.add(consoleBaseFlange);

  const consolePedestal = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(1.55, 2.05, 1.10)),
    darkChassisMat
  );
  consolePedestal.position.y = 1.24;
  consolePedestal.castShadow = true;
  consoleGroup.add(consolePedestal);

  // Slanted ESD touch deck
  const touchDeck = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(2.55, 0.16, 1.32)),
    pearlRobotMat
  );
  touchDeck.position.set(0, 2.34, 0.16);
  touchDeck.rotation.x = 0.28;
  consoleGroup.add(touchDeck);

  const consoleTrimMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#f59e0b' })
  );
  const deckGlowStrip = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(2.38, 0.06, 0.10)),
    consoleTrimMat
  );
  deckGlowStrip.position.set(0, 2.26, 0.78);
  consoleGroup.add(deckGlowStrip);

  // Angled Illuminated Holographic Glass Telemetry Display (chest height, zero face occlusion)
  const consoleTex = reg.track(createTelemetryConsoleTexture());
  const consoleScreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: consoleTex,
      emissiveMap: consoleTex,
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 0.86,
      transparent: true,
      opacity: 0.94,
      roughness: 0.12,
      metalness: 0.18,
      side: THREE.DoubleSide,
    })
  );
  const screenPivot = new THREE.Group();
  screenPivot.position.set(0, 3.22, -0.26);
  screenPivot.rotation.x = -0.22;
  consoleGroup.add(screenPivot);

  const screenGlass = new THREE.Mesh(
    reg.track(new THREE.PlaneGeometry(3.05, 1.92)),
    consoleScreenMat
  );
  screenPivot.add(screenGlass);

  // Slim titanium + phase-reactive glowing bezel frame around glass display
  const bezelH = reg.track(new THREE.BoxGeometry(3.18, 0.08, 0.09));
  const bezelV = reg.track(new THREE.BoxGeometry(0.08, 1.96, 0.09));
  const topBezel = new THREE.Mesh(bezelH, consoleTrimMat);
  topBezel.position.y = 0.98;
  const botBezel = new THREE.Mesh(bezelH, brushedTiMat);
  botBezel.position.y = -0.98;
  const leftBezel = new THREE.Mesh(bezelV, brushedTiMat);
  leftBezel.position.x = -1.55;
  const rightBezel = new THREE.Mesh(bezelV, brushedTiMat);
  rightBezel.position.x = 1.55;
  screenPivot.add(topBezel, botBezel, leftBezel, rightBezel);

  // Console emerald confirmation floor ring (illuminates during Yield Bin phase!)
  const consoleHaloMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#34d399',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const consoleHaloRing = new THREE.Mesh(
    reg.track(new THREE.RingGeometry(1.75, 2.08, 40)),
    consoleHaloMat
  );
  consoleHaloRing.rotation.x = -Math.PI * 0.5;
  consoleHaloRing.position.y = 0.06;
  consoleGroup.add(consoleHaloRing);

  // =========================================================================
  // 3. 300MM FOUP WAFER CASSETTE LOAD-PORT
  //    Grounded flush at (-13.0, -1.66, -7.2) facing Wafer Robot & Camera
  // =========================================================================
  const foupGroup = new THREE.Group();
  foupGroup.name = 'Foup300mmLoadPort';
  foupGroup.position.set(-13.0, -1.66, -7.2);
  foupGroup.rotation.y = 0.44;
  root.add(foupGroup);

  const loadPortBase = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(4.2, 2.15, 3.6)),
    pearlRobotMat
  );
  loadPortBase.position.y = 1.075;
  loadPortBase.castShadow = true;
  loadPortBase.receiveShadow = true;
  foupGroup.add(loadPortBase);

  const loadPortTrim = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(4.35, 0.22, 3.75)),
    brushedTiMat
  );
  loadPortTrim.position.y = 2.18;
  foupGroup.add(loadPortTrim);

  // FOUP Pod Housing (left, right, back, top walls leaving front +Z open for wafer extraction!)
  const foupWallGeo = reg.track(new THREE.BoxGeometry(0.24, 2.75, 3.1));
  const foupLeft = new THREE.Mesh(foupWallGeo, darkChassisMat);
  foupLeft.position.set(-1.72, 3.62, -0.08);
  const foupRight = new THREE.Mesh(foupWallGeo, darkChassisMat);
  foupRight.position.set(1.72, 3.62, -0.08);
  const foupBack = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(3.68, 2.75, 0.26)),
    pearlRobotMat
  );
  foupBack.position.set(0, 3.62, -1.52);
  const foupRoof = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(3.72, 0.28, 3.24)),
    pearlRobotMat
  );
  foupRoof.position.set(0, 5.06, -0.08);
  // Top OHT robotic hoist mushroom flange
  const ohtFlange = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(1.45, 0.26, 1.45)),
    brushedTiMat
  );
  ohtFlange.position.set(0, 5.33, -0.08);
  foupGroup.add(foupLeft, foupRight, foupBack, foupRoof, ohtFlange);

  // FOUP top glowing status lightbar
  const foupBeaconMat = trackMat(new THREE.MeshBasicMaterial({ color: '#f59e0b' }));
  const foupBeacon = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(3.2, 0.14, 0.16)),
    foupBeaconMat
  );
  foupBeacon.position.set(0, 5.08, 1.54);
  foupGroup.add(foupBeacon);

  // Shimmering 300mm Wafer Material shared by FOUP rack wafers & robot transferred wafer
  const waferTexSize = options.isSwiftShader ? 256 : 512;
  const transferWaferTex = reg.track(createTransferWaferTexture(waferTexSize));
  const iridescentWaferMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: transferWaferTex,
      emissiveMap: transferWaferTex,
      emissive: new THREE.Color('#c7d2fe'),
      emissiveIntensity: 0.44,
      roughness: 0.14,
      metalness: 0.88,
    })
  );

  // 6 Racked 300mm Wafers visibly seated inside FOUP quartz slots
  const rackWaferGeo = reg.track(new THREE.CylinderGeometry(1.46, 1.46, 0.055, 36));
  for (let i = 0; i < 6; i++) {
    const rw = new THREE.Mesh(rackWaferGeo, iridescentWaferMat);
    rw.position.set(0, 2.66 + i * 0.36, -0.08);
    foupGroup.add(rw);
  }

  // Animated Translucent FOUP Front Door (slides cleanly down when opening)
  const foupDoorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#93c5fd',
      transparent: true,
      opacity: 0.28,
      roughness: 0.12,
      metalness: 0.25,
      depthWrite: false,
    })
  );
  const foupDoorMesh = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(3.26, 2.48, 0.08)),
    foupDoorMat
  );
  foupDoorMesh.position.set(0, 3.62, 1.46);
  foupGroup.add(foupDoorMesh);

  // =========================================================================
  // 4. ARTICULATED 300MM FOUP WAFER-HANDLING ROBOT ARM
  //    Grounded flush on optical bench at (-14.0, -1.66, -1.4)
  // =========================================================================
  const robotGroup = new THREE.Group();
  robotGroup.name = 'FoupWaferHandlingRobot';
  robotGroup.position.set(-14.0, -1.66, -1.4);
  root.add(robotGroup);

  const robotFlange = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(1.48, 1.66, 0.34, 28)),
    brushedTiMat
  );
  robotFlange.position.y = 0.17;
  robotFlange.castShadow = true;
  robotFlange.receiveShadow = true;
  robotGroup.add(robotFlange);

  const robotColumn = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.92, 1.06, 2.75, 24)),
    pearlRobotMat
  );
  robotColumn.position.y = 1.68;
  robotColumn.castShadow = true;
  robotGroup.add(robotColumn);

  const robotStatusRingMat = trackMat(new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
  const robotStatusRing = new THREE.Mesh(
    reg.track(new THREE.TorusGeometry(0.99, 0.075, 10, 32)),
    robotStatusRingMat
  );
  robotStatusRing.rotation.x = Math.PI * 0.5;
  robotStatusRing.position.y = 2.74;
  robotGroup.add(robotStatusRing);

  // Rotary Z-Lift Turret & Articulated Dual-Link Arm (local +X extends along arm!)
  const robotTurretPivot = new THREE.Group();
  robotTurretPivot.position.set(0, 3.16, 0);
  robotGroup.add(robotTurretPivot);

  const turretHousing = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.84, 0.88, 0.72, 24)),
    brushedTiMat
  );
  turretHousing.castShadow = true;
  robotTurretPivot.add(turretHousing);

  // Upper Arm Link (length 3.4 along local +X)
  const shoulderPivot = new THREE.Group();
  shoulderPivot.position.set(0, 0.28, 0);
  robotTurretPivot.add(shoulderPivot);

  const upperBoom = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(3.5, 0.44, 0.76)),
    pearlRobotMat
  );
  upperBoom.position.set(1.70, 0, 0);
  upperBoom.castShadow = true;
  shoulderPivot.add(upperBoom);

  const upperTrim = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(3.0, 0.12, 0.82)),
    copperAccentMat
  );
  upperTrim.position.set(1.70, 0.18, 0);
  shoulderPivot.add(upperTrim);

  const elbowKnuckle = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.46, 0.46, 0.68, 20)),
    brushedTiMat
  );
  elbowKnuckle.position.set(3.4, 0.06, 0);
  shoulderPivot.add(elbowKnuckle);

  // Forearm Link (length 3.1 along local +X)
  const elbowPivot = new THREE.Group();
  elbowPivot.position.set(3.4, 0.34, 0);
  shoulderPivot.add(elbowPivot);

  const foreBoom = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(3.2, 0.34, 0.60)),
    pearlRobotMat
  );
  foreBoom.position.set(1.55, 0, 0);
  foreBoom.castShadow = true;
  elbowPivot.add(foreBoom);

  const wristCap = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.38, 0.40, 0.44, 18)),
    brushedTiMat
  );
  wristCap.position.set(3.1, 0.04, 0);
  elbowPivot.add(wristCap);

  // Glowing Cyan Vacuum End-Effector Fork + Held Shimmering 300mm Silicon Wafer
  const wristPivot = new THREE.Group();
  wristPivot.position.set(3.1, 0.22, 0);
  elbowPivot.add(wristPivot);

  const forkStem = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(1.05, 0.12, 0.92)),
    brushedTiMat
  );
  forkStem.position.set(0.50, 0, 0);
  wristPivot.add(forkStem);

  const endEffectorGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.96,
    })
  );
  const prongGeo = reg.track(new THREE.BoxGeometry(2.35, 0.10, 0.22));
  const leftProng = new THREE.Mesh(prongGeo, endEffectorGlowMat);
  leftProng.position.set(2.05, 0, -0.58);
  const rightProng = new THREE.Mesh(prongGeo, endEffectorGlowMat);
  rightProng.position.set(2.05, 0, 0.58);
  wristPivot.add(leftProng, rightProng);

  // Shimmering Rainbow-Iridescent 300mm Silicon Wafer carried smoothly on end-effector!
  const carriedWaferGroup = new THREE.Group();
  carriedWaferGroup.position.set(2.45, 0.16, 0);
  wristPivot.add(carriedWaferGroup);

  const carriedWaferDisk = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(2.65, 2.65, 0.11, 48)),
    iridescentWaferMat
  );
  carriedWaferDisk.castShadow = true;
  carriedWaferGroup.add(carriedWaferDisk);

  const carriedWaferGlowRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const carriedWaferHalo = new THREE.Mesh(
    reg.track(new THREE.RingGeometry(2.68, 2.94, 48)),
    carriedWaferGlowRingMat
  );
  carriedWaferHalo.rotation.x = -Math.PI * 0.5;
  carriedWaferHalo.position.y = 0.05;
  carriedWaferGroup.add(carriedWaferHalo);

  // =========================================================================
  // 5. 13.5NM EUV EXPOSURE BEAM, METROLOGY QC LASER GRID & EMERALD YIELD HALO
  //    Centered cleanly over the 2.5D CoWoS-L Silicon Package & 300mm Wafer
  // =========================================================================
  const fxGroup = new THREE.Group();
  fxGroup.name = 'CleanroomLithoMetrologyFx';
  root.add(fxGroup);

  // 5A. 13.5nm EUV Lithography Violet-Cyan-Gold Exposure Beam Assembly
  const euvFxGroup = new THREE.Group();
  euvFxGroup.visible = false;
  fxGroup.add(euvFxGroup);

  const euvOuterConeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#8b5cf6',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const euvOuterCone = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(1.42, 4.95, 4.95, 40, 1, true)),
    euvOuterConeMat
  );
  euvOuterCone.position.set(0, 3.12, 0);
  euvFxGroup.add(euvOuterCone);

  const euvCoreShaftMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const euvCoreShaft = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.46, 1.72, 4.95, 32, 1, true)),
    euvCoreShaftMat
  );
  euvCoreShaft.position.set(0, 3.12, 0);
  euvFxGroup.add(euvCoreShaft);

  const euvLensRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#fde68a',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const euvLensRing = new THREE.Mesh(
    reg.track(new THREE.RingGeometry(1.22, 1.72, 40)),
    euvLensRingMat
  );
  euvLensRing.rotation.x = -Math.PI * 0.5;
  euvLensRing.position.set(0, 5.52, 0);
  euvFxGroup.add(euvLensRing);

  // Precision EUV Reticle Exposure Footprint & Sweeping Slit Sheet
  const euvReticlePivot = new THREE.Group();
  euvReticlePivot.position.set(0, 0.84, 0);
  euvFxGroup.add(euvReticlePivot);

  const euvSlitMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#e9d5ff',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const euvSlitFootprint = new THREE.Mesh(
    reg.track(new THREE.PlaneGeometry(3.4, 1.35)),
    euvSlitMat
  );
  euvSlitFootprint.rotation.x = -Math.PI * 0.5;
  euvReticlePivot.add(euvSlitFootprint);

  const euvSlitBlade = new THREE.Mesh(
    reg.track(new THREE.PlaneGeometry(3.4, 4.7)),
    euvCoreShaftMat
  );
  euvSlitBlade.position.y = 2.35;
  euvReticlePivot.add(euvSlitBlade);

  const euvGoldRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const euvDieHalo = new THREE.Mesh(
    reg.track(new THREE.RingGeometry(4.65, 5.15, 64)),
    euvGoldRingMat
  );
  euvDieHalo.rotation.x = -Math.PI * 0.5;
  euvDieHalo.position.set(0, 0.82, 0);
  euvFxGroup.add(euvDieHalo);

  // 5B. Metrology QC Cyan Defect-Inspection Laser Grid
  const metrologyGroup = new THREE.Group();
  metrologyGroup.visible = false;
  fxGroup.add(metrologyGroup);

  const metroLaserMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const metroScanSheet = new THREE.Mesh(
    reg.track(new THREE.PlaneGeometry(0.18, 10.6)),
    metroLaserMat
  );
  metroScanSheet.rotation.x = -Math.PI * 0.5;
  metroScanSheet.position.set(0, 0.90, 0);
  metrologyGroup.add(metroScanSheet);

  const metroVerticalCurtainMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const metroVerticalCurtain = new THREE.Mesh(
    reg.track(new THREE.PlaneGeometry(10.6, 3.8)),
    metroVerticalCurtainMat
  );
  metroVerticalCurtain.rotation.y = Math.PI * 0.5;
  metroVerticalCurtain.position.set(0, 2.75, 0);
  metrologyGroup.add(metroVerticalCurtain);

  // Die-column cyan grid lines over compute floorplan
  const metroGridLineGeo = reg.track(new THREE.BoxGeometry(10.2, 0.04, 0.07));
  const metroGridBarGeo = reg.track(new THREE.BoxGeometry(0.07, 0.04, 10.2));
  for (let idx = -2; idx <= 2; idx++) {
    const hLine = new THREE.Mesh(metroGridLineGeo, metroLaserMat);
    hLine.position.set(0, 0.84, idx * 2.4);
    metrologyGroup.add(hLine);
    const vLine = new THREE.Mesh(metroGridBarGeo, metroLaserMat);
    vLine.position.set(idx * 2.4, 0.84, 0);
    metrologyGroup.add(vLine);
  }

  // 5C. Emerald High-Yield Confirmation Halo & Concentric Die-Yield Pass Rings
  const yieldHaloGroup = new THREE.Group();
  yieldHaloGroup.visible = false;
  fxGroup.add(yieldHaloGroup);

  const yieldRingMats: THREE.MeshBasicMaterial[] = [];
  const yieldRings: THREE.Mesh[] = [];
  const ringRadii: Array<[number, number]> = [
    [5.8, 6.22],
    [8.6, 9.05],
    [11.8, 12.35],
  ];
  for (const [rIn, rOut] of ringRadii) {
    const rMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#34d399',
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const rMesh = new THREE.Mesh(reg.track(new THREE.RingGeometry(rIn, rOut, 64)), rMat);
    rMesh.rotation.x = -Math.PI * 0.5;
    rMesh.position.y = 0.85;
    yieldHaloGroup.add(rMesh);
    yieldRingMats.push(rMat);
    yieldRings.push(rMesh);
  }

  // Smoothly damped state scalars (ZERO allocations per frame!)
  let curTurretYaw = -0.22;
  let curElbowYaw = -0.24;
  let curTurretLift = 0.28;
  let curFoupDoor = 0.9;
  let curEuv = 0.0;
  let curMetro = 0.0;
  let curYield = 0.0;
  let curHeadYaw = -0.15;
  let curHeadPitch = 0.02;
  let curLeftArm = 0.48;
  let curRightArm = 0.44;
  let curTabletTilt = 0.14;

  return {
    root,
    update(
      pose: CleanroomChoreographyPose,
      dt: number,
      elapsedSec: number,
      euvModeOverride: boolean
    ): void {
      const k = 12.5;

      // 1. FOUP Wafer-Handling Robot smooth articulated kinematics
      //    Phase 1 glides the shimmering 300mm wafer into clear mid-left foreground (-0.42 rad)
      //    Phases 2/3 fold & park cleanly toward the FOUP (+1.32 rad) well clear of the EUV beam!
      const targetTurretYaw =
        pose.waferTransferAlpha > 0.16
          ? 0.65 - pose.waferTransferAlpha * 1.08
          : 1.32;
      const targetElbowYaw =
        pose.waferTransferAlpha > 0.16
          ? -0.14 - (1.0 - pose.waferTransferAlpha) * 0.32
          : -1.48;
      const targetLift = pose.robotWristLiftY;

      curTurretYaw = dampValue(curTurretYaw, targetTurretYaw, k, dt);
      curElbowYaw = dampValue(curElbowYaw, targetElbowYaw, k, dt);
      curTurretLift = dampValue(curTurretLift, targetLift, k, dt);
      curFoupDoor = dampValue(curFoupDoor, pose.foupDoorOpenAlpha, 8.5, dt);

      robotTurretPivot.rotation.y = curTurretYaw;
      robotTurretPivot.position.y = 3.16 + curTurretLift;
      shoulderPivot.rotation.z = pose.robotShoulderPitchRad * 0.22;
      elbowPivot.rotation.y = curElbowYaw;
      wristPivot.rotation.y = -curElbowYaw * 0.65;

      // Show carried rainbow 300mm wafer cleanly during FOUP Load & Yield Unload Ready
      const waferVisible = pose.waferTransferAlpha > 0.16;
      carriedWaferGroup.visible = waferVisible;
      if (waferVisible) {
        carriedWaferDisk.rotation.y = elapsedSec * 0.48;
        carriedWaferGlowRingMat.opacity = 0.56 + 0.38 * pose.robotEndEffectorGlow;
      }
      endEffectorGlowMat.opacity = 0.35 + 0.65 * pose.robotEndEffectorGlow;

      // FOUP front translucent load door slides cleanly downward when open
      foupDoorMesh.position.y = 3.62 - curFoupDoor * 1.45;
      foupDoorMat.opacity = 0.34 * (1.0 - curFoupDoor * 0.62);

      // 2. Cleanroom Process Engineer natural expressive animation
      curHeadYaw = dampValue(curHeadYaw, pose.engineerHeadYawRad, 7.5, dt);
      curHeadPitch = dampValue(curHeadPitch, pose.engineerHeadPitchRad, 7.5, dt);
      curLeftArm = dampValue(curLeftArm, pose.engineerLeftArmRaiseRad, 7.5, dt);
      curRightArm = dampValue(curRightArm, pose.engineerRightArmRaiseRad, 7.5, dt);
      curTabletTilt = dampValue(curTabletTilt, pose.engineerTabletTiltRad, 7.5, dt);

      upperBodyPivot.rotation.z = pose.engineerBodySwayRad;
      upperBodyPivot.scale.set(1.0, pose.engineerBreathScale, 1.0);
      headPivot.rotation.y = curHeadYaw;
      headPivot.rotation.x = curHeadPitch;

      leftArmPivot.rotation.x = -0.18 - curLeftArm * 0.32;
      tabletPivot.rotation.x = -0.46 + curTabletTilt * 0.55;

      // Right arm angles warmly inward toward tablet/console in phases 1-3 and lifts for Yield sign-off!
      rightArmPivot.rotation.x = -0.16 - curRightArm * 0.56;
      rightArmPivot.rotation.z = pose.phaseId === 'yield_bin' ? 0.28 : -0.16;

      // 3. Console & FOUP phase-reactive color telemetry (zero allocations!)
      const accentColor = ACCENT_COLORS[pose.consoleAccentMode];
      const emissiveColor = CONSOLE_EMISSIVE_COLORS[pose.consoleAccentMode];
      consoleTrimMat.color.copy(accentColor);
      foupBeaconMat.color.copy(accentColor);
      robotStatusRingMat.color.copy(accentColor);
      consoleScreenMat.emissive.copy(emissiveColor);
      consoleScreenMat.emissiveIntensity = 0.72 + 0.42 * pose.consolePulseIntensity;
      tabletScreenMat.emissive.copy(emissiveColor);
      tabletScreenMat.emissiveIntensity = 0.76 + 0.36 * pose.consolePulseIntensity;

      // 4. 13.5nm EUV Lithography Violet-Cyan-Gold Exposure Beam & Reticle Slit
      const targetEuv = euvModeOverride ? Math.max(pose.euvBeamIntensity, 0.92) : pose.euvBeamIntensity;
      curEuv = dampValue(curEuv, targetEuv, 14.0, dt);
      euvFxGroup.visible = curEuv > 0.02;
      if (euvFxGroup.visible) {
        euvOuterConeMat.opacity = 0.44 * curEuv;
        euvCoreShaftMat.opacity = 0.56 * curEuv;
        euvLensRingMat.opacity = 0.95 * curEuv;
        euvSlitMat.opacity = 0.78 * curEuv;
        euvGoldRingMat.opacity = 0.84 * curEuv;
        euvReticlePivot.position.set(pose.euvReticleScanX, 0.84, pose.euvReticleScanZ);
        euvOuterCone.rotation.y = elapsedSec * 0.85;
        euvDieHalo.rotation.z = -elapsedSec * 0.65;
      }

      // 5. Metrology QC Cyan Defect-Inspection Laser Grid
      curMetro = dampValue(curMetro, pose.metrologyGridIntensity, 14.0, dt);
      metrologyGroup.visible = curMetro > 0.02;
      if (metrologyGroup.visible) {
        metroLaserMat.opacity = 0.76 * curMetro;
        metroVerticalCurtainMat.opacity = 0.28 * curMetro;
        metroScanSheet.position.x = pose.metrologyScanOffset;
        metroVerticalCurtain.position.x = pose.metrologyScanOffset;
      }

      // 6. Emerald High-Yield Confirmation Halo & Concentric Pass Rings
      curYield = dampValue(curYield, pose.yieldHaloIntensity, 12.0, dt);
      yieldHaloGroup.visible = curYield > 0.02;
      consoleHaloMat.opacity = 0.76 * curYield;
      if (yieldHaloGroup.visible) {
        for (let i = 0; i < yieldRings.length; i++) {
          const staggered = (pose.yieldHaloLift + i * 0.33) % 1.0;
          const fade = Math.sin(staggered * Math.PI);
          yieldRings[i].position.y = 0.82 + staggered * 3.85;
          const pulseScale = 0.96 + 0.07 * staggered;
          yieldRings[i].scale.set(pulseScale, pulseScale, 1.0);
          yieldRingMats[i].opacity = 0.82 * curYield * fade;
        }
      }
    },
  };
}
