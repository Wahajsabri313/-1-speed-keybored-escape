import * as THREE from 'three';
import { STAGE_DEFINITIONS, TREADMILL_SKINS, TREADMILL_TIERS, WORLDS } from './catalog';
import { createCandyGuardMesh } from './models';
import {
  createBaseplateTexture,
  createCandyWallTexture,
  createChocolateWallTexture,
  createFinishBannerTexture,
  createSignTexture,
  createTreadmillBeltTexture,
  getKeycapTexture,
} from './textures';
import type { ModalTab, TreadmillSkinId, WorldId } from './types';

export type PlatformKind =
  | 'normal'
  | 'boost'
  | 'bounce'
  | 'ghost'
  | 'finish'
  | 'finishClaim'
  | 'finishContinue';

export interface KeyPlatform {
  id: string;
  label: string;
  mesh: THREE.Group;
  ledMat: THREE.MeshStandardMaterial;
  capMat: THREE.MeshStandardMaterial;
  topMat?: THREE.MeshStandardMaterial;
  baseX: number;
  baseY: number;
  baseZ: number;
  x: number;
  y: number;
  z: number;
  prevX: number;
  prevY: number;
  prevZ: number;
  width: number;
  height: number;
  depth: number;
  kind: PlatformKind;
  stageIndex?: number;
  moveAxis?: 'x' | 'y' | 'z';
  moveAmp?: number;
  moveSpeed?: number;
  movePhase?: number;
  ghostPeriod?: number;
  ghostPhase?: number;
  isSolid: boolean;
  pressOffset: number;
}

export interface FloorSlab {
  x: number;
  topY: number;
  zStart: number; // larger Z (closer to hub)
  zEnd: number;   // smaller Z (further forward)
  halfW: number;
}

export interface WallObstacle {
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  depth: number;
}

export interface RollingBallHazard {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  radius: number;
  zStart: number;
  zEnd: number;
  baseY: number;
  speed: number;
  phase: number;
}

export interface TimedBridge {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  x: number;
  y: number;
  z: number;
  width: number;
  depth: number;
  period: number;
  phase: number;
  solidRatio: number;
  isSolid: boolean;
  remainingSec: number;
}

export interface CrushingWall {
  meshL: THREE.Mesh;
  meshR: THREE.Mesh;
  centerX: number;
  y: number;
  z: number;
  wallW: number;
  wallH: number;
  wallD: number;
  maxGapHalf: number;
  minGapHalf: number;
  speed: number;
  phase: number;
  currentGapHalf: number;
}

export interface LavaGeyser {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  x: number;
  baseY: number;
  z: number;
  radius: number;
  maxHeight: number;
  period: number;
  phase: number;
  currentHeight: number;
  active: boolean;
}

export interface CandyChaser {
  mesh: THREE.Group;
  homeX: number;
  homeY: number;
  homeZ: number;
  x: number;
  y: number;
  z: number;
  patrolAmp: number;
  speed: number;
  chaseRadius: number;
  stageNumber: number;
}

export interface SpeedCollectible {
  id: string;
  mesh: THREE.Group;
  x: number;
  baseY: number;
  z: number;
  bonusMult: number;
  active: boolean;
  respawnTimer: number;
}

export interface LaserHazard {
  mesh: THREE.Group;
  beamMesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  x: number;
  y: number;
  z: number;
  halfWidth: number;
  halfHeight: number;
  halfDepth: number;
  sweepAxis: 'x' | 'y' | 'z';
  sweepAmp: number;
  sweepSpeed: number;
  sweepPhase: number;
}

export interface HubPad {
  id: string;
  x: number;
  z: number;
  radius: number;
  modal: Exclude<ModalTab, null>;
}

export interface TreadmillZone {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  width: number;
  depth: number;
  multiplier: number;
  flatSpeedGain?: number;
  gemCost: number;
  beltTex: THREE.CanvasTexture;
  mesh?: THREE.Group;
  active?: boolean;
}

export interface StageBound {
  startZ: number;
  finishZ: number;
  spawnPos: THREE.Vector3;
}

export interface StageGateTrigger {
  stageNumber: number;
  gateZ: number;
  x: number;
  halfW: number;
}

export interface BuiltWorld {
  root: THREE.Group;
  platforms: KeyPlatform[];
  floorSlabs: FloorSlab[];
  walls: WallObstacle[];
  rollingBalls: RollingBallHazard[];
  timedBridges: TimedBridge[];
  crushingWalls: CrushingWall[];
  lavaGeysers: LavaGeyser[];
  chasers: CandyChaser[];
  collectibles: SpeedCollectible[];
  hubPads: HubPad[];
  treadmills: TreadmillZone[];
  hazards: LaserHazard[];
  finishZ: number;
  spawnPos: THREE.Vector3;
  stageNumber: number;
  stageName: string;
  stageBounds: Record<number, StageBound>;
  stageGates: StageGateTrigger[];
  animatedDecor: { mesh: THREE.Object3D; speed: number; axis: 'x' | 'y' | 'z'; bobAmp?: number; baseY?: number }[];
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[]; textures: THREE.Texture[] };
}

const KEY_COLORS = ['#f472b6', '#c084fc', '#38bdf8', '#fbbf24', '#a16207', '#ec4899', '#818cf8', '#22d3ee'];

const HUB_KEY_LEGENDS = [
  'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P',
  'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L',
  'Z', 'X', 'C', 'V', 'B', 'N', 'M',
  '1', '2', '3', '4', '5', '6', '7', '8', '9', '0',
  'F1', 'F2', 'F3', 'F4', 'TAB', 'CAPS', 'SHIFT', 'CTRL', 'ALT', 'ENTER',
];


