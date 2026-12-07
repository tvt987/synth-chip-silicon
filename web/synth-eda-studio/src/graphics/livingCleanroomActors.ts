import * as THREE from 'three';
import {
  CHIPLET_METROLOGY_TARGETS,
  type CleanroomChoreographyPose,
} from '../engines/cleanroomActivityDirector';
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

const LASER_CYAN = new THREE.Color('#22d3ee');
const LASER_EMERALD = new THREE.Color('#34d399');
const LASER_AMBER = new THREE.Color('#f59e0b');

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
    sheen.addColorStop(0.0, 'rgba(255, 255, 255, 0.74)');
    sheen.addColorStop(0.28, 'rgba(186, 230, 253, 0.25)');
    sheen.addColorStop(0.68, 'rgba(15, 23, 42, 0.32)');
    sheen.addColorStop(1.0, 'rgba(248, 250, 252, 0.46)');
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

    // Polished 3mm silicon bevel perimeter + alignment notch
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
    ctx.fillStyle = '#07101f';
    ctx.fillRect(0, 0, w, h);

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
    ctx.font = 'bold 14px Consolas, monospace';
    ctx.fillText('SYNTH-FAB // 0.55NA METROLOGY KIOSK', 22, 32);

    ctx.fillStyle = '#34d399';
    ctx.fillText('ISO-1 AUTO', w - 114, 32);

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

    // Bottom metrology laser waveform panel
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
    ctx.fillText('BIN-1 / BIN-2 KGD // AUTO FAB', 268, 254);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds and mounts all Wave 21A Context-Authentic Non-Human ISO-1 Semiconductor Fab Robotics:
 *  1. Primary Non-Human Actor: Articulated 6-DOF Ceramic-White & Anodized-Gold EFEM Wafer-Handling Robot
 *  2. Secondary Non-Human Actor: Motorized Dual-Axis Micro-Probe Metrology Gantry & Sapphire Laser Thermal-IR Scanner
 *  3. 300mm FOUP Wafer Cassette Load-Port (6 racked wafers + animated door + phase beacon)
 *  4. Autonomous Glass Yield & EUV Metrology Telemetry Kiosk
 *  5. 13.5nm EUV Exposure Beam, Metrology QC Laser Grid & Per-Chiplet Green/Amber KGD Laser Yield-Bin Markers
 *
 * ZERO cartoon human figures, ZERO PointLights, ZERO rAF allocations, 100% DisposableRegistry tracked!
 */
export function createLivingCleanroomActors(
  scene: THREE.Scene,
  reg: DisposableRegistry,
  options: LivingCleanroomActorsOptions
): LivingCleanroomActorsHandle {
  const root = new THREE.Group();
  root.name = 'LivingCleanroomRoboticsRoot';
  scene.add(root);

  const trackMat = <T extends THREE.Material>(m: T): T => {
    m.userData.sharedManaged = true;
    return reg.track(m);
  };

  // Shared high-craft ISO-1 semiconductor robotics materials (ZERO PointLights)
  const ceramicWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f3f6fb',
      emissive: new THREE.Color('#1e293b'),
      emissiveIntensity: 0.14,
      roughness: 0.24,
      metalness: 0.18,
    })
  );
  const anodizedGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f0b93b',
      emissive: new THREE.Color('#854d0e'),
      emissiveIntensity: 0.16,
      roughness: 0.22,
      metalness: 0.92,
    })
  );
  const brushedTiMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#9fb0c6',
      roughness: 0.26,
      metalness: 0.88,
    })
  );
  const chromeRodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#dce6f2',
      roughness: 0.14,
      metalness: 0.95,
    })
  );
  const darkChassisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1b2434',
      roughness: 0.36,
      metalness: 0.76,
    })
  );
  const copperFerruleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d97706',
      roughness: 0.24,
      metalness: 0.90,
    })
  );
  const sapphireLensMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#0284c7',
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 0.95,
      roughness: 0.08,
      metalness: 0.25,
    })
  );
  const thermalIrOpticMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ea580c',
      emissive: new THREE.Color('#f59e0b'),
      emissiveIntensity: 0.78,
      roughness: 0.14,
      metalness: 0.42,
    })
  );

  // =========================================================================
  // 1. 300MM FOUP WAFER CASSETTE LOAD-PORT
  //    Grounded flush on optical bench at (-13.0, -1.66, -7.2)
  // =========================================================================
  const foupGroup = new THREE.Group();
  foupGroup.name = 'Foup300mmLoadPort';
  foupGroup.position.set(-13.0, -1.66, -7.2);
  foupGroup.rotation.y = 0.44;
  root.add(foupGroup);

  const loadPortBase = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(4.2, 2.15, 3.6)),
    ceramicWhiteMat
  );
  loadPortBase.position.y = 1.075;
  loadPortBase.castShadow = true;
  loadPortBase.receiveShadow = true;
  foupGroup.add(loadPortBase);

  const loadPortTrim = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(4.36, 0.22, 3.76)),
    anodizedGoldMat
  );
  loadPortTrim.position.y = 2.18;
  foupGroup.add(loadPortTrim);

  // FOUP Pod Housing (left, right, back, roof leaving front +Z open for wafer extraction)
  const foupWallGeo = reg.track(new THREE.BoxGeometry(0.24, 2.75, 3.1));
  const foupLeft = new THREE.Mesh(foupWallGeo, darkChassisMat);
  foupLeft.position.set(-1.72, 3.62, -0.08);
  const foupRight = new THREE.Mesh(foupWallGeo, darkChassisMat);
  foupRight.position.set(1.72, 3.62, -0.08);
  const foupBack = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(3.68, 2.75, 0.26)),
    ceramicWhiteMat
  );
  foupBack.position.set(0, 3.62, -1.52);
  const foupRoof = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(3.74, 0.28, 3.24)),
    ceramicWhiteMat
  );
  foupRoof.position.set(0, 5.06, -0.08);
  const ohtFlange = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(1.48, 0.26, 1.48)),
    anodizedGoldMat
  );
  ohtFlange.position.set(0, 5.33, -0.08);
  foupGroup.add(foupLeft, foupRight, foupBack, foupRoof, ohtFlange);

  const foupBeaconMat = trackMat(new THREE.MeshBasicMaterial({ color: '#f59e0b' }));
  const foupBeacon = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(3.22, 0.14, 0.16)),
    foupBeaconMat
  );
  foupBeacon.position.set(0, 5.08, 1.54);
  foupGroup.add(foupBeacon);

  // Shimmering 300mm Wafer Material shared by FOUP rack wafers & EFEM robot carried wafer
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

  // 6 Racked 300mm Wafers seated inside FOUP quartz slots
  const rackWaferGeo = reg.track(new THREE.CylinderGeometry(1.46, 1.46, 0.055, 36));
  for (let i = 0; i < 6; i++) {
    const rw = new THREE.Mesh(rackWaferGeo, iridescentWaferMat);
    rw.position.set(0, 2.66 + i * 0.36, -0.08);
    foupGroup.add(rw);
  }

  // Animated Translucent FOUP Front Load Door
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
  // 2. PRIMARY NON-HUMAN ACTOR: ARTICULATED 6-DOF EFEM WAFER-HANDLING ROBOT
  //    Ceramic-white & anodized-gold vacuum end-effector robot
  //    Grounded flush on optical bench at (-14.0, -1.66, -0.8)
  // =========================================================================
  const efemRobotGroup = new THREE.Group();
  efemRobotGroup.name = 'EfemWaferHandlingRobot6DOF';
  efemRobotGroup.position.set(-14.0, -1.66, -0.8);
  root.add(efemRobotGroup);

  // Bolted Titanium Base Flange + 6 Anodized-Gold Anchor Bolts
  const robotFlange = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(1.52, 1.70, 0.34, 28)),
    brushedTiMat
  );
  robotFlange.position.y = 0.17;
  robotFlange.castShadow = true;
  robotFlange.receiveShadow = true;
  efemRobotGroup.add(robotFlange);

  const boltGeo = reg.track(new THREE.CylinderGeometry(0.08, 0.08, 0.16, 10));
  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI * 2) / 6;
    const bolt = new THREE.Mesh(boltGeo, anodizedGoldMat);
    bolt.position.set(Math.cos(ang) * 1.44, 0.36, Math.sin(ang) * 1.44);
    efemRobotGroup.add(bolt);
  }

  // Ceramic-White Pedestal Column + Twin Chrome Linear Z-Guide Rods
  const robotColumn = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.92, 1.04, 2.74, 24)),
    ceramicWhiteMat
  );
  robotColumn.position.y = 1.70;
  robotColumn.castShadow = true;
  efemRobotGroup.add(robotColumn);

  const zGuideGeo = reg.track(new THREE.CylinderGeometry(0.08, 0.08, 2.55, 12));
  for (const side of [-1, 1]) {
    const rod = new THREE.Mesh(zGuideGeo, chromeRodMat);
    rod.position.set(0, 1.72, side * 0.98);
    efemRobotGroup.add(rod);
  }

  const goldBaseCollar = new THREE.Mesh(
    reg.track(new THREE.TorusGeometry(1.01, 0.075, 10, 32)),
    anodizedGoldMat
  );
  goldBaseCollar.rotation.x = Math.PI * 0.5;
  goldBaseCollar.position.y = 1.05;
  efemRobotGroup.add(goldBaseCollar);

  const robotStatusRingMat = trackMat(new THREE.MeshBasicMaterial({ color: '#f59e0b' }));
  const robotStatusRing = new THREE.Mesh(
    reg.track(new THREE.TorusGeometry(0.98, 0.072, 10, 32)),
    robotStatusRingMat
  );
  robotStatusRing.rotation.x = Math.PI * 0.5;
  robotStatusRing.position.y = 2.78;
  efemRobotGroup.add(robotStatusRing);

  // DOF 1 (Base Yaw) & DOF 2 (Z-Lift Carriage): Rotary Harmonic Turret
  const robotTurretPivot = new THREE.Group();
  robotTurretPivot.position.set(0, 3.16, 0);
  efemRobotGroup.add(robotTurretPivot);

  const turretHousing = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.86, 0.90, 0.72, 24)),
    ceramicWhiteMat
  );
  turretHousing.castShadow = true;
  robotTurretPivot.add(turretHousing);

  const turretGoldRing = new THREE.Mesh(
    reg.track(new THREE.TorusGeometry(0.88, 0.075, 10, 28)),
    anodizedGoldMat
  );
  turretGoldRing.rotation.x = Math.PI * 0.5;
  turretGoldRing.position.y = 0.22;
  robotTurretPivot.add(turretGoldRing);

  const turretCap = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.58, 0.68, 0.18, 20)),
    darkChassisMat
  );
  turretCap.position.y = 0.42;
  robotTurretPivot.add(turretCap);

  // DOF 3 (Shoulder Pitch): Ceramic-White & Anodized-Gold Upper Link (length 3.45 along +X)
  const shoulderPivot = new THREE.Group();
  shoulderPivot.position.set(0, 0.28, 0);
  robotTurretPivot.add(shoulderPivot);

  const upperBoom = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(3.52, 0.44, 0.78)),
    ceramicWhiteMat
  );
  upperBoom.position.set(1.72, 0, 0);
  upperBoom.castShadow = true;
  shoulderPivot.add(upperBoom);

  const upperGoldRailTop = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(3.08, 0.11, 0.84)),
    anodizedGoldMat
  );
  upperGoldRailTop.position.set(1.72, 0.19, 0);
  shoulderPivot.add(upperGoldRailTop);

  const upperRecess = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(2.65, 0.14, 0.82)),
    darkChassisMat
  );
  upperRecess.position.set(1.72, -0.05, 0);
  shoulderPivot.add(upperRecess);

  const elbowKnuckle = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.48, 0.48, 0.72, 20)),
    anodizedGoldMat
  );
  elbowKnuckle.position.set(3.44, 0.08, 0);
  shoulderPivot.add(elbowKnuckle);

  const elbowCoreCap = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.32, 0.32, 0.78, 16)),
    darkChassisMat
  );
  elbowCoreCap.position.set(3.44, 0.08, 0);
  shoulderPivot.add(elbowCoreCap);

  // DOF 4 (Elbow Yaw): Tapered Ceramic-White & Gold Forearm Link (length 3.15 along +X)
  const elbowPivot = new THREE.Group();
  elbowPivot.position.set(3.44, 0.36, 0);
  shoulderPivot.add(elbowPivot);

  const foreBoom = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(3.22, 0.34, 0.60)),
    ceramicWhiteMat
  );
  foreBoom.position.set(1.56, 0, 0);
  foreBoom.castShadow = true;
  elbowPivot.add(foreBoom);

  const foreGoldStrip = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(2.74, 0.09, 0.65)),
    anodizedGoldMat
  );
  foreGoldStrip.position.set(1.56, 0.15, 0);
  elbowPivot.add(foreGoldStrip);

  const wristCap = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.40, 0.42, 0.48, 18)),
    anodizedGoldMat
  );
  wristCap.position.set(3.12, 0.05, 0);
  elbowPivot.add(wristCap);

  // DOF 5 (Wrist Pitch) & DOF 6 (Wrist Yaw): Ceramic-White & Gold Bernoulli Vacuum End-Effector
  const wristPitchPivot = new THREE.Group();
  wristPitchPivot.position.set(3.12, 0.24, 0);
  elbowPivot.add(wristPitchPivot);

  const wristYawPivot = new THREE.Group();
  wristPitchPivot.add(wristYawPivot);

  const forkYoke = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(1.06, 0.14, 1.18)),
    ceramicWhiteMat
  );
  forkYoke.position.set(0.50, 0, 0);
  wristYawPivot.add(forkYoke);

  const forkYokeGold = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(0.92, 0.08, 1.24)),
    anodizedGoldMat
  );
  forkYokeGold.position.set(0.50, 0.06, 0);
  wristYawPivot.add(forkYokeGold);

  const prongCeramicGeo = reg.track(new THREE.BoxGeometry(2.42, 0.10, 0.22));
  const prongGoldGeo = reg.track(new THREE.BoxGeometry(2.26, 0.06, 0.10));
  const endEffectorGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.96,
    })
  );
  const vacPadGeo = reg.track(new THREE.CylinderGeometry(0.16, 0.18, 0.07, 14));

  for (const side of [-1, 1]) {
    const prong = new THREE.Mesh(prongCeramicGeo, ceramicWhiteMat);
    prong.position.set(2.06, 0, side * 0.56);
    wristYawPivot.add(prong);

    const goldLine = new THREE.Mesh(prongGoldGeo, anodizedGoldMat);
    goldLine.position.set(2.06, 0.06, side * 0.56);
    wristYawPivot.add(goldLine);

    // Front glowing Bernoulli vacuum pad at prong tip
    const tipPad = new THREE.Mesh(vacPadGeo, endEffectorGlowMat);
    tipPad.position.set(3.04, 0.07, side * 0.56);
    wristYawPivot.add(tipPad);
  }
  // Rear center vacuum pad on yoke
  const rearPad = new THREE.Mesh(vacPadGeo, endEffectorGlowMat);
  rearPad.position.set(0.88, 0.09, 0);
  wristYawPivot.add(rearPad);

  // Shimmering Rainbow-Iridescent 300mm Silicon Wafer held cleanly on EFEM end-effector
  const carriedWaferGroup = new THREE.Group();
  carriedWaferGroup.position.set(2.46, 0.17, 0);
  wristYawPivot.add(carriedWaferGroup);

  const carriedWaferDisk = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(2.66, 2.66, 0.11, 48)),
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
    reg.track(new THREE.RingGeometry(2.69, 2.95, 48)),
    carriedWaferGlowRingMat
  );
  carriedWaferHalo.rotation.x = -Math.PI * 0.5;
  carriedWaferHalo.position.y = 0.05;
  carriedWaferGroup.add(carriedWaferHalo);

  // =========================================================================
  // 3. SECONDARY NON-HUMAN ACTOR: MOTORIZED DUAL-AXIS MICRO-PROBE METROLOGY
  //    GANTRY & OSCILLATING SAPPHIRE LASER THERMAL-IR SCANNER
  //    Grounded flush on East optical breadboard at (+14.20, -1.66, 0.0)
  //    Sweeps directly over DIE-NW..SE during 03 Metrology QC & 04 Yield Bin!
  // =========================================================================
  const GANTRY_BASE_X = 14.20;
  const gantryRoot = new THREE.Group();
  gantryRoot.name = 'MicroProbeMetrologyGantry';
  gantryRoot.position.set(GANTRY_BASE_X, -1.66, 0.0);
  root.add(gantryRoot);

  // Bolted Linear Z-Axis Rail Bed (x in [13.44, 14.96], z in [-5.1, +5.5], clear of chuck!)
  const railBed = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(1.52, 0.28, 10.6)),
    brushedTiMat
  );
  railBed.position.set(0, 0.14, 0.2);
  railBed.receiveShadow = true;
  gantryRoot.add(railBed);

  // Twin Chrome Z-Axis Linear Guide Shafts + Central Anodized-Gold Ballscrew
  const zRailRodGeo = reg.track(new THREE.CylinderGeometry(0.08, 0.08, 10.1, 10));
  for (const rx of [-0.48, 0.48]) {
    const shaft = new THREE.Mesh(zRailRodGeo, chromeRodMat);
    shaft.rotation.x = Math.PI * 0.5;
    shaft.position.set(rx, 0.42, 0.2);
    gantryRoot.add(shaft);
  }

  const zLeadscrew = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.095, 0.095, 10.1, 10)),
    anodizedGoldMat
  );
  zLeadscrew.rotation.x = Math.PI * 0.5;
  zLeadscrew.position.set(0, 0.40, 0.2);
  gantryRoot.add(zLeadscrew);

  // Heavy Obsidian & Gold Servo Drive End-Blocks
  const endBlockGeo = reg.track(new THREE.BoxGeometry(1.62, 0.86, 0.68));
  const endCapGoldGeo = reg.track(new THREE.BoxGeometry(1.68, 0.14, 0.72));
  for (const ez of [-5.08, 5.48]) {
    const block = new THREE.Mesh(endBlockGeo, darkChassisMat);
    block.position.set(0, 0.43, ez);
    gantryRoot.add(block);

    const cap = new THREE.Mesh(endCapGoldGeo, anodizedGoldMat);
    cap.position.set(0, 0.88, ez);
    gantryRoot.add(cap);
  }

  // Phase-Reactive Glowing Status Strip along inner Z-rail face
  const gantryLedMat = trackMat(new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
  const gantryRailLed = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(0.06, 0.08, 9.8)),
    gantryLedMat
  );
  gantryRailLed.position.set(-0.77, 0.24, 0.2);
  gantryRoot.add(gantryRailLed);

  // AXIS 1: Motorized Z-Travel Carriage & Dual Ceramic-White Vertical Column Mast
  const gantryZCarriage = new THREE.Group();
  gantryZCarriage.name = 'MetrologyGantryZCarriage';
  gantryZCarriage.position.set(0, 0, 2.25);
  gantryRoot.add(gantryZCarriage);

  const carriageSled = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(1.74, 0.58, 2.15)),
    ceramicWhiteMat
  );
  carriageSled.position.set(0, 0.68, 0);
  carriageSled.castShadow = true;
  gantryZCarriage.add(carriageSled);

  // 4 Anodized-Gold Linear Bearing Collars riding the twin chrome rails
  const bearingGeo = reg.track(new THREE.CylinderGeometry(0.15, 0.15, 0.44, 10));
  for (const bx of [-0.48, 0.48]) {
    for (const bz of [-0.82, 0.82]) {
      const collar = new THREE.Mesh(bearingGeo, anodizedGoldMat);
      collar.rotation.x = Math.PI * 0.5;
      collar.position.set(bx, 0.42, bz);
      gantryZCarriage.add(collar);
    }
  }

  // Twin Ceramic-White Vertical Columns + Central Gold Drive Screw
  const mastColGeo = reg.track(new THREE.BoxGeometry(0.44, 4.46, 0.52));
  for (const mz of [-0.50, 0.50]) {
    const col = new THREE.Mesh(mastColGeo, ceramicWhiteMat);
    col.position.set(-0.04, 3.20, mz);
    gantryZCarriage.add(col);
  }

  const mastSpine = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.10, 0.10, 4.35, 10)),
    anodizedGoldMat
  );
  mastSpine.position.set(-0.04, 3.16, 0);
  gantryZCarriage.add(mastSpine);

  const mastTopCrown = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(1.08, 0.36, 1.66)),
    darkChassisMat
  );
  mastTopCrown.position.set(-0.06, 5.56, 0);
  gantryZCarriage.add(mastTopCrown);

  const mastBeacon = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(1.14, 0.10, 1.72)),
    gantryLedMat
  );
  mastBeacon.position.set(-0.06, 5.78, 0);
  gantryZCarriage.add(mastBeacon);

  // Fixed Upper X-Guide Sleeve attached to top of Mast (worldX in [+9.00 .. +14.70], worldY = +3.44)
  const xGuideSleeve = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(5.70, 0.50, 1.26)),
    darkChassisMat
  );
  xGuideSleeve.position.set(-2.35, 5.10, 0);
  gantryZCarriage.add(xGuideSleeve);

  const xGuideGoldTrim = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(5.64, 0.09, 1.32)),
    anodizedGoldMat
  );
  xGuideGoldTrim.position.set(-2.35, 5.36, 0);
  gantryZCarriage.add(xGuideGoldTrim);

  // AXIS 2A: Telescoping Stage-1 Outer Ceramic-White & Gold Cantilever Boom
  const boomStage1 = new THREE.Group();
  boomStage1.position.set(-5.30, 5.10, 0);
  gantryZCarriage.add(boomStage1);

  const stage1Body = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(6.15, 0.38, 0.92)),
    ceramicWhiteMat
  );
  stage1Body.position.set(3.075, 0, 0);
  boomStage1.add(stage1Body);

  const stage1GoldRail = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(6.02, 0.08, 0.98)),
    anodizedGoldMat
  );
  stage1GoldRail.position.set(3.075, 0.20, 0);
  boomStage1.add(stage1GoldRail);

  // AXIS 2B: Telescoping Stage-2 Inner Cantilever Boom + Precision Inspection Head at Tip (localX = 0)
  const boomStage2 = new THREE.Group();
  boomStage2.position.set(-5.25, 5.05, 0);
  gantryZCarriage.add(boomStage2);

  const stage2Body = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(6.20, 0.26, 0.60)),
    ceramicWhiteMat
  );
  stage2Body.position.set(3.10, 0, 0);
  boomStage2.add(stage2Body);

  const stage2Vernier = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(6.05, 0.07, 0.66)),
    anodizedGoldMat
  );
  stage2Vernier.position.set(3.10, 0.14, 0);
  boomStage2.add(stage2Vernier);

  // Dual-Modality Head Mounting Collar at Stage-2 Leading Tip (worldY = +3.39)
  const headYoke = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.58, 0.62, 0.42, 24)),
    ceramicWhiteMat
  );
  headYoke.position.set(0, -0.14, 0);
  headYoke.castShadow = true;
  boomStage2.add(headYoke);

  const headGoldCollar = new THREE.Mesh(
    reg.track(new THREE.TorusGeometry(0.61, 0.07, 10, 28)),
    anodizedGoldMat
  );
  headGoldCollar.rotation.x = Math.PI * 0.5;
  headGoldCollar.position.set(0, -0.28, 0);
  boomStage2.add(headGoldCollar);

  // 3A. Oscillating Sapphire Optical-Metrology & Laser Thermal-IR Scanner Head
  const sapphireHeadPivot = new THREE.Group();
  sapphireHeadPivot.name = 'SapphireOpticalMetrologyHead';
  sapphireHeadPivot.position.set(0, -0.46, 0); // worldY = +2.93
  boomStage2.add(sapphireHeadPivot);

  const opticBarrel = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.42, 0.34, 0.56, 20)),
    darkChassisMat
  );
  opticBarrel.position.y = -0.14;
  sapphireHeadPivot.add(opticBarrel);

  const focusRing = new THREE.Mesh(
    reg.track(new THREE.TorusGeometry(0.39, 0.055, 8, 24)),
    anodizedGoldMat
  );
  focusRing.rotation.x = Math.PI * 0.5;
  focusRing.position.y = -0.22;
  sapphireHeadPivot.add(focusRing);

  // Faceted Luminous Sapphire Crystal Objective Lens
  const sapphireCrystal = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.28, 0.19, 0.24, 16)),
    sapphireLensMat
  );
  sapphireCrystal.position.y = -0.46;
  sapphireHeadPivot.add(sapphireCrystal);

  const sapphireApertureMat = trackMat(new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
  const sapphireApertureRing = new THREE.Mesh(
    reg.track(new THREE.TorusGeometry(0.24, 0.036, 8, 20)),
    sapphireApertureMat
  );
  sapphireApertureRing.rotation.x = Math.PI * 0.5;
  sapphireApertureRing.position.y = -0.56;
  sapphireHeadPivot.add(sapphireApertureRing);

  // Twin Flanking Laser Thermal-IR Micro-Bolometer Sensor Barrels
  const irBarrelGeo = reg.track(new THREE.CylinderGeometry(0.11, 0.13, 0.44, 14));
  const irLensGeo = reg.track(new THREE.SphereGeometry(0.10, 12, 10));
  for (const side of [-1, 1]) {
    const irHousing = new THREE.Mesh(irBarrelGeo, brushedTiMat);
    irHousing.position.set(0, -0.22, side * 0.48);
    irHousing.rotation.x = -side * 0.24;
    sapphireHeadPivot.add(irHousing);

    const irTip = new THREE.Mesh(irLensGeo, thermalIrOpticMat);
    irTip.position.set(0, -0.42, side * 0.43);
    sapphireHeadPivot.add(irTip);
  }

  // Active Downward Optical Laser Beam (Cyan in Metrology QC; Emerald/Amber in Yield Bin!)
  const probeLaserBeamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#22d3ee',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const probeLaserBeam = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.08, 0.62, 2.02, 24, 1, true)),
    probeLaserBeamMat
  );
  probeLaserBeam.position.set(0, -1.56, 0);
  probeLaserBeam.visible = false;
  sapphireHeadPivot.add(probeLaserBeam);

  const probeLaserCoreMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#e0f2fe',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const probeLaserCore = new THREE.Mesh(
    reg.track(new THREE.CylinderGeometry(0.03, 0.14, 2.02, 16, 1, true)),
    probeLaserCoreMat
  );
  probeLaserCore.position.set(0, -1.56, 0);
  probeLaserCore.visible = false;
  sapphireHeadPivot.add(probeLaserCore);

  // 3B. Piezo-Actuated Quad Tungsten-Gold Micro-Probe Needle Ring
  //     Retracted at localY = -0.58 (worldY = +2.81); lowers by -1.12 to worldY = +1.69
  //     so all 4 gold needle tips kiss chiplet test pads cleanly at worldY = +0.75!
  const probeCardPivot = new THREE.Group();
  probeCardPivot.name = 'MicroProbeNeedleCard';
  probeCardPivot.position.set(0, -0.58, 0);
  boomStage2.add(probeCardPivot);

  const probeCardRing = new THREE.Mesh(
    reg.track(new THREE.TorusGeometry(0.78, 0.075, 10, 32)),
    anodizedGoldMat
  );
  probeCardRing.rotation.x = Math.PI * 0.5;
  probeCardPivot.add(probeCardRing);

  // Twin vertical piezo actuator rods linking probeCardPivot back up into headYoke
  const piezoRodGeo = reg.track(new THREE.CylinderGeometry(0.055, 0.055, 1.38, 10));
  for (const side of [-1, 1]) {
    const pRod = new THREE.Mesh(piezoRodGeo, chromeRodMat);
    pRod.position.set(side * 0.68, 0.68, 0);
    probeCardPivot.add(pRod);
  }

  // 4 Precision Angled Copper Coaxial Micro-Ferrules + Tapered Gold Micro-Probe Needles
  const ferruleGeo = reg.track(new THREE.CylinderGeometry(0.072, 0.072, 0.28, 12));
  const needleStartTmp = new THREE.Vector3();
  const needleEndTmp = new THREE.Vector3();
  const needleVecTmp = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 1, 0);
  const probeNeedleAngles = [
    Math.PI * 0.25,
    Math.PI * 0.75,
    Math.PI * 1.25,
    Math.PI * 1.75,
  ];
  for (const ang of probeNeedleAngles) {
    const cx = Math.cos(ang);
    const cz = Math.sin(ang);
    needleStartTmp.set(cx * 0.74, -0.02, cz * 0.74);
    needleEndTmp.set(cx * 0.20, -0.94, cz * 0.20);
    needleVecTmp.subVectors(needleEndTmp, needleStartTmp);

    const ferrule = new THREE.Mesh(ferruleGeo, copperFerruleMat);
    ferrule.position.copy(needleStartTmp);
    ferrule.quaternion.setFromUnitVectors(upAxis, needleVecTmp.clone().normalize());
    probeCardPivot.add(ferrule);

    const needle = new THREE.Mesh(
      reg.track(new THREE.ConeGeometry(0.044, needleVecTmp.length(), 10)),
      anodizedGoldMat
    );
    needle.position.copy(needleStartTmp).addScaledVector(needleVecTmp, 0.5);
    // Cone apex points along +Y, so align -Y toward tip (or flip direction so sharp point touches chiplet!)
    needle.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, -1, 0),
      needleVecTmp.clone().normalize()
    );
    probeCardPivot.add(needle);
  }

  // Subtle Kelvin-Contact Cyan Probe Ring illuminating at needle tips during contact
  const probeContactRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const probeContactRing = new THREE.Mesh(
    reg.track(new THREE.RingGeometry(0.18, 0.42, 28)),
    probeContactRingMat
  );
  probeContactRing.rotation.x = -Math.PI * 0.5;
  probeContactRing.position.set(0, -0.93, 0);
  probeCardPivot.add(probeContactRing);

  // =========================================================================
  // 4. AUTONOMOUS GLASS YIELD & EUV METROLOGY TELEMETRY KIOSK
  //    Grounded flush at (+10.4, -1.66, +9.8) — standalone automated kiosk
  // =========================================================================
  const consoleGroup = new THREE.Group();
  consoleGroup.name = 'YieldEuvTelemetryKiosk';
  consoleGroup.position.set(10.4, -1.66, 9.8);
  consoleGroup.rotation.y = -0.38;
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

  const touchDeck = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(2.55, 0.16, 1.32)),
    ceramicWhiteMat
  );
  touchDeck.position.set(0, 2.34, 0.16);
  touchDeck.rotation.x = 0.28;
  consoleGroup.add(touchDeck);

  const consoleTrimMat = trackMat(new THREE.MeshBasicMaterial({ color: '#f59e0b' }));
  const deckGlowStrip = new THREE.Mesh(
    reg.track(new THREE.BoxGeometry(2.38, 0.06, 0.10)),
    consoleTrimMat
  );
  deckGlowStrip.position.set(0, 2.26, 0.78);
  consoleGroup.add(deckGlowStrip);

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
  // 5. 13.5NM EUV EXPOSURE BEAM, METROLOGY QC LASER GRID & PER-CHIPLET
  //    GREEN/AMBER KGD LASER YIELD-BIN MARKERS + CONCENTRIC YIELD HALO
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
    reg.track(new THREE.PlaneGeometry(10.6, 2.3)),
    metroVerticalCurtainMat
  );
  metroVerticalCurtain.rotation.y = Math.PI * 0.5;
  metroVerticalCurtain.position.set(0, 2.0, 0);
  metrologyGroup.add(metroVerticalCurtain);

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

  // 5C. Per-Chiplet Green/Amber KGD Laser Yield-Bin Markers + Concentric Yield Halo
  const yieldHaloGroup = new THREE.Group();
  yieldHaloGroup.visible = false;
  fxGroup.add(yieldHaloGroup);

  const chipletMarkerMats: THREE.MeshBasicMaterial[] = [];
  const chipletFillMats: THREE.MeshBasicMaterial[] = [];
  const barXGeo = reg.track(new THREE.BoxGeometry(3.58, 0.055, 0.14));
  const barZGeo = reg.track(new THREE.BoxGeometry(0.14, 0.055, 4.46));
  const crossGeo = reg.track(new THREE.RingGeometry(0.42, 0.58, 24));
  const fillPlaneGeo = reg.track(new THREE.PlaneGeometry(3.26, 4.12));

  for (const target of CHIPLET_METROLOGY_TARGETS) {
    const markerHex = target.binGrade === 'emerald' ? '#34d399' : '#f59e0b';
    const frameMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: markerHex,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    const fillMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: markerHex,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );

    const markerGroup = new THREE.Group();
    markerGroup.position.set(target.x, 0.79, target.z);

    const topBar = new THREE.Mesh(barXGeo, frameMat);
    topBar.position.set(0, 0, -2.16);
    const botBar = new THREE.Mesh(barXGeo, frameMat);
    botBar.position.set(0, 0, 2.16);
    const leftBar = new THREE.Mesh(barZGeo, frameMat);
    leftBar.position.set(-1.72, 0, 0);
    const rightBar = new THREE.Mesh(barZGeo, frameMat);
    rightBar.position.set(1.72, 0, 0);

    const centerReticle = new THREE.Mesh(crossGeo, frameMat);
    centerReticle.rotation.x = -Math.PI * 0.5;
    centerReticle.position.y = 0.02;

    const fillPlane = new THREE.Mesh(fillPlaneGeo, fillMat);
    fillPlane.rotation.x = -Math.PI * 0.5;
    fillPlane.position.y = 0.01;

    markerGroup.add(topBar, botBar, leftBar, rightBar, centerReticle, fillPlane);
    yieldHaloGroup.add(markerGroup);
    chipletMarkerMats.push(frameMat);
    chipletFillMats.push(fillMat);
  }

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
  let curTurretYaw = 0.12;
  let curShoulderPitch = 0.04;
  let curElbowYaw = -0.26;
  let curWristPitch = -0.04;
  let curWristYaw = 0.18;
  let curTurretLift = 0.36;
  let curFoupDoor = 0.9;

  let curGantryZ = 2.25;
  let curGantryHeadX = 8.95;
  let curBoomExt = 0.0;
  let curProbeDrop = 0.0;
  let curSapphireOsc = 0.0;

  let curEuv = 0.0;
  let curMetro = 0.0;
  let curYield = 0.0;

  return {
    root,
    update(
      pose: CleanroomChoreographyPose,
      dt: number,
      elapsedSec: number,
      euvModeOverride: boolean
    ): void {
      const k = 12.0;

      // 1. Primary Actor: 6-DOF EFEM Wafer-Handling Robot Kinematics
      curTurretYaw = dampValue(curTurretYaw, pose.robotBaseYawRad, k, dt);
      curTurretLift = dampValue(curTurretLift, pose.robotZLiftY, k, dt);
      curShoulderPitch = dampValue(curShoulderPitch, pose.robotShoulderPitchRad, k, dt);
      curElbowYaw = dampValue(curElbowYaw, pose.robotElbowYawRad, k, dt);
      curWristPitch = dampValue(curWristPitch, pose.robotWristPitchRad, k, dt);
      curWristYaw = dampValue(curWristYaw, pose.robotWristYawRad, k, dt);
      curFoupDoor = dampValue(curFoupDoor, pose.foupDoorOpenAlpha, 8.5, dt);

      robotTurretPivot.rotation.y = curTurretYaw;
      robotTurretPivot.position.y = 3.16 + curTurretLift;
      shoulderPivot.rotation.z = curShoulderPitch * 0.24;
      elbowPivot.rotation.y = curElbowYaw;
      wristPitchPivot.rotation.z = curWristPitch * 0.24;
      wristYawPivot.rotation.y = curWristYaw;

      const waferVisible = pose.waferTransferAlpha > 0.16;
      carriedWaferGroup.visible = waferVisible;
      if (waferVisible) {
        carriedWaferDisk.rotation.y = elapsedSec * 0.48;
        carriedWaferGlowRingMat.opacity = 0.56 + 0.38 * pose.robotEndEffectorGlow;
      }
      endEffectorGlowMat.opacity = 0.38 + 0.62 * pose.robotEndEffectorGlow;

      // FOUP front translucent load door slides cleanly downward when open
      foupDoorMesh.position.y = 3.62 - curFoupDoor * 1.45;
      foupDoorMat.opacity = 0.34 * (1.0 - curFoupDoor * 0.62);

      // 2. Secondary Actor: Motorized Dual-Axis Micro-Probe Metrology Gantry & Sapphire Scanner
      curGantryZ = dampValue(curGantryZ, pose.gantryCarriageZ, 10.5, dt);
      curGantryHeadX = dampValue(curGantryHeadX, pose.gantryHeadWorldX, 10.5, dt);
      curBoomExt = dampValue(curBoomExt, pose.gantryBoomExtension, 10.5, dt);
      curProbeDrop = dampValue(curProbeDrop, pose.probeNeedleDropAlpha, 12.0, dt);
      curSapphireOsc = dampValue(curSapphireOsc, pose.sapphireHeadOscRad, 14.0, dt);

      gantryZCarriage.position.z = curGantryZ;
      boomStage1.position.x = -5.30 - curBoomExt * 5.65;
      boomStage2.position.x = curGantryHeadX - GANTRY_BASE_X;

      // Oscillate sapphire optical & thermal-IR head smoothly during Metrology QC / Yield Bin
      sapphireHeadPivot.rotation.z = curSapphireOsc;
      sapphireHeadPivot.rotation.x = curSapphireOsc * 0.55;

      // Lower piezo micro-probe card so 4 gold needles kiss active chiplet pads cleanly at worldY = +0.75
      probeCardPivot.position.y = -0.58 - curProbeDrop * 1.12;
      probeContactRingMat.opacity =
        curProbeDrop > 0.68 ? ((curProbeDrop - 0.68) / 0.32) * 0.85 : 0.0;

      // 3. Autonomous Telemetry Kiosk & Robotics Accent Color Sync (zero allocations!)
      const accentColor = ACCENT_COLORS[pose.consoleAccentMode];
      const emissiveColor = CONSOLE_EMISSIVE_COLORS[pose.consoleAccentMode];
      consoleTrimMat.color.copy(accentColor);
      foupBeaconMat.color.copy(accentColor);
      robotStatusRingMat.color.copy(accentColor);
      gantryLedMat.color.copy(accentColor);
      consoleScreenMat.emissive.copy(emissiveColor);
      consoleScreenMat.emissiveIntensity = 0.74 + 0.42 * pose.consolePulseIntensity;

      // 4. 13.5nm EUV Lithography Exposure Beam & Reticle Slit
      const targetEuv = euvModeOverride
        ? Math.max(pose.euvBeamIntensity, 0.92)
        : pose.euvBeamIntensity;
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

      // 5. Metrology QC Cyan Defect-Inspection Laser Grid + Sapphire Optical Cone
      curMetro = dampValue(curMetro, pose.metrologyGridIntensity, 14.0, dt);
      metrologyGroup.visible = curMetro > 0.02;
      if (metrologyGroup.visible) {
        metroLaserMat.opacity = 0.72 * curMetro;
        metroVerticalCurtainMat.opacity = 0.24 * curMetro;
        metroScanSheet.position.x = pose.metrologyScanOffset;
        metroVerticalCurtain.position.x = pose.metrologyScanOffset;
      }

      // 6. Emerald/Amber KGD Yield-Bin Laser Markers & Concentric Wafer Confirmation Rings
      curYield = dampValue(curYield, pose.yieldHaloIntensity, 12.0, dt);
      yieldHaloGroup.visible = curYield > 0.02;
      consoleHaloMat.opacity = 0.76 * curYield;

      // Drive active sapphire optical laser cone during Metrology QC (cyan) or Yield Bin (green/amber)
      const activeTarget = CHIPLET_METROLOGY_TARGETS[pose.activeChipletIndex];
      const activeBeamAlpha = Math.max(curMetro, curYield);
      const beamActive = activeBeamAlpha > 0.04;
      probeLaserBeam.visible = beamActive;
      probeLaserCore.visible = beamActive;
      if (beamActive) {
        if (curYield > curMetro) {
          const binColor = activeTarget.binGrade === 'emerald' ? LASER_EMERALD : LASER_AMBER;
          probeLaserBeamMat.color.copy(binColor);
          sapphireApertureMat.color.copy(binColor);
        } else {
          probeLaserBeamMat.color.copy(LASER_CYAN);
          sapphireApertureMat.color.copy(LASER_CYAN);
        }
        probeLaserBeamMat.opacity = 0.54 * activeBeamAlpha;
        probeLaserCoreMat.opacity = 0.84 * activeBeamAlpha;
      } else {
        sapphireApertureMat.color.copy(LASER_CYAN);
      }

      if (yieldHaloGroup.visible) {
        for (let i = 0; i < chipletMarkerMats.length; i++) {
          const threshold = i * 0.22;
          const stamped = Math.max(0, Math.min(1, (pose.yieldMarkerProgress - threshold) / 0.22));
          // Show crisp baseline emerald/amber KGD bin frames across all 4 chiplets immediately,
          // surging to 1.0 as the metrology laser actively sweeps & stamps each die!
          const lit = 0.56 + 0.44 * stamped;
          const isCurrent = i === pose.activeChipletIndex ? 1.0 : 0.80;
          const pulse = 0.84 + 0.16 * Math.sin(elapsedSec * 5.0 + i * 1.4);
          chipletMarkerMats[i].opacity = 0.94 * curYield * lit * isCurrent * pulse;
          chipletFillMats[i].opacity = 0.24 * curYield * lit * isCurrent;
        }

        for (let i = 0; i < yieldRings.length; i++) {
          const staggered = (pose.yieldHaloLift + i * 0.33) % 1.0;
          const fade = Math.sin(staggered * Math.PI);
          yieldRings[i].position.y = 0.82 + staggered * 3.85;
          const pulseScale = 0.96 + 0.07 * staggered;
          yieldRings[i].scale.set(pulseScale, pulseScale, 1.0);
          yieldRingMats[i].opacity = 0.80 * curYield * fade;
        }
      }
    },
  };
}