export function buildWorld(
  worldId: WorldId,
  stageNumber: number,
  maxAnisotropy: number,
  treadmillSkin: TreadmillSkinId = 'default',
): BuiltWorld {
  const skinCfg = TREADMILL_SKINS.find((s) => s.id === treadmillSkin) ?? TREADMILL_SKINS[0];
  const stageDef = STAGE_DEFINITIONS[(stageNumber - 1) % STAGE_DEFINITIONS.length];
  const root = new THREE.Group();
  const platforms: KeyPlatform[] = [];
  const floorSlabs: FloorSlab[] = [];
  const walls: WallObstacle[] = [];
  const rollingBalls: RollingBallHazard[] = [];
  const timedBridges: TimedBridge[] = [];
  const crushingWalls: CrushingWall[] = [];
  const lavaGeysers: LavaGeyser[] = [];
  const chasers: CandyChaser[] = [];
  const collectibles: SpeedCollectible[] = [];
  const hubPads: HubPad[] = [];
  const treadmills: TreadmillZone[] = [];
  const hazards: LaserHazard[] = [];
  const animatedDecor: BuiltWorld['animatedDecor'] = [];

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  // Genuine 3D Mechanical Keyboard Keycap shared geometries (switch housing + RGB collar + MX stem + sculpted tapered frustum cap)
  const unitMechBaseGeo = trackGeo(new THREE.BoxGeometry(0.96, 1.0, 0.96));
  const unitMechCollarGeo = trackGeo(new THREE.BoxGeometry(0.88, 1.0, 0.88));
  const unitMechStemGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 1.0, 8));
  const MECH_TOP_HALF = 0.37;
  const MECH_BOT_HALF = 0.50;
  const unitMechCapGeo = trackGeo(
    new THREE.CylinderGeometry(
      MECH_TOP_HALF * Math.SQRT2,
      MECH_BOT_HALF * Math.SQRT2,
      1.0,
      4,
      1,
      false,
      Math.PI / 4,
    ),
  );
  {
    const posAttr = unitMechCapGeo.attributes.position;
    const normAttr = unitMechCapGeo.attributes.normal;
    const uvAttr = unitMechCapGeo.attributes.uv;
    for (let i = 0; i < posAttr.count; i++) {
      if (normAttr.getY(i) > 0.9 && posAttr.getY(i) > 0) {
        const u = Math.max(0.001, Math.min(0.999, 0.5 + posAttr.getX(i) / (2 * MECH_TOP_HALF)));
        const v = Math.max(0.001, Math.min(0.999, 0.5 - posAttr.getZ(i) / (2 * MECH_TOP_HALF)));
        uvAttr.setXY(i, u, v);
      }
    }
    uvAttr.needsUpdate = true;
  }

  const housingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.65,
      metalness: 0.32,
    }),
  );
  const stemMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      roughness: 0.3,
      metalness: 0.2,
    }),
  );
  const sharedCapMatCache = new Map<string, THREE.MeshStandardMaterial>();
  const sharedTopMatCache = new Map<string, THREE.MeshStandardMaterial>();

  const getSharedCapMat = (color: string, isGhost: boolean) => {
    if (isGhost) {
      return trackMat(
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.36,
          metalness: 0.14,
          transparent: true,
          opacity: 1,
        }),
      );
    }
    let mat = sharedCapMatCache.get(color);
    if (!mat) {
      mat = trackMat(
        new THREE.MeshStandardMaterial({
          color,
          roughness: 0.36,
          metalness: 0.14,
        }),
      );
      sharedCapMatCache.set(color, mat);
    }
    return mat;
  };

  const getSharedTopMat = (
    label: string,
    color: string,
    accent: string,
    texKind: 'normal' | 'boost' | 'bounce' | 'checkpoint' | 'ghost' | 'finish',
    aspect: number,
    isGhost: boolean,
  ) => {
    const tex = trackTex(getKeycapTexture(label, color, accent, maxAnisotropy, texKind, aspect));
    if (isGhost) {
      return trackMat(
        new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.26,
          metalness: 0.08,
          transparent: true,
          opacity: 1,
        }),
      );
    }
    const key = `${label}|${color}|${accent}|${texKind}|${aspect.toFixed(2)}`;
    let mat = sharedTopMatCache.get(key);
    if (!mat) {
      mat = trackMat(
        new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.26,
          metalness: 0.08,
        }),
      );
      sharedTopMatCache.set(key, mat);
    }
    return mat;
  };

  // Chocolate & Candy Wall Materials
  const chocoTex = trackTex(createChocolateWallTexture(maxAnisotropy));
  const candyTex = trackTex(createCandyWallTexture(maxAnisotropy));
  const chocoWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: chocoTex,
      roughness: 0.35,
      metalness: 0.1,
    }),
  );
  const candyWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: candyTex,
      roughness: 0.28,
      metalness: 0.08,
    }),
  );
  const icingCapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfdf2f8,
      roughness: 0.25,
      metalness: 0.05,
    }),
  );

  // Collectible Orb Materials
  const candyOrbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xec4899,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    }),
  );
  const chocoBarMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7c3f1d,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.65,
      roughness: 0.25,
    }),
  );
  const speedCrystalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.4,
      roughness: 0.15,
    }),
  );

  let idCounter = 0;

  function addKeyPlatform(opts: {
    x: number;
    y: number;
    z: number;
    w: number;
    h?: number;
    d: number;
    label: string;
    color: string;
    accent?: string;
    kind?: PlatformKind;
    stageIndex?: number;
    moveAxis?: 'x' | 'y' | 'z';
    moveAmp?: number;
    moveSpeed?: number;
    movePhase?: number;
    ghostPeriod?: number;
    ghostPhase?: number;
  }): KeyPlatform {
    const kind = opts.kind ?? 'normal';
    const isFinishKind = kind === 'finish' || kind === 'finishClaim' || kind === 'finishContinue';
    const h = opts.h ?? 2.05;
    const platW = isFinishKind ? opts.w : opts.w + (opts.w >= 8 ? 2.2 : 1.5);
    const platD = isFinishKind ? opts.d : opts.d + (opts.d >= 8 ? 2.0 : 1.4);
    const accent = opts.accent ?? '#ffffff';
    const isGhost = kind === 'ghost';

    const group = new THREE.Group();
    group.position.set(opts.x, opts.y - h * 0.5, opts.z);

    // 1. Matte Switch Housing Base (bottom 24% of height)
    const housing = new THREE.Mesh(unitMechBaseGeo, housingMat);
    housing.scale.set(platW, h * 0.24, platD);
    housing.position.y = -h * 0.38;
    housing.receiveShadow = true;
    group.add(housing);

    // 2. Glowing RGB Switch Collar (sits flush above housing)
    const ledHex =
      kind === 'finishClaim'
        ? '#f59e0b'
        : kind === 'finish' || kind === 'finishContinue'
          ? '#10b981'
          : opts.color;
    const ledMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: ledHex,
        emissive: ledHex,
        emissiveIntensity: isFinishKind ? 1.55 : 0.65,
        roughness: 0.25,
        metalness: 0.2,
        transparent: isGhost,
        opacity: 1,
      }),
    );
    const led = new THREE.Mesh(unitMechCollarGeo, ledMat);
    led.scale.set(platW, h * 0.08, platD);
    led.position.y = -h * 0.22;
    group.add(led);

    // 3. Exposed Mechanical Switch Stem underneath the tapered keycap skirt
    const stemSpan = Math.min(platW, platD) * 0.62;
    const stem = new THREE.Mesh(unitMechStemGeo, stemMat);
    stem.scale.set(stemSpan, h * 0.22, stemSpan);
    stem.position.y = -h * 0.14;
    group.add(stem);

    // 4. Sculpted Tapered 3D Mechanical Keycap Frustum with Crisp Double-Shot Top Legend
    const texKind = isGhost ? 'normal' : isFinishKind ? 'finish' : kind;
    const capMat = getSharedCapMat(opts.color, isGhost);
    const topMat = getSharedTopMat(opts.label, opts.color, accent, texKind, platW / Math.max(1, platD), isGhost);
    const capMesh = new THREE.Mesh(unitMechCapGeo, [capMat, topMat, capMat]);
    capMesh.scale.set(platW, h * 0.64, platD);
    capMesh.position.y = h * 0.18;
    capMesh.castShadow = true;
    capMesh.receiveShadow = true;
    group.add(capMesh);

    root.add(group);

    const plat: KeyPlatform = {
      id: `key_${idCounter++}`,
      label: opts.label,
      mesh: group,
      ledMat,
      capMat,
      topMat,
      baseX: opts.x,
      baseY: opts.y,
      baseZ: opts.z,
      x: opts.x,
      y: opts.y,
      z: opts.z,
      prevX: opts.x,
      prevY: opts.y,
      prevZ: opts.z,
      width: platW * 0.9,
      height: h,
      depth: platD * 0.9,
      kind,
      stageIndex: opts.stageIndex,
      moveAxis: opts.moveAxis,
      moveAmp: opts.moveAmp,
      moveSpeed: opts.moveSpeed,
      movePhase: opts.movePhase ?? 0,
      ghostPeriod: opts.ghostPeriod,
      ghostPhase: opts.ghostPhase ?? 0,
      isSolid: true,
      pressOffset: 0,
    };
    platforms.push(plat);
    return plat;
  }

  function addCandyChocoWall(opts: {
    x: number;
    baseY: number;
    z: number;
    w: number;
    h: number;
    d: number;
    style: 'chocolate' | 'candy';
    skipUpperStack?: boolean;
  }) {
    const centerY = opts.baseY + opts.h * 0.5;
    const mat = opts.style === 'chocolate' ? chocoWallMat : candyWallMat;
    const group = new THREE.Group();
    group.position.set(opts.x, centerY, opts.z);

    const wallGeo = trackGeo(new THREE.BoxGeometry(opts.w, opts.h, opts.d));
    const wallMesh = new THREE.Mesh(wallGeo, mat);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    group.add(wallMesh);

    // Glossy frosting / caramel cap on top of the wall (plus stacked upper cover wall on tall walls)
    const stackUpper = opts.h >= 12.0 && !opts.skipUpperStack;
    if (stackUpper) {
      const upperH = Math.min(7.5, Math.max(4.5, opts.h * 0.34));
      const upperWallGeo = trackGeo(new THREE.BoxGeometry(opts.w + 0.55, upperH, opts.d + 0.55));
      const upperWallMesh = new THREE.Mesh(
        upperWallGeo,
        opts.style === 'chocolate' ? candyWallMat : chocoWallMat,
      );
      upperWallMesh.position.y = opts.h * 0.5 + upperH * 0.5;
      upperWallMesh.castShadow = true;
      upperWallMesh.receiveShadow = true;
      group.add(upperWallMesh);

      const trimGeo = trackGeo(new THREE.BoxGeometry(opts.w + 0.85, 0.45, opts.d + 0.85));
      const trimMesh = new THREE.Mesh(trimGeo, icingCapMat);
      trimMesh.position.y = opts.h * 0.5 + upperH + 0.18;
      group.add(trimMesh);
    } else {
      const capGeo = trackGeo(new THREE.BoxGeometry(opts.w + 0.24, 0.34, opts.d + 0.24));
      const capMesh = new THREE.Mesh(
        capGeo,
        opts.style === 'chocolate' ? candyWallMat : icingCapMat,
      );
      capMesh.position.y = opts.h * 0.5 + 0.12;
      group.add(capMesh);
    }

    root.add(group);
    const totalH = stackUpper ? opts.h + Math.min(7.5, Math.max(4.5, opts.h * 0.34)) + 0.3 : opts.h + 0.25;
    walls.push({
      x: opts.x,
      y: opts.baseY + totalH * 0.5,
      z: opts.z,
      width: opts.w,
      height: totalH,
      depth: opts.d,
    });
  }

  function addSpeedCollectible(opts: {
    x: number;
    y: number;
    z: number;
    kind: 'candyOrb' | 'chocoBar' | 'speedCrystal';
    bonusMult: number;
  }) {
    const group = new THREE.Group();
    group.position.set(opts.x, opts.y, opts.z);

    if (opts.kind === 'candyOrb') {
      const orb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.75, 14, 12)), candyOrbMat);
      const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.05, 0.12, 8, 20)), speedCrystalMat);
      ring.rotation.x = Math.PI / 2;
      group.add(orb, ring);
    } else if (opts.kind === 'chocoBar') {
      const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.2, 0.65, 1.8)), chocoBarMat);
      const wrap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.26, 0.7, 0.6)), icingCapMat);
      group.add(bar, wrap);
    } else {
      const crystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.95, 0)), speedCrystalMat);
      group.add(crystal);
    }

    root.add(group);
    collectibles.push({
      id: `orb_${idCounter++}`,
      mesh: group,
      x: opts.x,
      baseY: opts.y,
      z: opts.z,
      bonusMult: opts.bonusMult,
      active: true,
      respawnTimer: 0,
    });
  }

  function addLaserHazard(opts: {
    x: number;
    y: number;
    z: number;
    width: number;
    thickness?: number;
    sweepAxis: 'x' | 'y' | 'z';
    sweepAmp: number;
    sweepSpeed: number;
    sweepPhase?: number;
  }) {
    const t = opts.thickness ?? 0.55;
    const group = new THREE.Group();
    group.position.set(opts.x, opts.y, opts.z);

    const emitterMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.7 }),
    );
    const beamMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xff1e56,
        emissive: 0xff1e56,
        emissiveIntensity: 2.2,
        roughness: 0.15,
        metalness: 0.2,
      }),
    );

    const beamGeo = trackGeo(new THREE.CylinderGeometry(t * 0.5, t * 0.5, opts.width, 12));
    beamGeo.rotateZ(Math.PI / 2);
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    group.add(beamMesh);

    const capGeo = trackGeo(new THREE.SphereGeometry(t * 0.85, 10, 10));
    const capL = new THREE.Mesh(capGeo, emitterMat);
    capL.position.x = -opts.width * 0.5;
    const capR = new THREE.Mesh(capGeo, emitterMat);
    capR.position.x = opts.width * 0.5;
    group.add(capL, capR);

    root.add(group);
    hazards.push({
      mesh: group,
      beamMesh,
      baseX: opts.x,
      baseY: opts.y,
      baseZ: opts.z,
      x: opts.x,
      y: opts.y,
      z: opts.z,
      halfWidth: opts.width * 0.5,
      halfHeight: t * 0.65,
      halfDepth: t * 0.65,
      sweepAxis: opts.sweepAxis,
      sweepAmp: opts.sweepAmp,
      sweepSpeed: opts.sweepSpeed,
      sweepPhase: opts.sweepPhase ?? 0,
    });
  }

  // =========================================================================
  // 1. HUGE GIANT KEYBOARD MAP + CHOCOLATE & CANDY WALLS + SPEED BOOSTS
  // =========================================================================
  const baseplateTex = trackTex(createBaseplateTexture(maxAnisotropy));
  baseplateTex.repeat.set(24, 18);
  const baseplateMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: baseplateTex,
      roughness: 0.65,
      metalness: 0.15,
    }),
  );
  // Massive 156 x 116 Start Baseplate Map extending deep downward (eliminates all gaps underneath!)
  const hubBaseplate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(156, 12.0, 116)), baseplateMat);
  hubBaseplate.position.set(0, -6.0, 8);
  hubBaseplate.receiveShadow = true;
  root.add(hubBaseplate);

  // Sleek dark keyboard chassis tray spanning the full interior baseplate (134 x 96 at z: 8)
  const deckSlabMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.45,
      metalness: 0.5,
    }),
  );
  const deckRim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(134, 3.2, 96)), deckSlabMat);
  deckRim.position.set(0, -0.9, 8);
  deckRim.receiveShadow = true;
  root.add(deckRim);

  // Full-Baseplate Uniform Sculpted 3D Keycap Grid (covers the ENTIRE deck including under treadmills & walls!)
  const KEY_STEP_X = 4.8;
  const KEY_STEP_Z = 4.75;
  const KEY_COL_START = -57.6; // 25 cols (-57.6..+57.6), col 12 is x=0
  const KEY_COL_COUNT = 25;
  const KEY_ROW_START = -29.25; // 17 rows (-29.25..+46.75)
  const KEY_ROW_COUNT = 17;

  const capTopHalf = 1.68;
  const capBotHalf = 2.22;
  const capHeight = 0.68;
  const keyFrustumGeo = trackGeo(
    new THREE.CylinderGeometry(
      capTopHalf * Math.SQRT2,
      capBotHalf * Math.SQRT2,
      capHeight,
      4,
      1,
      false,
      Math.PI / 4,
    ),
  );
  // Remap top cap UVs to upright planar coordinates so legends stay crisp and square
  {
    const posAttr = keyFrustumGeo.attributes.position;
    const normAttr = keyFrustumGeo.attributes.normal;
    const uvAttr = keyFrustumGeo.attributes.uv;
    for (let i = 0; i < posAttr.count; i++) {
      if (normAttr.getY(i) > 0.9 && posAttr.getY(i) > 0) {
        const u = 0.5 + posAttr.getX(i) / (2 * capTopHalf);
        const v = 0.5 - posAttr.getZ(i) / (2 * capTopHalf);
        uvAttr.setXY(i, u, v);
      }
    }
    uvAttr.needsUpdate = true;
  }

  interface HubKeySpec {
    x: number;
    z: number;
    label: string;
    color: string;
  }
  const hubKeySpecs: HubKeySpec[] = [];

  // Straight exit extension through front gateway opening (z = -34.0, |x| <= 5.0)
  [-4.8, 0, 4.8].forEach((kx, cIdx) => {
    hubKeySpecs.push({
      x: kx,
      z: -34.0,
      label: ['G', 'O', '!'][cIdx],
      color: kx === 0 ? '#0ea5e9' : '#22d3ee',
    });
  });

  for (let r = 0; r < KEY_ROW_COUNT; r++) {
    const kz = KEY_ROW_START + r * KEY_STEP_Z;
    for (let c = 0; c < KEY_COL_COUNT; c++) {
      const kx = KEY_COL_START + c * KEY_STEP_X;

      const isAisle = Math.abs(kx) <= 5.0 && kz <= 15.0;
      const color = isAisle
        ? c === 12
          ? '#0ea5e9'
          : '#06b6d4'
        : KEY_COLORS[(r * 3 + c) % KEY_COLORS.length];
      const legend = isAisle
        ? c === 12
          ? 'W'
          : ['A', 'S', 'D', '↑', 'GO'][(r + c) % 5]
        : HUB_KEY_LEGENDS[(r * 7 + c) % HUB_KEY_LEGENDS.length];

      hubKeySpecs.push({ x: kx, z: kz, label: legend, color });
    }
  }

  // Batched switch housings + neon underglow collars underneath every 3D hub key (2 draw calls total!)
  const hubHousingGeo = trackGeo(new THREE.BoxGeometry(4.56, 0.36, 4.56));
  const hubCollarGeo = trackGeo(new THREE.BoxGeometry(4.66, 0.14, 4.66));
  const hubCollarMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.25,
      metalness: 0.2,
    }),
  );

  const hubHousingInst = new THREE.InstancedMesh(hubHousingGeo, housingMat, hubKeySpecs.length);
  hubHousingInst.receiveShadow = true;
  const hubCollarInst = new THREE.InstancedMesh(hubCollarGeo, hubCollarMat, hubKeySpecs.length);

  const dummyMatrix = new THREE.Matrix4();
  const tmpColor = new THREE.Color();
  const topMatCache = new Map<string, THREE.MeshStandardMaterial>();

  const getTopKeyMat = (label: string, color: string) => {
    const key = `${label}|${color}`;
    let mat = topMatCache.get(key);
    if (!mat) {
      const tex = getKeycapTexture(label, color, '#ffffff', maxAnisotropy, 'normal', 1);
      mat = trackMat(
        new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.24,
          metalness: 0.08,
        }),
      );
      topMatCache.set(key, mat);
    }
    return mat;
  };

  hubKeySpecs.forEach((spec, idx) => {
    dummyMatrix.makeTranslation(spec.x, 0.56, spec.z);
    hubHousingInst.setMatrixAt(idx, dummyMatrix);

    dummyMatrix.makeTranslation(spec.x, 0.72, spec.z);
    hubCollarInst.setMatrixAt(idx, dummyMatrix);
    tmpColor.set(spec.color);
    hubCollarInst.setColorAt(idx, tmpColor);

    const group = new THREE.Group();
    group.position.set(spec.x, 1.0 - capHeight * 0.5, spec.z);

    const sideMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: spec.color,
        emissive: spec.color,
        emissiveIntensity: 0.45,
        roughness: 0.34,
        metalness: 0.14,
      }),
    );
    const topMat = getTopKeyMat(spec.label, spec.color);
    const capMesh = new THREE.Mesh(keyFrustumGeo, [sideMat, topMat, sideMat]);
    capMesh.castShadow = true;
    capMesh.receiveShadow = true;
    group.add(capMesh);
    root.add(group);

    platforms.push({
      id: `key_${idCounter++}`,
      label: spec.label,
      mesh: group,
      ledMat: sideMat,
      capMat: sideMat,
      baseX: spec.x,
      baseY: 1.0,
      baseZ: spec.z,
      x: spec.x,
      y: 1.0,
      z: spec.z,
      prevX: spec.x,
      prevY: 1.0,
      prevZ: spec.z,
      width: 4.55,
      height: capHeight,
      depth: 4.55,
      kind: 'normal',
      isSolid: true,
      pressOffset: 0,
    });
  });

  hubHousingInst.instanceMatrix.needsUpdate = true;
  hubCollarInst.instanceMatrix.needsUpdate = true;
  if (hubCollarInst.instanceColor) hubCollarInst.instanceColor.needsUpdate = true;
  root.add(hubHousingInst, hubCollarInst);

  // BIGGER & TALLER Chocolate & Candy Outer Perimeter Walls + FULL UPPER COVERING WALL & ROOF!
  // (Interior walls behind the treadmills have been completely removed for an open grand hall.)
  const HUB_WALL_H = 22.0;
  // Left & Right outer walls (tall double-stacked chocolate & candy walls)
  addCandyChocoWall({ x: -58.6, baseY: 1.0, z: 8.75, w: 5.4, h: HUB_WALL_H, d: 84.0, style: 'chocolate' });
  addCandyChocoWall({ x: 58.6, baseY: 1.0, z: 8.75, w: 5.4, h: HUB_WALL_H, d: 84.0, style: 'candy' });
  // Back wall
  addCandyChocoWall({ x: 0, baseY: 1.0, z: 47.75, w: 123.0, h: HUB_WALL_H, d: 5.4, style: 'candy' });
  // Front gateway walls with a wide STRAIGHT PATH EXIT right down the center (x = -14.5..14.5)!
  addCandyChocoWall({ x: -37.5, baseY: 1.0, z: -29.8, w: 48.0, h: HUB_WALL_H, d: 5.4, style: 'chocolate' });
  addCandyChocoWall({ x: 37.5, baseY: 1.0, z: -29.8, w: 48.0, h: HUB_WALL_H, d: 5.4, style: 'candy' });
  // Overhead Front Lintel Wall bridging flush from the exit portal up to the hub roof cover (y = 15..31.8)
  addCandyChocoWall({
    x: 0,
    baseY: 15.0,
    z: -29.8,
    w: 30.0,
    h: 16.8,
    d: 5.8,
    style: 'candy',
    skipUpperStack: true,
  });

  // FULL TOP COVERING ROOF / UPPER WALL DECK sealing the entire hub from wall to wall!
  const hubCoverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b1d5e,
      roughness: 0.45,
      metalness: 0.2,
      emissive: 0x1e1b4b,
      emissiveIntensity: 0.28,
    }),
  );
  const hubCoverSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(126.0, 2.2, 85.0)), hubCoverMat);
  hubCoverSlab.position.set(0, 31.8, 8.75);
  hubCoverSlab.receiveShadow = true;
  root.add(hubCoverSlab);
  const hubCoverTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(128.0, 0.7, 87.0)), icingCapMat);
  hubCoverTrim.position.set(0, 33.1, 8.75);
  root.add(hubCoverTrim);

  // Subtle ceiling light panels underneath the hub cover so the open treadmill arena glows brightly!
  const skylightPanelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x7dd3fc,
      emissiveIntensity: 1.15,
      roughness: 0.15,
    }),
  );
  for (let lx = -38; lx <= 38; lx += 38) {
    for (let lz = -10; lz <= 32; lz += 21) {
      const panel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(22.0, 0.35, 10.0)), skylightPanelMat);
      panel.position.set(lx, 30.55, lz);
      root.add(panel);
    }
  }

  // Hub Speed Collectibles neatly placed around open keyboard wings (zero floating collectibles!)
  addSpeedCollectible({ x: -41, y: 2.6, z: 30, kind: 'candyOrb', bonusMult: 5 });
  addSpeedCollectible({ x: 40, y: 2.6, z: 30, kind: 'chocoBar', bonusMult: 5 });
  addSpeedCollectible({ x: -24, y: 2.6, z: 41.5, kind: 'speedCrystal', bonusMult: 8 });
  addSpeedCollectible({ x: 24, y: 2.6, z: 41.5, kind: 'speedCrystal', bonusMult: 8 });
  addSpeedCollectible({ x: -44, y: 2.6, z: 20, kind: 'candyOrb', bonusMult: 12 });
  addSpeedCollectible({ x: 44, y: 2.6, z: 20, kind: 'chocoBar', bonusMult: 12 });
  addSpeedCollectible({ x: -34, y: 2.6, z: -8, kind: 'speedCrystal', bonusMult: 6 });
  addSpeedCollectible({ x: 34, y: 2.6, z: -8, kind: 'candyOrb', bonusMult: 6 });

  // =========================================================================
  // SPEED TREADMILLS IN THE HUB (SITTING DIRECTLY ON 3D KEYS!)
  // =========================================================================
  const addTreadmill = (opts: {
    id: string;
    name: string;
    x: number;
    z: number;
    multiplier: number;
    flatSpeedGain?: number;
    gemCost: number;
    color: string;
    title: string;
    subtitle: string;
    theme?: 'normal' | 'gold' | 'candy' | 'admin' | 'adminAbuse';
    active?: boolean;
  }) => {
    const w = opts.theme === 'adminAbuse' ? 6.2 : 5.0;
    const d = opts.theme === 'adminAbuse' ? 10.4 : 9.0;
    const topY = 0.9;
    const group = new THREE.Group();
    group.position.set(opts.x, 1.0, opts.z);
    group.visible = opts.active ?? true;

    // Metallic treadmill chassis base (styled by equipped TreadmillSkin!)
    const skinBodyMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: skinCfg.id === 'default' ? 0x0f172a : skinCfg.primaryColor,
        roughness: 0.5,
        metalness: 0.35,
      }),
    );
    const baseMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w + 0.8, topY, d + 0.8)),
      opts.theme === 'candy' ? candyWallMat : treadmillSkin === 'default' ? housingMat : skinBodyMat,
    );
    baseMesh.position.y = topY * 0.5;
    baseMesh.receiveShadow = true;
    baseMesh.castShadow = true;
    group.add(baseMesh);

    // Animated scrolling belt
    const beltColor = opts.theme === 'normal' && treadmillSkin !== 'default' ? skinCfg.accentColor : opts.color;
    const beltTex = trackTex(createTreadmillBeltTexture(beltColor, maxAnisotropy));
    const beltMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: beltTex,
        emissive: beltColor,
        emissiveIntensity: opts.theme === 'admin' ? 0.45 : 0.28,
        roughness: 0.35,
      }),
    );
    const beltMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w - 0.3, 0.14, d - 0.3)), beltMat);
    beltMesh.position.y = topY + 0.02;
    beltMesh.receiveShadow = true;
    group.add(beltMesh);

    // Neon / Themed side rails + front speed console
    const railHex = opts.theme === 'normal' && treadmillSkin !== 'default' ? skinCfg.accentColor : opts.color;
    const railMat =
      opts.theme === 'candy'
        ? candyWallMat
        : trackMat(
            new THREE.MeshStandardMaterial({
              color: railHex,
              emissive: railHex,
              emissiveIntensity: opts.theme === 'admin' ? 1.3 : 0.95,
              roughness: 0.2,
              metalness: opts.theme === 'gold' ? 0.75 : 0.2,
            }),
          );
    const railGeo = trackGeo(new THREE.BoxGeometry(0.32, 1.15, d + 0.2));
    const railL = new THREE.Mesh(railGeo, railMat);
    railL.position.set(-w * 0.5 - 0.15, topY + 0.55, 0);
    const railR = new THREE.Mesh(railGeo, railMat);
    railR.position.set(w * 0.5 + 0.15, topY + 0.55, 0);

    const postGeo = trackGeo(new THREE.BoxGeometry(0.32, 2.3, 0.32));
    const postL = new THREE.Mesh(postGeo, housingMat);
    postL.position.set(-w * 0.5, topY + 1.15, -d * 0.45);
    const postR = new THREE.Mesh(postGeo, housingMat);
    postR.position.set(w * 0.5, topY + 1.15, -d * 0.45);

    const signTex = trackTex(createSignTexture(opts.title, opts.subtitle, '#0f172a', beltColor, maxAnisotropy));
    const signMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissive: 0xffffff,
        emissiveMap: signTex,
        emissiveIntensity: 0.45,
        roughness: 0.3,
      }),
    );
    const consoleMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.6, 2.1, 0.4)), signMat);
    consoleMesh.position.set(0, topY + 2.9, -d * 0.45);

    if (opts.theme === 'admin' || opts.theme === 'adminAbuse') {
      const crownMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: opts.theme === 'adminAbuse' ? 0xf43f5e : 0xfacc15,
          emissive: opts.theme === 'adminAbuse' ? 0xef4444 : 0xf59e0b,
          emissiveIntensity: 1.25,
          roughness: 0.2,
          metalness: 0.8,
        }),
      );
      const adminRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.15, 0.14, 10, 24)), crownMat);
      adminRing.position.set(0, topY + 4.85, -d * 0.45);
      group.add(adminRing);
      animatedDecor.push({ mesh: adminRing, speed: 2.2, axis: 'y' });
    }

    // Glowing front step-on bevel plate & side accent trim
    const entryStep = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w - 0.6, 0.56, 1.1)), railMat);
    entryStep.position.set(0, 0.56, d * 0.5 + 0.55);
    entryStep.receiveShadow = true;

    const rimTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 1.05, 0.18, d + 1.05)), railMat);
    rimTrim.position.set(0, 0.28, 0);

    group.add(railL, railR, postL, postR, consoleMesh, entryStep, rimTrim);
    root.add(group);

    treadmills.push({
      id: opts.id,
      name: opts.name,
      x: opts.x,
      y: 1.0 + topY + 0.08,
      z: opts.z,
      width: w,
      depth: d,
      multiplier: opts.multiplier,
      flatSpeedGain: opts.flatSpeedGain,
      gemCost: opts.gemCost,
      beltTex,
      mesh: group,
      active: opts.active ?? true,
    });
  };

  addTreadmill({
    id: 'treadmill_1x',
    name: '1x Treadmill',
    x: -19.5,
    z: 27.5,
    multiplier: 1,
    gemCost: 0,
    color: '#22d3ee',
    title: '1x TREADMILL',
    subtitle: 'FREE · GRIND SPEED',
    theme: 'normal',
  });
  addTreadmill({
    id: 'treadmill_3x',
    name: 'Gold Treadmill',
    x: -6.5,
    z: 27.5,
    multiplier: 3,
    gemCost: 45,
    color: '#facc15',
    title: 'GOLD TREADMILL',
    subtitle: '3x SPEED · 45 GEMS',
    theme: 'gold',
  });
  addTreadmill({
    id: 'treadmill_25x',
    name: 'Candy Treadmill',
    x: 6.5,
    z: 27.5,
    multiplier: 25,
    gemCost: 850,
    color: '#f472b6',
    title: 'CANDY TREADMILL',
    subtitle: '25x SPEED · 850 GEMS',
    theme: 'candy',
  });
  addTreadmill({
    id: 'treadmill_1000m',
    name: 'Admin Treadmill',
    x: 19.5,
    z: 27.5,
    multiplier: 1_000_000_000,
    gemCost: 1_000_000,
    color: '#a855f7',
    title: 'ADMIN TREADMILL',
    subtitle: '1000Mx SPEED · 1M GEMS',
    theme: 'admin',
  });
  addTreadmill({
    id: 'treadmill_admin_abuse',
    name: 'Admin Abuse Treadmill',
    x: -16.5,
    z: 14.0,
    multiplier: 1,
    flatSpeedGain: 2_000_000,
    gemCost: 0,
    color: '#ef4444',
    title: 'ADMIN ABUSE TREADMILL',
    subtitle: '2,000,000 SPEED · ADMIN SPAWNED',
    theme: 'adminAbuse',
    active: false,
  });

  // Numbered 1-8 Green Keypad Treadmills (from +1/step up to +500/step) along Left & Right Wings!
  const padTiers = TREADMILL_TIERS.filter((t) => t.padNumber !== undefined);
  padTiers.forEach((tier, idx) => {
    const isLeft = idx < 4;
    const localIdx = idx % 4;
    const px = isLeft ? -44.0 + localIdx * 7.2 : 22.4 + localIdx * 7.2;
    const pz = -12.0;
    addTreadmill({
      id: tier.id,
      name: tier.name,
      x: px,
      z: pz,
      multiplier: tier.multiplier,
      gemCost: tier.gemCost,
      color: tier.color,
      title: `PAD #${tier.padNumber} (${tier.multiplierLabel})`,
      subtitle: tier.gemCost === 0 ? 'FREE · STEP TO GRIND' : `${tier.gemCost} 💎 OR ${tier.winReq ?? 0} WINS`,
      theme: 'normal',
    });
  });

  // =========================================================================
  // 3D PET EGG HATCHERY STAND IN THE HUB (Step on pad to open Pet Shop)
  // =========================================================================
  {
    const petX = 30;
    const petZ = 8;
    const petGroup = new THREE.Group();
    petGroup.position.set(petX, 1.0, petZ);

    const padBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(4.2, 4.6, 0.45, 24)),
      housingMat,
    );
    padBase.position.y = 0.22;
    padBase.receiveShadow = true;
    petGroup.add(padBase);

    const padRingMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 1.0,
        roughness: 0.2,
      }),
    );
    const padRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(3.8, 0.16, 10, 32)),
      padRingMat,
    );
    padRing.rotation.x = Math.PI / 2;
    padRing.position.y = 0.48;
    petGroup.add(padRing);

    const eggColors = ['#22d3ee', '#f472b6', '#34d399'];
    const eggGeo = trackGeo(new THREE.SphereGeometry(0.75, 16, 14));
    eggGeo.scale(1, 1.32, 1);
    const pedGeo = trackGeo(new THREE.CylinderGeometry(0.7, 0.85, 0.9, 14));

    eggColors.forEach((hex, idx) => {
      const ex = (idx - 1) * 2.3;
      const ez = -2.2 + Math.abs(idx - 1) * 0.4;
      const ped = new THREE.Mesh(pedGeo, housingMat);
      ped.position.set(ex, 0.85, ez);
      ped.castShadow = true;
      petGroup.add(ped);

      const eggMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: 0.35,
          roughness: 0.22,
          metalness: 0.18,
        }),
      );
      const eggMesh = new THREE.Mesh(eggGeo, eggMat);
      eggMesh.position.set(ex, 2.35, ez);
      eggMesh.castShadow = true;
      petGroup.add(eggMesh);
      animatedDecor.push({
        mesh: eggMesh,
        speed: 1.3 + idx * 0.2,
        axis: 'y',
        bobAmp: 0.28,
        baseY: 2.35,
      });
    });

    const petSignTex = trackTex(
      createSignTexture('PET SHOP', 'HATCH EGGS · WIN BOOST', '#0f172a', '#38bdf8', maxAnisotropy),
    );
    const petSignMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: petSignTex,
        emissive: 0xffffff,
        emissiveMap: petSignTex,
        emissiveIntensity: 0.45,
        roughness: 0.3,
      }),
    );
    const petSignMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.2, 2.4, 0.4)), petSignMat);
    petSignMesh.position.set(0, 5.1, -2.5);
    petGroup.add(petSignMesh);

    const postGeo = trackGeo(new THREE.BoxGeometry(0.32, 4.4, 0.32));
    const postL = new THREE.Mesh(postGeo, housingMat);
    postL.position.set(-3.2, 2.4, -2.5);
    const postR = new THREE.Mesh(postGeo, housingMat);
    postR.position.set(3.2, 2.4, -2.5);
    petGroup.add(postL, postR);

    root.add(petGroup);
    hubPads.push({
      id: 'hub_pet_shop',
      x: petX,
      z: petZ,
      radius: 4.3,
      modal: 'pets',
    });
  }

  // STRAIGHT PATH EXIT CORRIDOR WALLS (wider entrance matching the wider 16-stage track!)
  addCandyChocoWall({ x: -13.5, baseY: 1.0, z: -22.5, w: 3.4, h: 12.2, d: 21, style: 'candy' });
  addCandyChocoWall({ x: 13.5, baseY: 1.0, z: -22.5, w: 3.4, h: 12.2, d: 21, style: 'chocolate' });

  // Overhead "+1 KEYBOARD ESCAPE" Straight Track Portal Arch
  const gateTex = trackTex(
    createSignTexture(
      `STAGE ${stageNumber} →`,
      stageNumber >= 9 ? 'VERY HARD OBBY' : 'EASY KEYBOARD OBBY',
      '#0f172a',
      stageNumber >= 9 ? '#fb7185' : '#22d3ee',
      maxAnisotropy,
    ),
  );
  const gateSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: gateTex,
      emissive: 0xffffff,
      emissiveMap: gateTex,
      emissiveIntensity: 0.45,
      roughness: 0.3,
    }),
  );
  const gatePillarMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0284c7,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    }),
  );
  const gPillarL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.2, 10.5, 1.2)), gatePillarMat);
  gPillarL.position.set(-7.5, 5.25, -31.5);
  const gPillarR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.2, 10.5, 1.2)), gatePillarMat);
  gPillarR.position.set(7.5, 5.25, -31.5);
  const gBoard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16.2, 5.0, 1.0)), gateSignMat);
  gBoard.position.set(0, 10.2, -31.5);
  root.add(gPillarL, gPillarR, gBoard);

  // Straight Escape Portal Archway clear of stray hub menu pads & gems

  // =========================================================================
  // 2. CONTINUOUS 16-STAGE CONNECTED MECHANICAL KEYCAP OBBY + ATTACHED WALLS
  // =========================================================================
  const worldDiff = worldId === 'world1' ? 1.0 : worldId === 'world2' ? 1.18 : 1.36;

  let cursorZ = -34.0;
  let cursorY = 1.0;
  const stepZ = (dist: number) => {
    cursorZ -= dist;
  };

  // Shared materials for Inter-Stage Dual Finish Gates & Trophies
  const pillarMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    }),
  );
  const continuePillarMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    }),
  );
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xfacc15,
      emissiveIntensity: 1.1,
      roughness: 0.22,
      metalness: 0.72,
    }),
  );
  const bannerTex = trackTex(createFinishBannerTexture(maxAnisotropy));
  const bannerMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: bannerTex,
      emissive: 0xffffff,
      emissiveMap: bannerTex,
      emissiveIntensity: 0.55,
      roughness: 0.3,
    }),
  );
  const winSignTex = trackTex(
    createSignTexture('CLAIM WIN 🏆', 'BANK WINS & HUB', '#451a03', '#facc15', maxAnisotropy),
  );
  const winSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: winSignTex,
      emissive: 0xffffff,
      emissiveMap: winSignTex,
      emissiveIntensity: 0.5,
      roughness: 0.3,
    }),
  );

  // Shared trophy & pillar geometries across 16 stage gates
  const claimPillarGeo = trackGeo(new THREE.BoxGeometry(0.9, 9.2, 0.9));
  const claimBoardGeo = trackGeo(new THREE.BoxGeometry(9.4, 3.2, 0.85));
  const trophyBaseGeo = trackGeo(new THREE.CylinderGeometry(0.95, 1.2, 0.7, 12));
  const trophyStemGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.48, 1.1, 10));
  const trophyCupGeo = trackGeo(new THREE.CylinderGeometry(1.35, 0.75, 1.5, 14));
  const trophyHaloGeo = trackGeo(new THREE.TorusGeometry(2.15, 0.16, 10, 24));
  const gatePillarTallGeo = trackGeo(new THREE.BoxGeometry(1.3, 11.4, 1.3));
  const gateTopFrameGeo = trackGeo(new THREE.BoxGeometry(15.6, 4.1, 1.3));
  const gateBannerGeo = trackGeo(new THREE.PlaneGeometry(14.4, 3.5));
  const gateContSignGeo = trackGeo(new THREE.BoxGeometry(13.2, 2.8, 0.75));
  const wallSupportRailGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));

  // Attaches Chocolate (left) & Candy (right) walls FLUSH against a bridge/deck so there is 0 air gap!
  const attachBridgeWalls = (cx: number, cy: number, cz: number, totalPlatW: number, h: number, totalPlatD: number, extraH = 5.4) => {
    const wallW = 2.6;
    const wallH = h + extraH;
    const baseY = cy - h + 0.05;
    const offset = totalPlatW * 0.5 + wallW * 0.5 - 0.35;
    addCandyChocoWall({ x: cx - offset, baseY, z: cz, w: wallW, h: wallH, d: totalPlatD + 0.8, style: 'chocolate' });
    addCandyChocoWall({ x: cx + offset, baseY, z: cz, w: wallW, h: wallH, d: totalPlatD + 0.8, style: 'candy' });
  };

  // Attaches continuous side Chocolate & Candy walls along a stepping/moving/laser section,
  // anchored on solid dark keyboard plinth rails + under-wall keycaps so NO wall floats!
  const attachCorridorSectionWalls = (zStart: number, zEnd: number, yBase: number, innerHalfW: number, wallH = 6.8) => {
    const zCenter = (zStart + zEnd) * 0.5;
    const lengthZ = Math.abs(zStart - zEnd) + 0.9;
    const wallW = 2.6;
    const wallOffset = innerHalfW + wallW * 0.5 - 0.2;
    const plinthBaseY = yBase - 2.3;

    // Continuous dark keyboard chassis foundation rails directly beneath the left & right attached walls
    const railL = new THREE.Mesh(wallSupportRailGeo, housingMat);
    railL.scale.set(wallW + 0.6, 2.1, lengthZ + 0.4);
    railL.position.set(-wallOffset, yBase - 1.35, zCenter);
    railL.receiveShadow = true;
    const railR = new THREE.Mesh(wallSupportRailGeo, housingMat);
    railR.scale.set(wallW + 0.6, 2.1, lengthZ + 0.4);
    railR.position.set(wallOffset, yBase - 1.35, zCenter);
    railR.receiveShadow = true;
    root.add(railL, railR);

    // Decorative grounded 3D keycap plinths spaced cleanly along the outer wall rails
    const stepCount = Math.max(2, Math.round(lengthZ / 10));
    for (let k = 0; k < stepCount; k++) {
      const kz = zStart - ((k + 0.5) / stepCount) * Math.abs(zStart - zEnd);
      const colL = KEY_COLORS[k % KEY_COLORS.length];
      const colR = KEY_COLORS[(k + 3) % KEY_COLORS.length];
      const plinthL = new THREE.Mesh(unitMechCapGeo, getSharedCapMat(colL, false));
      plinthL.scale.set(wallW + 1.1, 1.35, 3.6);
      plinthL.position.set(-wallOffset, plinthBaseY + 0.5, kz);
      const plinthR = new THREE.Mesh(unitMechCapGeo, getSharedCapMat(colR, false));
      plinthR.scale.set(wallW + 1.1, 1.35, 3.6);
      plinthR.position.set(wallOffset, plinthBaseY + 0.5, kz);
      root.add(plinthL, plinthR);
    }

    addCandyChocoWall({
      x: -wallOffset,
      baseY: yBase - 0.65,
      z: zCenter,
      w: wallW,
      h: wallH,
      d: lengthZ,
      style: 'chocolate',
    });
    addCandyChocoWall({
      x: wallOffset,
      baseY: yBase - 0.65,
      z: zCenter,
      w: wallW,
      h: wallH,
      d: lengthZ,
      style: 'candy',
    });
  };

  // Helper to place a flush keycap deck + immediately attach Chocolate & Candy walls on its sides
  const addWalledBridge = (opts: {
    x?: number;
    y: number;
    z: number;
    w: number;
    d: number;
    label: string;
    color: string;
    wallH?: number;
  }) => {
    const plat = addKeyPlatform({
      x: opts.x ?? 0,
      y: opts.y,
      z: opts.z,
      w: opts.w,
      h: 2.05,
      d: opts.d,
      label: opts.label,
      color: opts.color,
    });
    attachBridgeWalls(opts.x ?? 0, opts.y, opts.z, plat.width / 0.9, 2.05, plat.depth / 0.9, opts.wallH ?? 5.4);
    return plat;
  };

  const stageBounds: Record<number, StageBound> = {};
  const stageGates: StageGateTrigger[] = [];
  let finalFinishZ = -34;

  // Helper to build the Dual Finish Junction at the end of Stage s (1..15) connecting flush into Stage s+1,
  // or the Grand Omega Citadel at the end of Stage 16!
  const buildStageEndJunction = (s: number) => {
    const isFinal = s === 16;
    stepZ(10.5);
    const finishZ = cursorZ;
    if (isFinal) finalFinishZ = finishZ;

    // 1. Center Arrival Keycap Deck
    const centerDeck = addKeyPlatform({
      x: 0,
      y: cursorY,
      z: finishZ,
      w: 15.0,
      h: 2.15,
      d: 9.5,
      label: isFinal ? 'OMEGA!' : `S${s} CLEAR`,
      color: '#0ea5e9',
      accent: '#fde047',
      kind: 'finish',
      stageIndex: s,
    });

    // Attach right wall flush to Arrival Deck (left opens to Claim Wing!)
    const centerRawW = centerDeck.width / 0.9;
    const centerRawD = centerDeck.depth / 0.9;
    addCandyChocoWall({
      x: centerRawW * 0.5 + 1.0,
      baseY: cursorY - 2.1,
      z: finishZ,
      w: 2.6,
      h: 7.4,
      d: centerRawD + 0.8,
      style: 'candy',
    });

    // 2. Left Side Claim Wing (attached seamlessly to Arrival Deck via connector keycap)
    addKeyPlatform({
      x: -11.5,
      y: cursorY,
      z: finishZ,
      w: 9.5,
      h: 2.15,
      d: 9.5,
      label: 'WIN 🏆',
      color: '#f59e0b',
      accent: '#ffffff',
      kind: 'finishClaim',
      stageIndex: s,
    });
    // Left outer & back walls attached to Claim Wing
    addCandyChocoWall({ x: -17.3, baseY: cursorY - 2.1, z: finishZ, w: 2.6, h: 7.4, d: 10.6, style: 'chocolate' });
    addCandyChocoWall({ x: -11.5, baseY: cursorY - 2.1, z: finishZ - 5.8, w: 12.2, h: 7.4, d: 2.4, style: 'candy' });

    const claimGroup = new THREE.Group();
    claimGroup.position.set(-11.5, cursorY, finishZ);
    const cPillarL = new THREE.Mesh(claimPillarGeo, pillarMat);
    cPillarL.position.set(-3.6, 4.6, -3.4);
    const cPillarR = new THREE.Mesh(claimPillarGeo, pillarMat);
    cPillarR.position.set(3.6, 4.6, -3.4);
    const cBoard = new THREE.Mesh(claimBoardGeo, winSignMat);
    cBoard.position.set(0, 9.0, -3.4);

    const trophyGroup = new THREE.Group();
    trophyGroup.position.set(0, 3.6, 0.4);
    const trophyBase = new THREE.Mesh(trophyBaseGeo, goldMat);
    trophyBase.position.y = -1.2;
    const trophyStem = new THREE.Mesh(trophyStemGeo, goldMat);
    trophyStem.position.y = -0.35;
    const trophyCup = new THREE.Mesh(trophyCupGeo, goldMat);
    trophyCup.position.y = 0.8;
    const trophyHalo = new THREE.Mesh(trophyHaloGeo, goldMat);
    trophyHalo.position.y = 0.5;
    trophyGroup.add(trophyBase, trophyStem, trophyCup, trophyHalo);
    claimGroup.add(cPillarL, cPillarR, cBoard, trophyGroup);
    root.add(claimGroup);
    animatedDecor.push({ mesh: trophyGroup, speed: 1.6, axis: 'y', bobAmp: 0.42, baseY: 3.6 });

    // 3. Straight-Ahead Continue / Finale Gate Keycap (flush with Arrival Deck!)
    const gateZ = finishZ - 10.2;
    const gateDeck = addKeyPlatform({
      x: 0,
      y: cursorY,
      z: gateZ,
      w: 15.0,
      h: 2.15,
      d: 10.8,
      label: isFinal ? 'FINAL 🏆' : `S${s + 1} → 2X`,
      color: '#10b981',
      accent: '#fde047',
      kind: isFinal ? 'finishClaim' : 'finishContinue',
      stageIndex: s,
    });
    attachBridgeWalls(0, cursorY, gateZ, gateDeck.width / 0.9, 2.15, gateDeck.depth / 0.9, 5.4);

    const portalGroup = new THREE.Group();
    portalGroup.position.set(0, cursorY, gateZ);
    const contSignTex = trackTex(
      createSignTexture(
        isFinal ? 'STAGE 16 VICTORY!' : `STAGE ${s + 1} → 2X WINS!`,
        isFinal ? 'OMEGA KEYCAP CITADEL CLEARED' : 'KEEP GOING FOR DOUBLE WINS!',
        '#022c22',
        '#34d399',
        maxAnisotropy,
      ),
    );
    const contSignMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: contSignTex,
        emissive: 0xffffff,
        emissiveMap: contSignTex,
        emissiveIntensity: 0.58,
        roughness: 0.3,
      }),
    );

    const pLeft = new THREE.Mesh(gatePillarTallGeo, continuePillarMat);
    pLeft.position.set(-6.6, 5.7, -1.2);
    const pRight = new THREE.Mesh(gatePillarTallGeo, continuePillarMat);
    pRight.position.set(6.6, 5.7, -1.2);
    const pTopFrame = new THREE.Mesh(gateTopFrameGeo, goldMat);
    pTopFrame.position.set(0, 11.4, -1.2);
    const pBannerFront = new THREE.Mesh(gateBannerGeo, bannerMat);
    pBannerFront.position.set(0, 11.4, -0.52);
    const pBannerBack = new THREE.Mesh(gateBannerGeo, bannerMat);
    pBannerBack.rotation.y = Math.PI;
    pBannerBack.position.set(0, 11.4, -1.88);
    const pContSign = new THREE.Mesh(gateContSignGeo, contSignMat);
    pContSign.position.set(0, 7.2, -1.2);
    portalGroup.add(pLeft, pRight, pTopFrame, pBannerFront, pBannerBack, pContSign);
    root.add(portalGroup);

    stageGates.push({
      stageNumber: s,
      gateZ: gateZ - 1.2,
      x: 0,
      halfW: 7.5,
    });

    // Advance cursor flush past the Continue Gate so Stage s+1 starts seamlessly connected!
    cursorZ = gateZ - 5.4;
    return finishZ;
  };

  // =========================================================================
  // FULL-WIDTH CARPETED MECHANICAL KEYCAP CORRIDORS + CANDY/CHOCO PROPS + VIDEO OBSTACLES
  // =========================================================================
  const CORRIDOR_HALF_W = 16.8; // Wide 33.6-unit grand track!
  const CARPET_COLS = [-14.4, -9.6, -4.8, 0, 4.8, 9.6, 14.4];
  const CARPET_PALETTE = ['#f472b6', '#c084fc', '#38bdf8', '#78350f', '#fbbf24', '#ec4899'];
  interface CarpetTile { x: number; y: number; z: number; color: string }
  const carpetTiles: CarpetTile[] = [];

  const slabBaseMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.45 }));
  const giftBoxGeo = trackGeo(new THREE.BoxGeometry(2.6, 2.2, 2.6));
  const giftRibbonGeo = trackGeo(new THREE.BoxGeometry(2.68, 2.26, 0.48));
  const giftRibbonCrossGeo = trackGeo(new THREE.BoxGeometry(0.48, 2.26, 2.68));
  const giftGoldMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.45, roughness: 0.25 }));

  const lollipopStickGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 5.2, 8));
  const lollipopDiscGeo = trackGeo(new THREE.CylinderGeometry(1.75, 1.75, 0.55, 16));
  lollipopDiscGeo.rotateX(Math.PI / 2);
  const lolliStickMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }));
  const lolliSwirlPinkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.35, roughness: 0.25 }));
  const lolliSwirlCyanMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.35, roughness: 0.25 }));

  const candyBallGeo = trackGeo(new THREE.SphereGeometry(1.75, 16, 14));
  const candyBallMatA = trackMat(new THREE.MeshStandardMaterial({ map: candyTex, roughness: 0.25 }));
  const candyBallMatB = trackMat(new THREE.MeshStandardMaterial({ map: chocoTex, roughness: 0.32 }));

  const lavaGeo = trackGeo(new THREE.CylinderGeometry(1.65, 2.1, 1.0, 14));
  const crusherMatA = candyWallMat;
  const crusherMatB = chocoWallMat;

  const addGiftBoxObstacle = (x: number, baseY: number, z: number, colorHex: number) => {
    const g = new THREE.Group();
    g.position.set(x, baseY + 1.1, z);
    const boxMat = trackMat(new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.3 }));
    const box = new THREE.Mesh(giftBoxGeo, boxMat);
    box.castShadow = true;
    const r1 = new THREE.Mesh(giftRibbonGeo, giftGoldMat);
    const r2 = new THREE.Mesh(giftRibbonCrossGeo, giftGoldMat);
    g.add(box, r1, r2);
    root.add(g);
    walls.push({ x, y: baseY + 1.1, z, width: 2.6, height: 2.2, depth: 2.6 });
  };

  const addWallLollipop = (x: number, baseY: number, z: number, pink: boolean) => {
    const g = new THREE.Group();
    g.position.set(x, baseY + 2.6, z);
    const stick = new THREE.Mesh(lollipopStickGeo, lolliStickMat);
    const disc = new THREE.Mesh(lollipopDiscGeo, pink ? lolliSwirlPinkMat : lolliSwirlCyanMat);
    disc.position.y = 2.8;
    g.add(stick, disc);
    root.add(g);
    animatedDecor.push({ mesh: disc, speed: 1.4, axis: 'z' });
  };

  const addRollingBall = (x: number, baseY: number, zStart: number, zEnd: number, speed: number, phase: number, isCandy: boolean) => {
    const mesh = new THREE.Mesh(candyBallGeo, isCandy ? candyBallMatA : candyBallMatB);
    mesh.castShadow = true;
    mesh.position.set(x, baseY + 1.75, zStart);
    root.add(mesh);
    rollingBalls.push({
      mesh,
      x,
      y: baseY + 1.75,
      z: zStart,
      radius: 1.75,
      zStart,
      zEnd,
      baseY,
      speed,
      phase,
    });
  };

  const addTimedBridge = (x: number, y: number, z: number, width: number, depth: number, period: number, phase: number) => {
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        map: chocoTex,
        color: 0xffffff,
        emissive: 0x451a03,
        emissiveIntensity: 0.25,
        roughness: 0.3,
        transparent: true,
        opacity: 1,
      }),
    );
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(width, 0.9, depth)), mat);
    mesh.position.set(x, y - 0.45, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    timedBridges.push({
      mesh,
      mat,
      x,
      y,
      z,
      width,
      depth,
      period,
      phase,
      solidRatio: 0.64,
      isSolid: true,
      remainingSec: period * 0.64,
    });
  };

  const addCrushingWall = (centerX: number, baseY: number, z: number, speed: number, phase: number) => {
    const wallW = 9.5;
    const wallH = 6.2;
    const wallD = 3.2;
    const geo = trackGeo(new THREE.BoxGeometry(wallW, wallH, wallD));
    const meshL = new THREE.Mesh(geo, crusherMatB);
    const meshR = new THREE.Mesh(geo, crusherMatA);
    meshL.castShadow = true;
    meshR.castShadow = true;
    meshL.position.set(centerX - 8.2, baseY + wallH * 0.5, z);
    meshR.position.set(centerX + 8.2, baseY + wallH * 0.5, z);
    root.add(meshL, meshR);
    crushingWalls.push({
      meshL,
      meshR,
      centerX,
      y: baseY,
      z,
      wallW,
      wallH,
      wallD,
      maxGapHalf: 6.4,
      minGapHalf: 0.45,
      speed,
      phase,
      currentGapHalf: 6.4,
    });
  };

  const addLavaGeyser = (x: number, baseY: number, z: number, maxHeight: number, period: number, phase: number) => {
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xef4444,
        emissiveIntensity: 1.5,
        roughness: 0.2,
        transparent: true,
        opacity: 0.92,
      }),
    );
    const mesh = new THREE.Mesh(lavaGeo, mat);
    mesh.position.set(x, baseY + 0.2, z);
    root.add(mesh);
    lavaGeysers.push({
      mesh,
      mat,
      x,
      baseY,
      z,
      radius: 1.75,
      maxHeight,
      period,
      phase,
      currentHeight: 0,
      active: false,
    });
  };

  const addCandyChaser = (x: number, baseY: number, z: number, patrolAmp: number, speed: number, stageNum: number) => {
    const mesh = createCandyGuardMesh();
    mesh.position.set(x, baseY, z);
    root.add(mesh);
    chasers.push({
      mesh,
      homeX: x,
      homeY: baseY,
      homeZ: z,
      x,
      y: baseY,
      z,
      patrolAmp,
      speed,
      chaseRadius: 15.5,
      stageNumber: stageNum,
    });
  };

  // Lays a wide wall-to-wall Mechanical Keycap Carpet Corridor with attached Chocolate & Candy side walls + Lollipops!
  const addCarpetedCorridor = (zStart: number, zEnd: number, topY: number, stageColorOffset: number, withFloor = true) => {
    const len = Math.abs(zStart - zEnd);
    const zCenter = (zStart + zEnd) * 0.5;

    if (withFloor) {
      // Thick solid keyboard chassis slab underneath + deep skirt so NO gap shows below!
      const chassis = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(CORRIDOR_HALF_W * 2 + 4.8, 5.2, len + 2.8)),
        slabBaseMat,
      );
      chassis.position.set(0, topY - 3.1, zCenter);
      chassis.receiveShadow = true;
      root.add(chassis);

      floorSlabs.push({
        x: 0,
        topY,
        zStart: zStart + 1.4,
        zEnd: zEnd - 1.4,
        halfW: CORRIDOR_HALF_W + 1.0,
      });

      const rowCount = Math.max(2, Math.floor(len / 4.6));
      for (let r = 0; r < rowCount; r++) {
        const kz = zStart - 2.2 - (r / Math.max(1, rowCount)) * (len - 2.0);
        for (let c = 0; c < CARPET_COLS.length; c++) {
          const kx = CARPET_COLS[c];
          const colHex = CARPET_PALETTE[(r + c + stageColorOffset) % CARPET_PALETTE.length];
          carpetTiles.push({ x: kx, y: topY, z: kz, color: colHex });
        }
      }
    }

    // Flush tall attached Chocolate & Candy walls on both left & right sides (with upper cap trim!)
    attachCorridorSectionWalls(zStart + 1.2, zEnd - 1.2, topY + 0.15, CORRIDOR_HALF_W, 12.2);

    // Mount giant spinning Lollipops atop the attached Candy/Chocolate walls!
    const propSteps = Math.max(1, Math.floor(len / 18));
    for (let p = 0; p < propSteps; p++) {
      const pz = zStart - (p + 0.5) * (len / propSteps);
      addWallLollipop(-CORRIDOR_HALF_W - 1.1, topY + 15.8, pz, p % 2 === 0);
      addWallLollipop(CORRIDOR_HALF_W + 1.1, topY + 15.8, pz, p % 2 !== 0);
    }
  };

  // =========================================================================
  // BUILD ALL 16 CONNECTED CARPETED STAGES SEAMLESSLY FROM STAGE 1 TO STAGE 16!
  // =========================================================================
  for (let s = 1; s <= 16; s++) {
    const stageStartZ = cursorZ;
    const stageStartY = cursorY;
    const hardFactor = worldDiff * (1.0 + Math.max(0, s - 1) * 0.06);
    const stageEntryZ = cursorZ - 4.5;

    if (s >= 2) {
      stepZ(4.5);
      addWalledBridge({
        x: 0,
        y: cursorY,
        z: cursorZ,
        w: 32.0,
        d: 9.6,
        label: `STAGE ${s}`,
        color: s >= 9 ? '#e11d48' : '#f472b6',
        wallH: 9.2,
      });
      stepZ(4.2);
    }

    const sectionStartZ = cursorZ;
    const stageLen = 46 + Math.min(28, s * 2);
    const sectionEndZ = sectionStartZ - stageLen;

    // Stage 5, 11, 15 include a Timed Disappearing Chocolate Bridge gap inside the corridor; all others are continuous carpeted ground!
    const hasTimedBridgePit = s === 5 || s === 11 || s === 15;

    if (!hasTimedBridgePit) {
      addCarpetedCorridor(sectionStartZ, sectionEndZ, cursorY, s);
    } else {
      const midZ1 = sectionStartZ - 14;
      const midZ2 = sectionStartZ - 34;
      addCarpetedCorridor(sectionStartZ, midZ1, cursorY, s, true);
      // Hazard pit section (walls attached, chocolate bridge disappears on live timer!)
      addCarpetedCorridor(midZ1, midZ2, cursorY, s, false);
      const lavaPit = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(CORRIDOR_HALF_W * 2, 0.5, Math.abs(midZ1 - midZ2))),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 1.1, roughness: 0.25 })),
      );
      lavaPit.position.set(0, cursorY - 3.6, (midZ1 + midZ2) * 0.5);
      root.add(lavaPit);
      addTimedBridge(-4.5, cursorY, (midZ1 + midZ2) * 0.5 + 3.8, 8.2, 8.5, s >= 11 ? 4.4 : 5.6, 0);
      addTimedBridge(4.5, cursorY, (midZ1 + midZ2) * 0.5 - 3.8, 8.2, 8.5, s >= 11 ? 4.4 : 5.6, s >= 11 ? 1.6 : 0.8);
      addCarpetedCorridor(midZ2, sectionEndZ, cursorY, s, true);
    }

    // Stage-Specific Authentic Video Obstacles (Easy -> Hard)
    if (s === 1) {
      // Stage 1: Gift Boxes + Low Chocolate Hurdles + Candy Orbs
      addGiftBoxObstacle(-5.2, cursorY, sectionStartZ - 12, 0xec4899);
      addGiftBoxObstacle(4.8, cursorY, sectionStartZ - 19, 0x38bdf8);
      addGiftBoxObstacle(0, cursorY, sectionStartZ - 28, 0xa855f7);
      addGiftBoxObstacle(-5.5, cursorY, sectionStartZ - 37, 0x22c55e);
      addSpeedCollectible({ x: 0, y: cursorY + 2.2, z: sectionStartZ - 20, kind: 'candyOrb', bonusMult: 5 });
      addSpeedCollectible({ x: 4.5, y: cursorY + 2.2, z: sectionStartZ - 36, kind: 'chocoBar', bonusMult: 6 });
    } else if (s === 2) {
      // Stage 2: Giant Pink Candy Ballerina Guard Chaser + Bounce Keycap
      addCandyChaser(0, cursorY, sectionStartZ - 24, 6.5, 6.5, 2);
      addKeyPlatform({ x: -6.5, y: cursorY + 0.4, z: sectionStartZ - 14, w: 5.5, d: 5.2, label: 'SPACE', color: '#059669', kind: 'bounce' });
      addSpeedCollectible({ x: 6.5, y: cursorY + 2.2, z: sectionStartZ - 32, kind: 'speedCrystal', bonusMult: 7 });
    } else if (s === 3) {
      // Stage 3: Moving Key Hurdles + Candy Hurdles
      addCandyChocoWall({ x: 0, baseY: cursorY, z: sectionStartZ - 14, w: 18, h: 1.5, d: 1.2, style: 'chocolate' });
      addCandyChaser(3.5, cursorY, sectionStartZ - 27, 7.0, 7.2, 3);
      addKeyPlatform({ x: 0, y: cursorY + 0.5, z: sectionStartZ - 38, w: 6.8, d: 5.0, label: 'SHIFT', color: '#a855f7', moveAxis: 'x', moveAmp: 5.2, moveSpeed: 1.25 });
    } else if (s === 4) {
      // Stage 4: Rolling Giant Candy & Chocolate Balls rolling down track!
      addRollingBall(-5.8, cursorY, sectionEndZ + 5, sectionStartZ - 4, 10.5 * hardFactor, 0, true);
      addRollingBall(5.8, cursorY, sectionEndZ + 5, sectionStartZ - 4, 11.2 * hardFactor, 1.8, false);
      addRollingBall(0, cursorY, sectionEndZ + 5, sectionStartZ - 4, 9.8 * hardFactor, 3.1, true);
      addSpeedCollectible({ x: 0, y: cursorY + 2.2, z: sectionStartZ - 24, kind: 'candyOrb', bonusMult: 8 });
    } else if (s === 5) {
      // Stage 5: Disappearing Chocolate Bridges (Timed) + Gift Boxes
      addGiftBoxObstacle(0, cursorY, sectionStartZ - 8, 0xf59e0b);
      addSpeedCollectible({ x: 0, y: cursorY + 2.4, z: sectionEndZ + 7, kind: 'speedCrystal', bonusMult: 9 });
    } else if (s === 6) {
      // Stage 6: Sweeping Laser Wave + Chocolate Hurdles
      addLaserHazard({ x: 0, y: cursorY + 1.0, z: sectionStartZ - 24, width: 31.0, sweepAxis: 'z', sweepAmp: 15.0, sweepSpeed: 1.25 * hardFactor });
      addCandyChocoWall({ x: -7.2, baseY: cursorY, z: sectionStartZ - 14, w: 12.0, h: 1.7, d: 1.2, style: 'candy' });
      addCandyChocoWall({ x: 7.2, baseY: cursorY, z: sectionStartZ - 34, w: 12.0, h: 1.7, d: 1.2, style: 'chocolate' });
    } else if (s === 7) {
      // Stage 7: Crushing Side Pistons (Sliding Candy/Chocolate Walls)
      addCrushingWall(0, cursorY, sectionStartZ - 16, 1.45 * hardFactor, 0);
      addCrushingWall(0, cursorY, sectionStartZ - 34, 1.55 * hardFactor, 1.55);
      addSpeedCollectible({ x: 0, y: cursorY + 2.2, z: sectionStartZ - 25, kind: 'chocoBar', bonusMult: 10 });
    } else if (s === 8) {
      // Stage 8: Erupting Lava Fountains + Rolling Balls
      addLavaGeyser(-5.2, cursorY, sectionStartZ - 16, 7.5, 3.8, 0);
      addLavaGeyser(5.2, cursorY, sectionStartZ - 26, 7.5, 3.8, 1.4);
      addLavaGeyser(0, cursorY, sectionStartZ - 36, 7.5, 3.8, 2.5);
      addRollingBall(0, cursorY, sectionEndZ + 5, sectionStartZ - 5, 11.5 * hardFactor, 0.5, true);
    } else if (s === 9) {
      // Stage 9 (Hard): Laser Matrix + Timed Bridges + Candy Hurdles
      addLaserHazard({ x: 0, y: cursorY + 0.9, z: sectionStartZ - 14, width: 31.0, sweepAxis: 'y', sweepAmp: 1.4, sweepSpeed: 1.8 * hardFactor, sweepPhase: 0 });
      addLaserHazard({ x: 0, y: cursorY + 0.9, z: sectionStartZ - 28, width: 31.0, sweepAxis: 'z', sweepAmp: 6.5, sweepSpeed: 1.65 * hardFactor, sweepPhase: 1.2 });
      addLaserHazard({ x: 0, y: cursorY + 0.9, z: sectionStartZ - 42, width: 31.0, sweepAxis: 'y', sweepAmp: 1.4, sweepSpeed: 1.9 * hardFactor, sweepPhase: 2.1 });
      addCrushingWall(0, cursorY, sectionStartZ - 21, 1.6 * hardFactor, 0.5);
    } else if (s === 10) {
      // Stage 10 (Hard): Candy Chasers + Crushing Pistons + Moving Keys
      addCandyChaser(-5.5, cursorY, sectionStartZ - 20, 9.5, 8.8, 10);
      addCandyChaser(5.5, cursorY, sectionStartZ - 38, 9.5, 9.2, 10);
      addCrushingWall(0, cursorY, sectionStartZ - 29, 1.75 * hardFactor, 0);
      addCrushingWall(0, cursorY, sectionStartZ - 48, 1.85 * hardFactor, 1.7);
    } else if (s === 11) {
      // Stage 11 (Hard): Disappearing Chocolate Bridges + Erupting Magma Fountains
      addLavaGeyser(-5.0, cursorY, sectionStartZ - 8, 8.0, 3.2, 0);
      addLavaGeyser(5.0, cursorY, sectionStartZ - 8, 8.0, 3.2, 1.5);
      addLavaGeyser(0, cursorY, sectionEndZ + 8, 8.0, 3.2, 0.8);
    } else if (s === 12) {
      // Stage 12 (Hard): Firewall Laser Grid + Dual Rolling Candy Balls
      addRollingBall(-6.5, cursorY, sectionEndZ + 4, sectionStartZ - 4, 13.0 * hardFactor, 0, true);
      addRollingBall(6.5, cursorY, sectionEndZ + 4, sectionStartZ - 4, 13.8 * hardFactor, 1.6, false);
      for (let l = 0; l < 3; l++) {
        addLaserHazard({ x: 0, y: cursorY + 0.9, z: sectionStartZ - 14 - l * 15, width: 31.0, sweepAxis: 'y', sweepAmp: 1.45, sweepSpeed: 2.0 * hardFactor, sweepPhase: l * 0.9 });
      }
    } else if (s === 13) {
      // Stage 13 (Very Hard): Magma Fountains + Crushing Walls + Bounce Keys
      addLavaGeyser(-7.0, cursorY, sectionStartZ - 16, 8.5, 3.0, 0);
      addLavaGeyser(7.0, cursorY, sectionStartZ - 26, 8.5, 3.0, 1.1);
      addLavaGeyser(0, cursorY, sectionStartZ - 36, 8.5, 3.0, 2.0);
      addCrushingWall(0, cursorY, sectionStartZ - 46, 2.0 * hardFactor, 0.4);
      addLaserHazard({ x: 0, y: cursorY + 1.0, z: sectionStartZ - 54, width: 31.0, sweepAxis: 'z', sweepAmp: 5.0, sweepSpeed: 2.1 * hardFactor });
    } else if (s === 14) {
      // Stage 14 (Very Hard): Chasers + Rolling Balls + Sweeping Lasers
      addCandyChaser(0, cursorY, sectionStartZ - 22, 10.5, 10.5, 14);
      addRollingBall(-6.5, cursorY, sectionEndZ + 5, sectionStartZ - 4, 14.5 * hardFactor, 0, true);
      addRollingBall(6.5, cursorY, sectionEndZ + 5, sectionStartZ - 4, 15.0 * hardFactor, 1.5, false);
      addLaserHazard({ x: 0, y: cursorY + 0.9, z: sectionStartZ - 38, width: 31.0, sweepAxis: 'y', sweepAmp: 1.4, sweepSpeed: 2.2 * hardFactor });
    } else if (s === 15) {
      // Stage 15 (Very Hard): Timed Disappearing Bridges + Crushing Pistons + Lasers
      addCrushingWall(0, cursorY, sectionStartZ - 8, 2.1 * hardFactor, 0);
      addLaserHazard({ x: 0, y: cursorY + 0.95, z: sectionEndZ + 12, width: 31.0, sweepAxis: 'z', sweepAmp: 6.0, sweepSpeed: 2.25 * hardFactor });
      addCrushingWall(0, cursorY, sectionEndZ + 6, 2.2 * hardFactor, 1.5);
    } else {
      // Stage 16 (EXTREME FINALE): Omega Citadel — Everything Combined!
      addRollingBall(-6.8, cursorY, sectionEndZ + 5, sectionStartZ - 5, 16.0 * hardFactor, 0, true);
      addRollingBall(6.8, cursorY, sectionEndZ + 5, sectionStartZ - 5, 16.5 * hardFactor, 1.4, false);
      addCrushingWall(0, cursorY, sectionStartZ - 20, 2.25 * hardFactor, 0);
      addCandyChaser(0, cursorY, sectionStartZ - 36, 10.5, 11.5, 16);
      addLavaGeyser(-6.5, cursorY, sectionStartZ - 48, 9.0, 2.8, 0.3);
      addLavaGeyser(6.5, cursorY, sectionStartZ - 48, 9.0, 2.8, 1.6);
      addLaserHazard({ x: 0, y: cursorY + 0.95, z: sectionStartZ - 58, width: 31.0, sweepAxis: 'y', sweepAmp: 1.5, sweepSpeed: 2.4 * hardFactor });
    }

    cursorZ = sectionEndZ;

    const stageFinishZ = buildStageEndJunction(s);
    stageBounds[s] = {
      startZ: s === 1 ? -31 : stageStartZ,
      finishZ: stageFinishZ,
      spawnPos: s === 1 ? new THREE.Vector3(0, 1.4, 13.5) : new THREE.Vector3(0, stageStartY + 0.5, stageEntryZ),
    };
  }

  // Batch ALL Carpeted 3D Mechanical Keycaps across all 16 stages into 2 InstancedMeshes (60 FPS!)
  if (carpetTiles.length > 0) {
    const carpetCollarMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.15 }));
    const carpetCapMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.1 }));
    const collarGeo = trackGeo(new THREE.BoxGeometry(4.45, 0.24, 4.35));
    const carpetCollarInst = new THREE.InstancedMesh(collarGeo, carpetCollarMat, carpetTiles.length);
    const carpetCapInst = new THREE.InstancedMesh(keyFrustumGeo, carpetCapMat, carpetTiles.length);
    carpetCapInst.receiveShadow = true;

    const mat4 = new THREE.Matrix4();
    const cTmp = new THREE.Color();
    carpetTiles.forEach((tile, i) => {
      mat4.makeTranslation(tile.x, tile.y - 0.52, tile.z);
      carpetCollarInst.setMatrixAt(i, mat4);
      mat4.makeTranslation(tile.x, tile.y - 0.26, tile.z);
      carpetCapInst.setMatrixAt(i, mat4);
      cTmp.set(tile.color);
      carpetCapInst.setColorAt(i, cTmp);
      carpetCollarInst.setColorAt(i, cTmp);
    });
    carpetCollarInst.instanceMatrix.needsUpdate = true;
    carpetCapInst.instanceMatrix.needsUpdate = true;
    if (carpetCollarInst.instanceColor) carpetCollarInst.instanceColor.needsUpdate = true;
    if (carpetCapInst.instanceColor) carpetCapInst.instanceColor.needsUpdate = true;
    root.add(carpetCollarInst, carpetCapInst);
  }

  // MASSIVE CONTINUOUS DEEP UNDER-MAP FOUNDATION (Hub + ALL 16 Stages)
  // Guarantees ZERO empty gap visible underneath any stage, bridge, or wall!
  const underMapZStart = 76;
  const underMapZEnd = finalFinishZ - 75;
  const underMapLen = Math.abs(underMapZStart - underMapZEnd);
  const underMapTex = trackTex(createBaseplateTexture(maxAnisotropy));
  underMapTex.repeat.set(32, Math.max(24, Math.round(underMapLen / 10)));
  const underMapMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: underMapTex,
      color: 0x334155,
      roughness: 0.72,
      metalness: 0.12,
    }),
  );
  const underMapFloor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(190, 4.0, underMapLen)),
    underMapMat,
  );
  underMapFloor.position.set(0, -6.5, (underMapZStart + underMapZEnd) * 0.5);
  underMapFloor.receiveShadow = true;
  root.add(underMapFloor);

  // Side skirts along the entire 16-stage foundation so edge views are completely solid
  const underSkirtL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(24, 5.6, underMapLen)), slabBaseMat);
  underSkirtL.position.set(-CORRIDOR_HALF_W - 14, -2.8, (underMapZStart + underMapZEnd) * 0.5);
  const underSkirtR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(24, 5.6, underMapLen)), slabBaseMat);
  underSkirtR.position.set(CORRIDOR_HALF_W + 14, -2.8, (underMapZStart + underMapZEnd) * 0.5);
  root.add(underSkirtL, underSkirtR);

  // =========================================================================
  // 4. SUNNY ROBLOX SKY ISLANDS, BLOCKY TREES & CLOUDS ACROSS ALL 16 STAGES
  // =========================================================================
  const rockMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 }));
  const grassMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.75 }));
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 }));
  const leafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 }));
  const cloudMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }));

  const islandRockGeo = trackGeo(new THREE.ConeGeometry(7.5, 10, 6));
  islandRockGeo.rotateX(Math.PI);
  const islandTopGeo = trackGeo(new THREE.CylinderGeometry(7.8, 7.2, 1.6, 6));
  const trunkGeo = trackGeo(new THREE.BoxGeometry(1.0, 3.2, 1.0));
  const leafGeo = trackGeo(new THREE.BoxGeometry(3.4, 2.8, 3.4));

  const totalZSpan = Math.max(240, Math.abs(finalFinishZ - 20));
  const islandCount = 28;
  for (let i = 0; i < islandCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const ix = side * (56 + (i % 4) * 16);
    const iy = 4 + (i % 5) * 6;
    const iz = 15 - (i / Math.max(1, islandCount - 1)) * totalZSpan;

    const island = new THREE.Group();
    island.position.set(ix, iy, iz);
    const rock = new THREE.Mesh(islandRockGeo, rockMat);
    rock.position.y = -5;
    const top = new THREE.Mesh(islandTopGeo, grassMat);
    top.position.y = 0.2;
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.set(0, 2.4, 0);
    const leaves = new THREE.Mesh(leafGeo, leafMat);
    leaves.position.set(0, 4.6, 0);
    island.add(rock, top, trunk, leaves);
    const scale = 0.85 + (i % 3) * 0.28;
    island.scale.setScalar(scale);
    root.add(island);
    animatedDecor.push({ mesh: island, speed: 0.32 + (i % 3) * 0.1, axis: 'y', bobAmp: 0.85, baseY: iy });
  }

  const cloudMainGeo = trackGeo(new THREE.BoxGeometry(9.6, 2.5, 5.2));
  const cloudPuffGeo = trackGeo(new THREE.BoxGeometry(5.2, 3.2, 4.2));
  const cloudTailGeo = trackGeo(new THREE.BoxGeometry(4.4, 2.0, 3.6));
  const cloudCount = 32;
  for (let i = 0; i < cloudCount; i++) {
    const cx = (i % 2 === 0 ? -1 : 1) * (36 + (i % 5) * 16);
    const cy = 28 + (i % 4) * 6;
    const cz = 25 - (i / Math.max(1, cloudCount - 1)) * totalZSpan;
    const cloudGroup = new THREE.Group();
    cloudGroup.position.set(cx, cy, cz);
    const cMain = new THREE.Mesh(cloudMainGeo, cloudMat);
    const cPuff = new THREE.Mesh(cloudPuffGeo, cloudMat);
    cPuff.position.set(-1.1, 1.35, 0);
    const cTail = new THREE.Mesh(cloudTailGeo, cloudMat);
    cTail.position.set(3.2, 0.5, 0.3);
    cloudGroup.add(cMain, cPuff, cTail);
    const cloudScale = 0.9 + (i % 3) * 0.22;
    cloudGroup.scale.setScalar(cloudScale);
    root.add(cloudGroup);
  }

  // Floating Giant Sky Keycaps flanking the entire 16-stage horizon
  const skyKeyLabels = ['+1', 'ESC', 'W', 'SPACE', 'SHIFT', 'WIN', '2X', 'OMEGA'];
  const skyKeyGeo = trackGeo(new THREE.CylinderGeometry(2.6, 3.2, 2.0, 4, 1));
  skyKeyGeo.rotateY(Math.PI / 4);
  for (let i = 0; i < 16; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const sx = side * (46 + (i % 3) * 15);
    const sy = 16 + (i % 4) * 6;
    const sz = -15 - (i / 15) * (totalZSpan - 30);
    const col = KEY_COLORS[(i * 2) % KEY_COLORS.length];
    const kGroup = new THREE.Group();
    kGroup.position.set(sx, sy, sz);
    const kBodyMat = getSharedCapMat(col, false);
    const kCap = new THREE.Mesh(skyKeyGeo, kBodyMat);
    const kTopMat = getSharedTopMat(skyKeyLabels[i % skyKeyLabels.length], col, '#ffffff', 'normal', 1, false);
    const kTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.6, 0.14, 3.6)), kTopMat);
    kTop.position.y = 1.02;
    kGroup.add(kCap, kTop);
    root.add(kGroup);
    animatedDecor.push({ mesh: kGroup, speed: 0.45 + (i % 4) * 0.08, axis: 'y', bobAmp: 1.1, baseY: sy });
  }

  const initialSpawn = stageBounds[stageNumber]?.spawnPos ?? new THREE.Vector3(0, 1.4, 13.5);

  return {
    root,
    platforms,
    floorSlabs,
    walls,
    rollingBalls,
    timedBridges,
    crushingWalls,
    lavaGeysers,
    chasers,
    collectibles,
    hubPads,
    treadmills,
    hazards,
    finishZ: finalFinishZ,
    spawnPos: initialSpawn.clone(),
    stageNumber,
    stageName: stageDef.name,
    stageBounds,
    stageGates,
    animatedDecor,
    disposables: { geometries, materials, textures },
  };
}

export function disposeBuiltWorld(world: BuiltWorld) {
  world.disposables.geometries.forEach((g) => g.dispose());
  world.disposables.materials.forEach((m) => m.dispose());
  world.disposables.textures.forEach((t) => t.dispose());
}
