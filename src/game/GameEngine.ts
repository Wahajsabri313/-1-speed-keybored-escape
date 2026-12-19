import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import {
  AURAS_CATALOG,
  AVATAR_SKINS,
  computeDerivedStats,
  PETS,
  STAGES_PER_WORLD,
  STAGE_DEFINITIONS,
  TRAILS_CATALOG,
  TREADMILL_TIERS,
  WINS_SHOP_ITEMS,
  WORLDS,
  getStageKey,
} from './catalog';
import {
  createDancingCrabRig,
  createPetModel,
  createRivalRunnerMesh,
  createRunnerCharacter,
  type DancingCrabRig,
  type RunnerRig,
} from './models';
import { createRadialShadowTexture } from './textures';
import type {
  AdminEventId,
  AdminWorldState,
  GameScreen,
  HudTelemetry,
  ModalTab,
  PlayerSaveData,
  TreadmillSkinId,
  VictorySummary,
  WorldId,
} from './types';
import { buildWorld, disposeBuiltWorld, type BuiltWorld, type KeyPlatform, type TreadmillZone } from './worldBuilder';

const _v2 = new THREE.Vector3();

interface TrailParticle {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxScale: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudTelemetry) => void;
  onStepProgress: (gain: number, totalSteps: number, worldPos: { x: number; y: number } | null) => void;
  onCheckpoint: (label: string) => void;
  onStageVictory: (summary: VictorySummary) => void;
  onNotification: (msg: string) => void;
  onOpenModal?: (modal: Exclude<ModalTab, null>) => void;
  onLockedTreadmillStep?: (treadmill: TreadmillZone) => void;
  onEventPickup?: (kind: 'taco' | 'gem' | 'trophy') => void;
  onVersusFinish?: (won: boolean, opponentName: string) => void;
}

export class GameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private save: PlayerSaveData;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  private runner: RunnerRig;
  private contactShadow: THREE.Mesh;
  private isOwnerAdmin = false;
  private ownerTagSprite: THREE.Sprite | null = null;
  private ownerTagCanvas: HTMLCanvasElement | null = null;
  private ownerTagCtx: CanvasRenderingContext2D | null = null;
  private ownerTagTex: THREE.CanvasTexture | null = null;
  private lastOwnerTagDrawMs = 0;
  private surfaceBelowY = 0;
  private skyDome!: THREE.Mesh;
  private skyUniforms!: {
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uBottomColor: { value: THREE.Color };
  };
  private world: BuiltWorld;
  private loadedWorldId: WorldId;
  private loadedStageNumber: number;
  private loadedTreadmillSkin: TreadmillSkinId;

  private petModels: { uid: string; petId: string; group: THREE.Group; pos: THREE.Vector3 }[] = [];
  private trailParticles: TrailParticle[] = [];
  private trailGeo = new THREE.BoxGeometry(0.34, 0.34, 0.34);
  private trailSpawnAccum = 0;
  private burstParticles: BurstParticle[] = [];
  private burstGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);

  // Tikfinity & 1v1 Versus state
  private tikfinityTickAccum = 0;
  private rivalMesh: THREE.Group | null = null;
  private versusActive = false;
  private versusFinished = false;
  private versusWon = false;
  private versusOpponentName = '';
  private versusRivalSpeed = 16;
  private versusStartZ = -31;
  private versusFinishZ = -90;
  private versusRivalZ = -31;
  private activeBridgeCountdown: { label: string; remainingSec: number; vanished: boolean } | null = null;

  private screen: GameScreen = 'title';

  // Player physics state
  private px = 0;
  private py = 2;
  private pz = 9.5;
  private vx = 0;
  private vy = 0;
  private vz = 0;
  private playerYaw = Math.PI;
  private onGround = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private airJumpsLeft = 0;
  private squashY = 1;
  private hitCooldown = 0;
  private hubPadCooldown = 0;
  private activePadId: string | null = null;
  private isModalOpen = false;
  private shieldCharges = 1;
  private checkpointPos = new THREE.Vector3(0, 1.4, 9.5);

  // Key step / typing & run state
  private activeKeyId: string | null = null;
  private strideAccum = 0;
  private stridePhase = 0;
  private lastKeyLabel: string | null = null;
  private runTime = 0;
  private stageFinishClaimed = false;
  private clearedGateStages = new Set<number>();
  private autoStepAccum = 0;
  private speedSamples: { t: number; amount: number }[] = [];
  private totalElapsed = 0;
  private treadmillTickAccum = 0;
  private activeTreadmillMult = 0;
  private lockedTreadmillCooldown = 0;
  private continueMult = 1;
  private adminWorldState: AdminWorldState = {
    adminAbuseTreadmillSpawned: false,
    adminAbuseTreadmillScope: 'server',
    adminAbuseTreadmillTargets: ['You'],
    adminAbuseTreadmillBy: 'Admin',
    activeEvent: null,
    winBoostMult: 1,
    winBoostScope: 'server',
    winBoostEndsAt: 0,
    luckBoostMult: 1,
    luckBoostScope: 'server',
    luckBoostEndsAt: 0,
    announcement: null,
    godMode: false,
    superJumpMult: 1,
    playerScale: 1,
    walkSpeedMult: 1,
    autoCatchEvents: false,
  };
  private fallingEventItems: {
    mesh: THREE.Group;
    kind: 'taco' | 'gem' | 'trophy';
    x: number;
    y: number;
    z: number;
    fallSpeed: number;
    spinSpeed: number;
  }[] = [];
  private eventSpawnAccum = 0;
  private tacoMusicAccum = 0;
  private tacoNoteIndex = 0;

  // Crab Rave 3D Dancing Squad & Disco Atmosphere
  private crabRaveActive = false;
  private crabRaveGroup: THREE.Group | null = null;
  private crabRigs: DancingCrabRig[] = [];
  private crabConfettiAccum = 0;
  private lastCrabBeatIndex = -1;
  private crabBeatPulse = 0;
  private shockwaveGeo = new THREE.RingGeometry(0.45, 0.72, 24);
  private shockwaves: ShockwaveRing[] = [];
  private burstMatCache = new Map<number, THREE.MeshBasicMaterial>();
  private trailMatCache = new Map<number, THREE.MeshBasicMaterial>();
  private tmpColor = new THREE.Color();
  private lastSyncedMetaKey = '';
  private lastSyncedPetsKey = '';
  private lastSyncedMuted: boolean | null = null;
  private lastSyncedSoundPack: string | null = null;
  private lastSyncedMusic: boolean | null = null;
  private currentPixelRatio = 1;
  private perfAvgDt = 1 / 60;
  private perfCheckAccum = 0;

  // Shared 3D Admin Event geometries & materials
  private tacoShellGeo = new THREE.CylinderGeometry(0.72, 0.72, 0.14, 14, 1, false, 0, Math.PI);
  private tacoFillingGeo = new THREE.BoxGeometry(1.06, 0.2, 0.28);
  private tacoShellMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.42,
    roughness: 0.35,
    side: THREE.DoubleSide,
  });
  private tacoLettuceMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x16a34a,
    emissiveIntensity: 0.35,
    roughness: 0.45,
  });
  private tacoMeatMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xb91c1c,
    emissiveIntensity: 0.35,
    roughness: 0.4,
  });
  private tacoCheeseMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });
  private eventGemGeo = new THREE.OctahedronGeometry(0.65, 0);
  private eventGemMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    emissive: 0xec4899,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  private eventTrophyGeo = new THREE.CylinderGeometry(0.55, 0.35, 0.85, 10);
  private eventTrophyMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.85,
    roughness: 0.25,
    metalness: 0.7,
  });

  // Camera state
  private camYaw = 0;
  private camPitch = 0.36;
  private camDist = 15.5;
  private camTarget = new THREE.Vector3(0, 3, 9.5);
  private titlePanAngle = 0;

  // Input state
  private heldKeys = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private mobileSprint = false;
  private activeCamPointerId: number | null = null;
  private lastCamX = 0;
  private lastCamY = 0;

  private clock = new THREE.Clock();
  private frameId = 0;
  private hudSyncAccum = 0;
  private disposed = false;

  constructor(container: HTMLElement, initialSave: PlayerSaveData, callbacks: EngineCallbacks) {
    this.container = container;
    this.save = initialSave;
    this.callbacks = callbacks;
    this.loadedWorldId = initialSave.currentWorld;
    this.loadedStageNumber = initialSave.currentStage;
    this.loadedTreadmillSkin = initialSave.equippedTreadmillSkin ?? 'default';
    soundEngine.setMuted(initialSave.muted);
    soundEngine.setSoundPack(initialSave.equippedSoundPack ?? 'creamy');
    soundEngine.setMusicEnabled(Boolean(initialSave.musicEnabled));

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    const isCompactViewport = window.innerWidth < 768;
    this.currentPixelRatio = this.isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio || 1, isCompactViewport ? 1.0 : 1.25);
    this.renderer.setPixelRatio(this.currentPixelRatio);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    this.maxAnisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.25, 650);

    // 3-point daytime Roblox simulator lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x334155, 1.08);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfffbeb, 1.9);
    this.keyLight.position.set(24, 42, 26);
    this.keyLight.castShadow = !this.isSoftwareGl;
    const shadowSize = isCompactViewport ? 512 : 768;
    this.keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    const d = 32;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 110;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 0.72);
    this.rimLight.position.set(-22, 18, -28);
    this.scene.add(this.rimLight);

    // Atmospheric Gradient Sky Dome (world-synced zenith -> horizon -> nadir)
    this.skyUniforms = {
      uTopColor: { value: new THREE.Color(0x0284c7) },
      uHorizonColor: { value: new THREE.Color(0xbae6fd) },
      uBottomColor: { value: new THREE.Color(0x38bdf8) },
    };
    this.skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(550, 20, 12),
      new THREE.ShaderMaterial({
        uniforms: this.skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `
          varying vec3 vWorldDir;
          void main() {
            vWorldDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uTopColor;
          uniform vec3 uHorizonColor;
          uniform vec3 uBottomColor;
          varying vec3 vWorldDir;
          void main() {
            float h = vWorldDir.y;
            vec3 col = mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.58));
            col = mix(col, uBottomColor, clamp(-h * 2.2, 0.0, 1.0));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    );
    this.skyDome.frustumCulled = false;
    this.scene.add(this.skyDome);

    // Build active world & stage
    this.world = buildWorld(
      this.loadedWorldId,
      this.loadedStageNumber,
      this.maxAnisotropy,
      this.loadedTreadmillSkin,
    );
    this.scene.add(this.world.root);
    this.applyWorldAtmosphere(this.loadedWorldId);

    this.checkpointPos.copy(this.world.spawnPos);
    this.px = this.world.spawnPos.x;
    this.py = this.world.spawnPos.y;
    this.pz = this.world.spawnPos.z;
    this.camTarget.set(this.px, this.py + 2.2, this.pz);

    // Runner character + Owner rainbow floating nametag + contact shadow
    this.runner = createRunnerCharacter();
    this.initOwnerNametag();
    this.scene.add(this.runner.root);

    const shadowTex = createRadialShadowTexture();
    this.contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 1.9),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      }),
    );
    this.contactShadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.contactShadow);

    this.syncPets();
    this.syncRunnerEffects();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.clock.start();
    this.startLoop();
  }

  private applyWorldAtmosphere(worldId: WorldId) {
    const cfg = WORLDS[worldId];
    this.scene.background = new THREE.Color(cfg.skyColor);
    this.scene.fog = new THREE.FogExp2(cfg.fogColor, worldId === 'world1' ? 0.0014 : 0.0019);
    this.hemiLight.color.set(worldId === 'world1' ? 0xe0f2fe : cfg.accentColor);
    this.rimLight.color.set(cfg.secondaryColor);
    this.rimLight.intensity = 0.72;

    if (this.skyUniforms) {
      if (worldId === 'world1') {
        this.skyUniforms.uTopColor.value.setHex(0x0369a1);
        this.skyUniforms.uHorizonColor.value.setHex(0xbae6fd);
        this.skyUniforms.uBottomColor.value.setHex(0x38bdf8);
      } else if (worldId === 'world2') {
        this.skyUniforms.uTopColor.value.setHex(0x1e1b4b);
        this.skyUniforms.uHorizonColor.value.setHex(0x6d28d9);
        this.skyUniforms.uBottomColor.value.setHex(0x312e81);
      } else {
        this.skyUniforms.uTopColor.value.setHex(0x450a0a);
        this.skyUniforms.uHorizonColor.value.setHex(0xea580c);
        this.skyUniforms.uBottomColor.value.setHex(0x7c2d12);
      }
    }
  }

  public setScreen(screen: GameScreen) {
    this.screen = screen;
    if (screen === 'playing') {
      this.camYaw = 0;
      this.camPitch = 0.34;
    }
  }

  public setContinueMult(mult: number) {
    this.continueMult = Math.max(1, mult);
    this.emitHud();
  }

  public setAdminWorldState(nextState: AdminWorldState) {
    const wasSpawned = this.adminWorldState.adminAbuseTreadmillSpawned;
    this.adminWorldState = nextState;
    this.syncAdminTreadmillVisibility(!wasSpawned && nextState.adminAbuseTreadmillSpawned);
  }

  public teleportToAdminAbuseTreadmill(forceActivate = true) {
    if (this.versusActive) {
      this.stopVersusMatch();
    }
    if (forceActivate) {
      this.adminWorldState = { ...this.adminWorldState, adminAbuseTreadmillSpawned: true };
      this.syncAdminTreadmillVisibility(true);
    }
    this.px = -16.5;
    this.py = 3.2;
    this.pz = 14.0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.onGround = false;
    this.checkpointPos.set(0, 1.4, 9.5);
    this.camTarget.set(this.px, this.py + 2.2, this.pz);
    this.spawnBurst(this.px, this.py + 0.5, this.pz, 0xef4444, 16, 1.3);
  }

  public forceStageWin() {
    if (!this.stageFinishClaimed) {
      this.completeStageRun('claim');
    }
  }

  private syncAdminTreadmillVisibility(justSpawned = false) {
    for (const t of this.world.treadmills) {
      if (t.id === 'treadmill_admin_abuse') {
        t.active = this.adminWorldState.adminAbuseTreadmillSpawned;
        if (t.mesh) {
          t.mesh.visible = this.adminWorldState.adminAbuseTreadmillSpawned;
        }
        if (justSpawned && this.adminWorldState.adminAbuseTreadmillSpawned) {
          this.spawnBurst(t.x, t.y + 1.2, t.z, 0xef4444, 20, 1.6);
          this.spawnBurst(t.x, t.y + 1.2, t.z, 0xfacc15, 16, 1.4);
        }
      }
    }
  }

  private getActiveEventId(): AdminEventId | null {
    const ev = this.adminWorldState.activeEvent;
    if (!ev || Date.now() >= ev.endsAt) return null;
    return ev.id;
  }

  private getActiveWinMultiplier(): number {
    const fiestaMult = this.getActiveEventId() === 'win_fiesta' ? 2 : 1;
    const customWinMult =
      this.adminWorldState.winBoostMult > 1 && Date.now() < this.adminWorldState.winBoostEndsAt
        ? this.adminWorldState.winBoostMult
        : 1;
    return fiestaMult * customWinMult;
  }

  public setModalOpen(open: boolean) {
    this.isModalOpen = open;
    if (open) {
      this.heldKeys.clear();
      this.vx = 0;
      this.vz = 0;
    } else {
      this.hubPadCooldown = 1.5;
    }
  }

  public updateSave(nextSave: PlayerSaveData) {
    const skinChanged = (nextSave.equippedTreadmillSkin ?? 'default') !== this.loadedTreadmillSkin;
    const worldChanged =
      nextSave.currentWorld !== this.loadedWorldId ||
      nextSave.currentStage !== this.loadedStageNumber ||
      skinChanged;
    this.save = nextSave;

    if (this.lastSyncedMuted !== nextSave.muted) {
      this.lastSyncedMuted = nextSave.muted;
      soundEngine.setMuted(nextSave.muted);
    }
    const nextPack = nextSave.equippedSoundPack ?? 'creamy';
    if (this.lastSyncedSoundPack !== nextPack) {
      this.lastSyncedSoundPack = nextPack;
      soundEngine.setSoundPack(nextPack);
    }
    const nextMusic = Boolean(nextSave.musicEnabled);
    if (this.lastSyncedMusic !== nextMusic) {
      this.lastSyncedMusic = nextMusic;
      soundEngine.setMusicEnabled(nextMusic);
    }

    if (worldChanged) {
      this.loadStage(nextSave.currentWorld, nextSave.currentStage, skinChanged);
    }

    const petsKey = nextSave.ownedPets
      .filter((p) => p.equipped)
      .map((p) => p.uid)
      .join('|');
    if (petsKey !== this.lastSyncedPetsKey) {
      this.lastSyncedPetsKey = petsKey;
      this.syncPets();
    }

    const metaKey = [
      nextSave.equippedEffectId ?? '',
      nextSave.equippedAvatarId ?? '',
      nextSave.equippedAuraId ?? '',
      nextSave.hasToyHammer ? '1' : '0',
      nextSave.equipToyHammer ? '1' : '0',
      (nextSave.activeTikfinityEffects ?? []).join(','),
      (nextSave.winsShopLevels['ability_shield'] ?? 0) > 0 ? '1' : '0',
    ].join('|');
    if (metaKey !== this.lastSyncedMetaKey || worldChanged) {
      this.lastSyncedMetaKey = metaKey;
      this.syncRunnerEffects();
    }
  }

  public startVersusMatch(opponentName: string, opponentMoveSpeed: number) {
    this.stopVersusMatch();
    const s1 = this.world.stageBounds[1];
    const startZ = s1 ? s1.startZ : -31;
    const finishZ = s1 ? s1.finishZ : -88;
    this.versusActive = true;
    this.versusFinished = false;
    this.versusWon = false;
    this.versusOpponentName = opponentName;
    this.versusRivalSpeed = opponentMoveSpeed;
    this.versusStartZ = startZ;
    this.versusFinishZ = finishZ;
    this.versusRivalZ = startZ;

    this.px = -3.2;
    this.py = 1.6;
    this.pz = startZ;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.checkpointPos.set(0, 1.4, startZ + 4);

    if (!this.rivalMesh) {
      this.rivalMesh = createRivalRunnerMesh();
      this.scene.add(this.rivalMesh);
    }
    this.rivalMesh.visible = true;
    this.rivalMesh.position.set(3.2, 1.0, startZ);
    this.rivalMesh.rotation.y = Math.PI;
    this.emitHud();
  }

  public stopVersusMatch() {
    this.versusActive = false;
    this.versusFinished = false;
    if (this.rivalMesh) {
      this.rivalMesh.visible = false;
    }
  }

  public loadStage(worldId: WorldId, stageNumber: number, forceRebuild = false) {
    const nextSkin = this.save.equippedTreadmillSkin ?? 'default';
    const worldChanged = worldId !== this.loadedWorldId || forceRebuild || nextSkin !== this.loadedTreadmillSkin;
    if (worldChanged) {
      disposeBuiltWorld(this.world);
      this.scene.remove(this.world.root);
      this.loadedWorldId = worldId;
      this.loadedTreadmillSkin = nextSkin;
      this.world = buildWorld(worldId, stageNumber, this.maxAnisotropy, nextSkin);
      this.scene.add(this.world.root);
      this.applyWorldAtmosphere(worldId);
    }

    this.loadedStageNumber = stageNumber;
    const spawn =
      this.world.stageBounds[stageNumber]?.spawnPos ?? this.world.spawnPos;
    this.checkpointPos.copy(spawn);
    this.px = spawn.x;
    this.py = spawn.y;
    this.pz = spawn.z;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.playerYaw = Math.PI;
    this.onGround = true;
    this.activeKeyId = null;
    this.strideAccum = 0;
    this.runTime = 0;
    this.stageFinishClaimed = false;
    this.clearedGateStages.clear();
    this.hitCooldown = 0;
    this.activeTreadmillMult = 0;
    this.treadmillTickAccum = 0;

    for (const c of this.world.collectibles) {
      c.active = true;
      c.respawnTimer = 0;
      c.mesh.visible = true;
    }

    const stats = computeDerivedStats(this.save);
    this.shieldCharges = stats.hasLaserShield ? 1 : 0;
    this.airJumpsLeft = stats.hasDoubleJump ? 1 : 0;

    this.camTarget.set(this.px, this.py + 2.2, this.pz);
    this.syncAdminTreadmillVisibility(false);
    this.syncRunnerEffects();
    this.emitHud();
  }

  public returnToHub() {
    this.loadStage(this.loadedWorldId, 1);
  }

  public restartCurrentStage() {
    this.loadStage(this.loadedWorldId, this.loadedStageNumber);
  }

  public respawnAtCheckpoint() {
    this.px = this.checkpointPos.x;
    this.py = this.checkpointPos.y + 0.6;
    this.pz = this.checkpointPos.z;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.onGround = false;
    this.activeKeyId = null;
    this.camTarget.set(this.px, this.py + 2.2, this.pz);
  }

  public setJoystickInput(x: number, y: number) {
    this.joyX = x;
    this.joyY = y;
  }

  public setMobileSprint(sprint: boolean) {
    this.mobileSprint = sprint;
  }

  public triggerJump() {
    soundEngine.unlock();
    this.jumpBufferTimer = 0.16;
  }

  public setOwnerAdmin(isOwner: boolean) {
    this.isOwnerAdmin = isOwner;
    if (this.ownerTagSprite) {
      this.ownerTagSprite.visible = isOwner;
      if (isOwner) {
        this.drawOwnerNametag(performance.now() * 0.001);
      }
    }
  }

  private initOwnerNametag() {
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    this.ownerTagCanvas = canvas;
    this.ownerTagCtx = ctx;
    this.drawOwnerNametag(0);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    this.ownerTagTex = tex;

    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.renderOrder = 20;
    sprite.position.set(0, 4.6, 0);
    sprite.scale.set(4.8, 1.2, 1);
    sprite.visible = this.isOwnerAdmin;
    this.ownerTagSprite = sprite;
    this.runner.root.add(sprite);
  }

  private drawOwnerNametag(elapsedSec: number) {
    const canvas = this.ownerTagCanvas;
    const ctx = this.ownerTagCtx;
    if (!canvas || !ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const label = '👑Owner👑';
    ctx.font = '900 70px Outfit, "Segoe UI Emoji", "Apple Color Emoji", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Animated rainbow linear gradient sliding across the text
    const shift = ((elapsedSec * 0.55) % 1) * w;
    const grad = ctx.createLinearGradient(-w + shift, 0, w + shift, 0);
    grad.addColorStop(0.0, '#ff3b30');
    grad.addColorStop(0.14, '#ff9500');
    grad.addColorStop(0.28, '#ffd60a');
    grad.addColorStop(0.42, '#34c759');
    grad.addColorStop(0.56, '#00e5ff');
    grad.addColorStop(0.7, '#7c3aed');
    grad.addColorStop(0.84, '#ff2d55');
    grad.addColorStop(1.0, '#ff3b30');

    // Crisp outer dark stroke + soft glow so it pops against every wall and sky
    ctx.lineJoin = 'round';
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(9, 13, 22, 0.94)';
    ctx.shadowColor = 'rgba(255, 214, 10, 0.55)';
    ctx.shadowBlur = 12;
    ctx.strokeText(label, w * 0.5, h * 0.54);

    ctx.shadowBlur = 0;
    ctx.fillStyle = grad;
    ctx.fillText(label, w * 0.5, h * 0.54);

    if (this.ownerTagTex) {
      this.ownerTagTex.needsUpdate = true;
    }
  }

  public triggerPetHatchBurst(colorHex: string) {
    const hex = new THREE.Color(colorHex).getHex();
    this.spawnBurst(this.px, this.py + 2.1, this.pz, hex, 18, 1.35);
    this.spawnBurst(this.px, this.py + 2.1, this.pz, 0xfacc15, 10, 1.15);
  }

  public spawnOrbWaveBurst() {
    for (const c of this.world.collectibles) {
      c.active = true;
      c.respawnTimer = 0;
      c.mesh.visible = true;
    }
    this.spawnBurst(this.px, this.py + 1.8, this.pz, 0x22d3ee, 20, 1.6);
    this.spawnBurst(this.px, this.py + 2.1, this.pz, 0xf472b6, 16, 1.45);
    this.spawnBurst(this.px, this.py + 2.4, this.pz, 0xfacc15, 14, 1.35);
  }

  private syncRunnerEffects() {
    const stats = computeDerivedStats(this.save);
    this.runner.haloEffect.visible = this.save.equippedEffectId === 'effect_halo';
    this.runner.crownEffect.visible = this.save.equippedEffectId === 'effect_crown';
    this.runner.shieldMesh.visible = stats.hasLaserShield && this.shieldCharges > 0;
    this.runner.hammerGroup.visible = Boolean(this.save.hasToyHammer && this.save.equipToyHammer);

    const activeEffects = this.save.activeTikfinityEffects ?? [];
    this.runner.jailGroup.visible = activeEffects.includes('jail');

    const isInvisible = activeEffects.includes('invisible');
    for (const m of this.runner.allOpacityMaterials) {
      m.opacity = isInvisible ? 0.22 : 1.0;
    }

    const avatarDef = AVATAR_SKINS.find((a) => a.id === this.save.equippedAvatarId) ?? AVATAR_SKINS[0];
    this.runner.torsoMat.color.set(avatarDef.torsoColor);
    this.runner.pantsMat.color.set(avatarDef.pantsColor);
    this.runner.skinMat.color.set(avatarDef.skinTone);
    this.runner.accentMat.color.set(avatarDef.accentColor);
    this.runner.accentMat.emissive.set(avatarDef.accentColor);

    const auraDef = AURAS_CATALOG.find((a) => a.id === this.save.equippedAuraId);
    if (auraDef) {
      this.runner.auraGroup.visible = true;
      this.runner.auraMat.color.set(auraDef.color);
      this.runner.auraMat.emissive.set(auraDef.color);
    } else {
      this.runner.auraGroup.visible = false;
    }
  }

  private disposeObjectTree(obj: THREE.Object3D) {
    obj.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => m.dispose());
      }
    });
  }

  private syncPets() {
    const equipped = this.save.ownedPets.filter((p) => p.equipped && PETS[p.petId]);
    const equippedMap = new Map(equipped.map((p) => [p.uid, p]));

    for (let i = this.petModels.length - 1; i >= 0; i--) {
      if (!equippedMap.has(this.petModels[i].uid)) {
        this.scene.remove(this.petModels[i].group);
        this.disposeObjectTree(this.petModels[i].group);
        this.petModels.splice(i, 1);
      }
    }

    for (const owned of equipped) {
      if (!this.petModels.some((m) => m.uid === owned.uid)) {
        const def = PETS[owned.petId];
        const group = createPetModel(def);
        const startPos = new THREE.Vector3(this.px + 2, this.py + 1.5, this.pz + 2);
        group.position.copy(startPos);
        this.scene.add(group);
        this.petModels.push({ uid: owned.uid, petId: owned.petId, group, pos: startPos });
      }
    }
  }

  private emitHud() {
    const stats = computeDerivedStats(this.save);
    const stageDef = STAGE_DEFINITIONS[(this.loadedStageNumber - 1) % STAGE_DEFINITIONS.length];
    const isSprinting =
      this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight') || this.mobileSprint;

    const bounds = this.world.stageBounds[this.loadedStageNumber];
    const stageStartZ = bounds ? bounds.startZ : -31;
    const stageFinishZ = bounds ? bounds.finishZ : this.world.finishZ;
    const totalCourseDist = Math.max(1, stageStartZ - stageFinishZ);
    const stageProgress = THREE.MathUtils.clamp((stageStartZ - this.pz) / totalCourseDist, 0, 1);

    let versusState: HudTelemetry['versusState'] = null;
    if (this.versusActive) {
      const span = Math.max(1, this.versusStartZ - this.versusFinishZ);
      const playerPct = THREE.MathUtils.clamp(((this.versusStartZ - this.pz) / span) * 100, 0, 100);
      const rivalPct = THREE.MathUtils.clamp(((this.versusStartZ - this.versusRivalZ) / span) * 100, 0, 100);
      versusState = {
        active: true,
        opponentName: this.versusOpponentName,
        playerPct,
        rivalPct,
        finished: this.versusFinished,
        won: this.versusWon,
      };
    }

    this.callbacks.onHudUpdate({
      speed: this.save.speed,
      wins: this.save.wins,
      gems: this.save.gems,
      rebirths: this.save.rebirths,
      stepGain: stats.stepGain,
      stageNumber: this.loadedStageNumber,
      stageTotal: STAGES_PER_WORLD,
      stageName: stageDef.name,
      stageTier: stageDef.tier,
      stageWinReward:
        stats.getStageWinReward(this.loadedStageNumber) *
        this.continueMult *
        this.getActiveWinMultiplier(),
      stageProgress,
      runTime: this.runTime,
      isSprinting,
      lastKey: this.lastKeyLabel,
      shieldReady: stats.hasLaserShield && this.shieldCharges > 0,
      speedRatePerSec: Math.round(this.getSpeedRatePerSec()),
      onTreadmillMult: this.activeTreadmillMult,
      continueMult: this.continueMult,
      bridgeCountdown: this.activeBridgeCountdown,
      versusState,
    });
  }

  private recordSpeedGain(amount: number) {
    const cutoff = this.totalElapsed - 1.5;
    while (this.speedSamples.length > 0 && this.speedSamples[0].t < cutoff) {
      this.speedSamples.shift();
    }
    this.speedSamples.push({ t: this.totalElapsed, amount });
  }

  private getSpeedRatePerSec(): number {
    const cutoff = this.totalElapsed - 1.5;
    while (this.speedSamples.length > 0 && this.speedSamples[0].t < cutoff) {
      this.speedSamples.shift();
    }
    if (this.speedSamples.length === 0) return 0;
    let total = 0;
    for (const s of this.speedSamples) total += s.amount;
    return total / 1.5;
  }

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
    dom.addEventListener('contextmenu', this.onContextMenu);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private onContextLost = (e: Event) => {
    e.preventDefault();
  };

  private onContextRestored = () => {
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  };

  private onContextMenu = (e: MouseEvent) => e.preventDefault();

  private onResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    const maxCap = w < 768 ? 1.0 : 1.25;
    this.currentPixelRatio = this.isSoftwareGl
      ? 1
      : Math.min(this.currentPixelRatio, window.devicePixelRatio || 1, maxCap);
    this.renderer.setPixelRatio(this.currentPixelRatio);
  };

  private onWindowBlur = () => {
    this.heldKeys.clear();
    this.activeCamPointerId = null;
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    soundEngine.unlock();
    this.heldKeys.add(e.code);
    if (e.code === 'Space' && this.screen === 'playing' && !e.repeat) {
      e.preventDefault();
      this.jumpBufferTimer = 0.16;
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.heldKeys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent) => {
    soundEngine.unlock();
    if (this.activeCamPointerId !== null) return;
    this.activeCamPointerId = e.pointerId;
    this.lastCamX = e.clientX;
    this.lastCamY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (e.pointerId !== this.activeCamPointerId) return;
    const dx = e.clientX - this.lastCamX;
    const dy = e.clientY - this.lastCamY;
    this.lastCamX = e.clientX;
    this.lastCamY = e.clientY;

    this.camYaw -= dx * 0.0065;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0055, 0.08, 1.2);
  };

  private onPointerUp = (e: PointerEvent) => {
    if (e.pointerId === this.activeCamPointerId) {
      this.activeCamPointerId = null;
    }
  };

  private onWheel = (e: WheelEvent) => {
    this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.012, 8, 36);
  };

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);

      // Adaptive resolution smoother: keeps gameplay fluid even on older phones/laptops
      if (!this.isSoftwareGl && rawDt > 0 && rawDt < 0.2) {
        this.perfAvgDt = this.perfAvgDt * 0.92 + rawDt * 0.08;
        this.perfCheckAccum += rawDt;
        if (this.perfCheckAccum >= 1.6) {
          this.perfCheckAccum = 0;
          if (this.perfAvgDt > 0.028 && this.currentPixelRatio > 0.78) {
            this.currentPixelRatio = Math.max(0.75, this.currentPixelRatio - 0.12);
            this.renderer.setPixelRatio(this.currentPixelRatio);
          }
        }
      }

      this.update(dt, this.clock.elapsedTime);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number, elapsed: number) {
    this.totalElapsed += dt;
    if (this.lockedTreadmillCooldown > 0) this.lockedTreadmillCooldown = Math.max(0, this.lockedTreadmillCooldown - dt);
    this.updateWorldEntities(dt, elapsed);

    if (this.screen === 'playing' && !this.isModalOpen) {
      this.runTime += dt;
      this.updatePlayerPhysics(dt);
      this.updateAutoMacro(dt);
    } else {
      this.activeTreadmillMult = 0;
      this.runner.leftLeg.rotation.x = THREE.MathUtils.damp(this.runner.leftLeg.rotation.x, 0, 10, dt);
      this.runner.rightLeg.rotation.x = THREE.MathUtils.damp(this.runner.rightLeg.rotation.x, 0, 10, dt);
      this.runner.leftArm.rotation.x = THREE.MathUtils.damp(this.runner.leftArm.rotation.x, 0, 10, dt);
      this.runner.rightArm.rotation.x = THREE.MathUtils.damp(this.runner.rightArm.rotation.x, 0, 10, dt);
    }

    // Keep falling tacos/gems/trophies & Crab Rave dancing live even behind open modals
    this.updateAdminEvents(dt);
    const activeEvNow = this.getActiveEventId();
    soundEngine.setCrabRaveActive(activeEvNow === 'crab_rave');
    this.updateCrabRave(dt, elapsed, activeEvNow === 'crab_rave');

    this.updateRunnerVisuals(dt, elapsed);
    this.updatePets(dt, elapsed);
    this.updateTrailParticles(dt, elapsed);
    this.updateBurstParticles(dt);
    this.updateShockwaves(dt);
    this.updateCamera(dt, elapsed);

    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.12) {
      this.hudSyncAccum = 0;
      this.emitHud();
    }
  }

  private updateWorldEntities(dt: number, elapsed: number) {
    const activeDistZ = 165;
    for (const p of this.world.platforms) {
      if (Math.abs(p.baseZ - this.pz) > activeDistZ && p.pressOffset === 0) continue;
      p.prevX = p.x;
      p.prevY = p.y;
      p.prevZ = p.z;

      if (p.moveAxis && p.moveAmp && p.moveSpeed) {
        const offset = Math.sin(elapsed * p.moveSpeed + (p.movePhase ?? 0)) * p.moveAmp;
        if (p.moveAxis === 'x') p.x = p.baseX + offset;
        if (p.moveAxis === 'y') p.y = p.baseY + offset;
        if (p.moveAxis === 'z') p.z = p.baseZ + offset;
      }

      if (p.kind === 'ghost' && p.ghostPeriod) {
        const phase = ((elapsed + (p.ghostPhase ?? 0)) % p.ghostPeriod) / p.ghostPeriod;
        const solid = phase < 0.62;
        p.isSolid = solid;
        const opacity = solid ? (phase > 0.48 ? 0.55 + Math.sin(elapsed * 22) * 0.25 : 1) : 0.14;
        p.capMat.opacity = opacity;
        p.ledMat.opacity = opacity;
        if (p.topMat) p.topMat.opacity = opacity;
      }

      p.pressOffset = THREE.MathUtils.damp(p.pressOffset, 0, 14, dt);
      p.mesh.position.set(p.x, p.y - p.height * 0.5 + p.pressOffset, p.z);

      if (p.kind !== 'finish') {
        p.ledMat.emissiveIntensity = THREE.MathUtils.damp(p.ledMat.emissiveIntensity, 0.55, 8, dt);
      }
    }

    // Rolling Candy & Chocolate Balls
    for (const b of this.world.rollingBalls) {
      if (Math.abs(b.zStart - this.pz) > activeDistZ && Math.abs(b.zEnd - this.pz) > activeDistZ) continue;
      const span = Math.max(1, Math.abs(b.zEnd - b.zStart));
      const traveled = ((elapsed * b.speed + b.phase * 6) % span);
      b.z = b.zStart + traveled;
      b.y = b.baseY + b.radius;
      b.mesh.position.set(b.x, b.y, b.z);
      b.mesh.rotation.x += (b.speed / b.radius) * dt;
    }

    // Timed Disappearing Chocolate Bridges (shows live countdown when player is near!)
    let nearestBridge: { label: string; remainingSec: number; vanished: boolean; dist: number } | null = null;
    for (const tb of this.world.timedBridges) {
      if (Math.abs(tb.z - this.pz) > activeDistZ) continue;
      const cycle = (elapsed + tb.phase) % tb.period;
      const solidCutoff = tb.period * tb.solidRatio;
      tb.isSolid = cycle < solidCutoff;
      tb.remainingSec = tb.isSolid ? Math.max(0, solidCutoff - cycle) : Math.max(0, tb.period - cycle);
      if (tb.isSolid) {
        tb.mat.opacity = tb.remainingSec < 1.5 ? 0.5 + Math.sin(elapsed * 24) * 0.35 : 1.0;
        tb.mat.emissive.setHex(tb.remainingSec < 1.5 ? 0xef4444 : 0x451a03);
        tb.mat.emissiveIntensity = tb.remainingSec < 1.5 ? 0.85 : 0.25;
      } else {
        tb.mat.opacity = 0.12;
        tb.mat.emissiveIntensity = 0.05;
      }
      const dist = Math.hypot(this.px - tb.x, this.pz - tb.z);
      if (dist < 22 && (!nearestBridge || dist < nearestBridge.dist)) {
        nearestBridge = {
          label: 'Chocolate Bridge',
          remainingSec: Number(tb.remainingSec.toFixed(1)),
          vanished: !tb.isSolid,
          dist,
        };
      }
    }
    this.activeBridgeCountdown = nearestBridge
      ? { label: nearestBridge.label, remainingSec: nearestBridge.remainingSec, vanished: nearestBridge.vanished }
      : null;

    // Sliding Crushing Candy/Chocolate Pistons
    for (const cw of this.world.crushingWalls) {
      if (Math.abs(cw.z - this.pz) > activeDistZ) continue;
      const t = 0.5 + 0.5 * Math.sin(elapsed * cw.speed + cw.phase);
      cw.currentGapHalf = THREE.MathUtils.lerp(cw.minGapHalf, cw.maxGapHalf, t);
      cw.meshL.position.x = cw.centerX - cw.currentGapHalf - cw.wallW * 0.5;
      cw.meshR.position.x = cw.centerX + cw.currentGapHalf + cw.wallW * 0.5;
    }

    // Erupting Candy Lava Fountains
    for (const lg of this.world.lavaGeysers) {
      if (Math.abs(lg.z - this.pz) > activeDistZ) continue;
      const cyc = ((elapsed + lg.phase) % lg.period) / lg.period;
      if (cyc < 0.45) {
        lg.active = true;
        const p = Math.sin((cyc / 0.45) * Math.PI);
        lg.currentHeight = 0.4 + p * lg.maxHeight;
      } else {
        lg.active = false;
        lg.currentHeight = 0.25;
      }
      lg.mesh.scale.set(1, lg.currentHeight, 1);
      lg.mesh.position.y = lg.baseY + lg.currentHeight * 0.5;
    }

    // Candy Guard NPCs patrolling / chasing player
    for (const ch of this.world.chasers) {
      if (Math.abs(ch.homeZ - this.pz) > activeDistZ) continue;
      const distToPlayer = Math.hypot(this.px - ch.x, this.pz - ch.z);
      if (this.screen === 'playing' && !this.isModalOpen && distToPlayer < ch.chaseRadius && Math.abs(this.pz - ch.homeZ) < 22) {
        const dx = this.px - ch.x;
        const dz = this.pz - ch.z;
        const len = Math.max(0.01, Math.hypot(dx, dz));
        ch.x = THREE.MathUtils.clamp(ch.x + (dx / len) * ch.speed * dt, -10.2, 10.2);
        ch.z = THREE.MathUtils.clamp(ch.z + (dz / len) * ch.speed * dt, ch.homeZ - 16, ch.homeZ + 16);
        ch.mesh.rotation.y = Math.atan2(dx, dz);
      } else {
        const targetX = ch.homeX + Math.sin(elapsed * 1.4 + ch.homeZ) * ch.patrolAmp;
        ch.x = THREE.MathUtils.damp(ch.x, targetX, 4, dt);
        ch.z = THREE.MathUtils.damp(ch.z, ch.homeZ, 4, dt);
        ch.mesh.rotation.y = Math.cos(elapsed * 1.4 + ch.homeZ) >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      }
      ch.mesh.position.set(ch.x, ch.homeY + Math.abs(Math.sin(elapsed * 7)) * 0.25, ch.z);
    }

    // 1v1 Versus Rival Runner Racing
    if (this.versusActive && this.rivalMesh && this.screen === 'playing' && !this.isModalOpen && !this.versusFinished) {
      this.versusRivalZ -= this.versusRivalSpeed * dt;
      this.rivalMesh.position.set(3.2, 1.0 + Math.abs(Math.sin(elapsed * 14)) * 0.25, this.versusRivalZ);
      if (this.versusRivalZ <= this.versusFinishZ) {
        this.versusFinished = true;
        this.versusWon = false;
        this.callbacks.onVersusFinish?.(false, this.versusOpponentName);
      } else if (this.pz <= this.versusFinishZ) {
        this.versusFinished = true;
        this.versusWon = true;
        this.callbacks.onVersusFinish?.(true, this.versusOpponentName);
      }
    }

    // Tikfinity Periodic Effects (Banana Slip, Explode Pop, Disco Lights)
    const activeTik = this.save.activeTikfinityEffects ?? [];
    if (this.screen === 'playing' && !this.isModalOpen && activeTik.length > 0) {
      this.tikfinityTickAccum += dt;
      if (this.tikfinityTickAccum >= 4.0) {
        this.tikfinityTickAccum = 0;
        if (activeTik.includes('banana_slip')) {
          this.vx += (Math.random() - 0.5) * 26;
          this.playerYaw += Math.PI * 1.5;
          soundEngine.playHazardHit();
          this.spawnBurst(this.px, this.py + 0.5, this.pz, 0xfacc15, 8, 1.1);
        }
        if (activeTik.includes('explode')) {
          this.vy = 22;
          this.onGround = false;
          soundEngine.playJump(true);
          this.spawnBurst(this.px, this.py + 1.2, this.pz, 0xef4444, 12, 1.4);
        }
      }
      if (activeTik.includes('disco')) {
        this.rimLight.color.setHSL((elapsed * 1.2) % 1, 0.95, 0.55);
      }
    }

    for (const c of this.world.collectibles) {
      if (c.active) {
        if (Math.abs(c.z - this.pz) > activeDistZ) continue;
        c.mesh.rotation.y += dt * 2.4;
        c.mesh.position.y = c.baseY + Math.sin(elapsed * 3.0 + c.x * 0.3) * 0.35;
      } else {
        c.respawnTimer -= dt;
        if (c.respawnTimer <= 0) {
          c.active = true;
          c.mesh.visible = true;
        }
      }
    }

    for (const h of this.world.hazards) {
      if (Math.abs(h.baseZ - this.pz) > activeDistZ) continue;
      const offset = Math.sin(elapsed * h.sweepSpeed + h.sweepPhase) * h.sweepAmp;
      h.x = h.baseX + (h.sweepAxis === 'x' ? offset : 0);
      h.y = h.baseY + (h.sweepAxis === 'y' ? offset : 0);
      h.z = h.baseZ + (h.sweepAxis === 'z' ? offset : 0);
      h.mesh.position.set(h.x, h.y, h.z);
    }

    for (const d of this.world.animatedDecor) {
      d.mesh.rotation[d.axis] += d.speed * dt;
      if (d.bobAmp && d.baseY !== undefined) {
        d.mesh.position.y = d.baseY + Math.sin(elapsed * 1.4 + d.baseY) * d.bobAmp;
      }
    }

    for (const t of this.world.treadmills) {
      if (t.active === false) continue;
      const effectiveSpeedScale = t.flatSpeedGain ? 600000 : Math.max(1, t.multiplier);
      const beltSpeed = 1.45 + Math.min(3.8, Math.log10(effectiveSpeedScale) * 0.45);
      t.beltTex.offset.y -= dt * beltSpeed;
    }
  }

  private createFallingDropMesh(kind: 'taco' | 'gem' | 'trophy'): THREE.Group {
    const g = new THREE.Group();
    if (kind === 'taco') {
      // Iconic 3D U-shaped Crunchy Taco visible from all angles (including below!)
      const shellL = new THREE.Mesh(this.tacoShellGeo, this.tacoShellMat);
      shellL.rotation.z = -Math.PI * 0.5;
      shellL.rotation.y = Math.PI * 0.5;
      shellL.position.z = 0.2;
      shellL.rotation.x = 0.22;

      const shellR = new THREE.Mesh(this.tacoShellGeo, this.tacoShellMat);
      shellR.rotation.z = -Math.PI * 0.5;
      shellR.rotation.y = Math.PI * 0.5;
      shellR.position.z = -0.2;
      shellR.rotation.x = -0.22;

      const meat = new THREE.Mesh(this.tacoFillingGeo, this.tacoMeatMat);
      meat.scale.set(0.88, 0.9, 1.05);
      meat.position.y = 0.16;

      const lettuce = new THREE.Mesh(this.tacoFillingGeo, this.tacoLettuceMat);
      lettuce.scale.set(0.96, 0.8, 0.9);
      lettuce.position.set(0, 0.34, 0.04);

      const cheese = new THREE.Mesh(this.tacoFillingGeo, this.tacoCheeseMat);
      cheese.scale.set(0.86, 0.48, 0.72);
      cheese.position.set(0, 0.44, -0.05);

      g.add(shellL, shellR, meat, lettuce, cheese);
      g.scale.setScalar(1.55);
    } else if (kind === 'gem') {
      const gem = new THREE.Mesh(this.eventGemGeo, this.eventGemMat);
      g.add(gem);
    } else {
      const cup = new THREE.Mesh(this.eventTrophyGeo, this.eventTrophyMat);
      g.add(cup);
    }
    return g;
  }

  private getSpeedSurgeMult(): number {
    const activeId = this.getActiveEventId();
    if (activeId === 'rainbow_fever') return 25;
    if (activeId === 'speed_surge') return 10;
    return 1;
  }

  private updateAdminEvents(dt: number) {
    const activeId = this.getActiveEventId();
    const isMegaJackpot = activeId === 'mega_jackpot';
    const dropKind: 'taco' | 'gem' | 'trophy' | null = isMegaJackpot
      ? (['trophy', 'gem', 'taco'] as const)[Math.floor(Math.random() * 3)]
      : activeId === 'raining_tacos'
        ? 'taco'
        : activeId === 'gem_rain'
          ? 'gem'
          : activeId === 'win_fiesta'
            ? 'trophy'
            : null;

    if (activeId === 'raining_tacos' || isMegaJackpot) {
      this.tacoMusicAccum += dt;
      if (this.tacoMusicAccum >= 0.34) {
        this.tacoMusicAccum -= 0.34;
        soundEngine.playTacoJingleNote(this.tacoNoteIndex++);
      }
    } else {
      this.tacoMusicAccum = 0;
    }

    const inHub = this.pz > -34 && this.pz < 50 && Math.abs(this.px) < 58;
    const maxDrops = isMegaJackpot ? 32 : 26;
    const spawnInterval = isMegaJackpot ? 0.11 : 0.15;
    if (dropKind && this.fallingEventItems.length < maxDrops) {
      this.eventSpawnAccum += dt;
      if (this.eventSpawnAccum >= spawnInterval) {
        this.eventSpawnAccum = 0;
        const spreadX = inHub ? 42 : 26;
        const spreadZ = inHub ? 42 : 34;
        let x = this.px + (Math.random() - 0.5) * spreadX;
        let z = this.pz + (Math.random() - 0.5) * spreadZ;
        if (inHub) {
          x = THREE.MathUtils.clamp(x, -54, 54);
          z = THREE.MathUtils.clamp(z, -29, 45);
        }
        // Always spawn clearly BELOW the covered Hub roof (y=31.8) so every taco is visible!
        const rawY = this.py + 15 + Math.random() * 10;
        const y = inHub ? Math.min(27.5, rawY) : rawY;
        const mesh = this.createFallingDropMesh(dropKind);
        mesh.position.set(x, y, z);
        this.scene.add(mesh);
        this.fallingEventItems.push({
          mesh,
          kind: dropKind,
          x,
          y,
          z,
          fallSpeed: 6.2 + Math.random() * 3.4,
          spinSpeed: 1.6 + Math.random() * 2.4,
        });
      }
    }

    for (let i = this.fallingEventItems.length - 1; i >= 0; i--) {
      const item = this.fallingEventItems[i];
      item.y -= item.fallSpeed * dt;

      if (this.adminWorldState.autoCatchEvents && this.screen === 'playing' && !this.isModalOpen) {
        const dx = this.px - item.x;
        const dy = this.py + 1.2 - item.y;
        const dz = this.pz - item.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist > 0.01 && dist <= 22) {
          const pull = Math.min(dist, 28 * dt);
          item.x += (dx / dist) * pull;
          item.y += (dy / dist) * pull;
          item.z += (dz / dist) * pull;
        }
      }

      item.mesh.position.set(item.x, item.y, item.z);
      item.mesh.rotation.y += item.spinSpeed * dt;
      if (item.kind === 'taco') {
        item.mesh.rotation.z = Math.sin(this.totalElapsed * 3 + i) * 0.28;
      }

      const hit =
        this.screen === 'playing' &&
        !this.isModalOpen &&
        Math.hypot(this.px - item.x, this.pz - item.z) <= 3.5 &&
        Math.abs(this.py + 1.4 - item.y) <= 3.4;

      if (hit) {
        soundEngine.playTacoCollect();
        const burstCol = item.kind === 'taco' ? 0xf59e0b : item.kind === 'gem' ? 0xf472b6 : 0xfacc15;
        this.spawnBurst(item.x, item.y, item.z, burstCol, 8, 1.15);
        this.spawnShockwave(this.px, this.py + 0.12, this.pz, burstCol, 3.8);
        this.callbacks.onEventPickup?.(item.kind);
        this.scene.remove(item.mesh);
        this.fallingEventItems.splice(i, 1);
      } else if (item.y < Math.min(-1, this.py - 8) || !dropKind) {
        this.scene.remove(item.mesh);
        this.fallingEventItems.splice(i, 1);
      }
    }
  }

  private ensureCrabRaveSquad() {
    if (this.crabRaveGroup) return;
    const group = new THREE.Group();
    const palette = [0xff4526, 0xff5e28, 0xf97316, 0xef4444, 0xfb7185, 0xff6b35];
    const ringColors = [0x22d3ee, 0xf472b6, 0xfacc15, 0x34d399, 0xa855f7, 0xff6b35];

    // 1 Giant DJ Boss Crab right at the center-front of the rave formation
    const djCrab = createDancingCrabRig({
      isDj: true,
      isVip: true,
      scale: 2.15,
      shellColor: 0xe11d48,
      ringColor: 0x22d3ee,
      phaseOffset: 0,
      slotAngle: Math.PI,
      slotRadius: 15.5,
    });
    group.add(djCrab.root);
    this.crabRigs.push(djCrab);

    // 12 energetic dancing crabs curving around the player!
    const dancerCount = 12;
    for (let i = 0; i < dancerCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const tier = Math.floor(i / 2);
      const slotAngle = Math.PI + side * (0.48 + tier * 0.42);
      const slotRadius = 11.2 + (tier % 2) * 3.8;
      const crab = createDancingCrabRig({
        isVip: i < 4,
        scale: 0.92 + (i % 3) * 0.16,
        shellColor: palette[i % palette.length],
        ringColor: ringColors[i % ringColors.length],
        phaseOffset: (i % 4) * 0.25,
        slotAngle,
        slotRadius,
      });
      group.add(crab.root);
      this.crabRigs.push(crab);
    }

    this.scene.add(group);
    this.crabRaveGroup = group;
  }

  private disposeCrabRaveSquad() {
    if (this.crabRaveGroup) {
      this.scene.remove(this.crabRaveGroup);
      this.disposeObjectTree(this.crabRaveGroup);
      this.crabRaveGroup = null;
    }
    this.crabRigs = [];
    this.lastCrabBeatIndex = -1;
    this.crabBeatPulse = 0;
  }

  private updateCrabRave(dt: number, elapsed: number, isActive: boolean) {
    if (isActive && !this.crabRaveActive) {
      this.crabRaveActive = true;
      this.ensureCrabRaveSquad();
      this.spawnShockwave(this.px, this.py + 0.12, this.pz, 0xff4d2e, 14);
      this.spawnShockwave(this.px, this.py + 0.16, this.pz, 0x22d3ee, 10);
      this.spawnBurst(this.px, this.py + 3.2, this.pz, 0xff4d2e, 12, 1.45);
      this.spawnBurst(this.px, this.py + 3.2, this.pz, 0x22d3ee, 12, 1.45);
    } else if (!isActive && this.crabRaveActive) {
      this.crabRaveActive = false;
      this.disposeCrabRaveSquad();
      this.applyWorldAtmosphere(this.loadedWorldId);
      return;
    }

    if (!isActive || !this.crabRaveGroup) return;

    const beatPhase = soundEngine.getCrabRaveBeatPhase(elapsed);
    const beatIndex = Math.floor(beatPhase);
    const beatFrac = beatPhase - beatIndex;
    // Crisp beat pulse spike peaking right on each 125 BPM kick drum!
    const beatSpike = Math.exp(-beatFrac * 5.2);
    this.crabBeatPulse = beatSpike;

    // Vibrant disco rim light pulsing on the beat (no dynamic PointLight shader recompile!)
    const discoHue = (beatPhase * 0.14) % 1;
    this.rimLight.color.setHSL(discoHue, 0.96, 0.56);
    this.rimLight.intensity = 0.72 + beatSpike * 0.65;

    // Subtle tropical sunset-to-neon sky shimmer (outside or skylight view)
    if (this.skyUniforms) {
      this.skyUniforms.uTopColor.value.setHSL((0.76 + Math.sin(elapsed * 0.45) * 0.12) % 1, 0.72, 0.24);
      this.skyUniforms.uHorizonColor.value.setHSL((0.04 + Math.sin(elapsed * 0.38) * 0.06 + 1) % 1, 0.92, 0.56);
      this.skyUniforms.uBottomColor.value.setHSL((0.52 + Math.cos(elapsed * 0.42) * 0.08) % 1, 0.85, 0.38);
    }

    // Confetti & beat shockwave bursts right on alternating beats
    if (beatIndex !== this.lastCrabBeatIndex) {
      this.lastCrabBeatIndex = beatIndex;
      if (beatIndex % 2 === 0) {
        const col = beatIndex % 4 === 0 ? 0xff4d2e : 0x22d3ee;
        this.spawnShockwave(this.px, this.py + 0.14, this.pz, col, 9.5);
        if (this.crabRigs.length > 0) {
          const djPos = this.crabRigs[0].root.position;
          this.spawnBurst(djPos.x, djPos.y + 4.8, djPos.z, col, 5, 1.3);
        }
      }
    }

    this.crabConfettiAccum += dt;
    if (this.crabConfettiAccum >= 0.72) {
      this.crabConfettiAccum = 0;
      const partyCols = [0xff4d2e, 0x22d3ee, 0xfacc15, 0xf472b6, 0x34d399];
      const pick = partyCols[Math.floor(Math.random() * partyCols.length)];
      this.spawnBurst(
        this.px + (Math.random() - 0.5) * 24,
        this.py + 5 + Math.random() * 4,
        this.pz + (Math.random() - 0.5) * 18 - 4,
        pick,
        4,
        1.05,
      );
    }

    // Keep crabs flanking the player smoothly inside Hub OR narrow obby stage corridor!
    const inHub = this.pz > -34 && this.pz < 50 && Math.abs(this.px) < 58;
    const floorY = inHub ? 0.72 : Math.max(0.05, this.surfaceBelowY > -50 ? this.surfaceBelowY + 0.05 : this.py);

    for (let i = 0; i < this.crabRigs.length; i++) {
      const crab = this.crabRigs[i];
      const localBeat = beatPhase + crab.phaseOffset;
      const localRad = localBeat * Math.PI * 2;
      const bounce = Math.abs(Math.sin(localRad * 0.5));
      const sideShuffle = Math.sin(localRad * 0.5) * (crab.isDj ? 1.5 : 1.05);

      let targetX: number;
      let targetZ: number;
      if (inHub) {
        targetX = this.px + Math.sin(crab.slotAngle) * crab.slotRadius + sideShuffle;
        targetZ = this.pz + Math.cos(crab.slotAngle) * crab.slotRadius;
        targetX = THREE.MathUtils.clamp(targetX, -53, 53);
        targetZ = THREE.MathUtils.clamp(targetZ, -29, 44);
      } else {
        // Along the 16-stage obby: DJ crab leads ahead, crew dances on both sides of the corridor!
        if (crab.isDj) {
          targetX = sideShuffle * 1.4;
          targetZ = this.pz - 14.5;
        } else {
          const laneSide = i % 2 === 0 ? -1 : 1;
          const row = Math.floor((i - 1) / 2);
          targetX = laneSide * (9.2 + (row % 2) * 2.6) + sideShuffle * 0.6;
          targetZ = this.pz - 11.5 + row * 4.4;
        }
      }

      const targetY = floorY;
      crab.root.position.x = THREE.MathUtils.damp(crab.root.position.x, targetX, 6.2, dt);
      crab.root.position.y = THREE.MathUtils.damp(crab.root.position.y, targetY, 8.0, dt);
      crab.root.position.z = THREE.MathUtils.damp(crab.root.position.z, targetZ, 6.2, dt);

      // Always face the player so the whole rave squad dances toward you!
      crab.root.rotation.y = Math.atan2(
        this.px - crab.root.position.x,
        this.pz - crab.root.position.z,
      );

      // Signature Crab Rave bounce + squash/stretch + body tilt
      const hopAmp = crab.isDj ? 0.85 : 0.62;
      crab.body.position.y = 0.92 + bounce * hopAmp;
      crab.body.rotation.z = Math.sin(localRad * 0.5) * 0.16;
      crab.body.rotation.x = Math.cos(localRad) * 0.08;
      const squash = 1 + (beatSpike - 0.35) * 0.14;
      crab.body.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));

      // Sky-high claw pumping + rhythmic pincer snap!
      const clawLift = 0.35 + bounce * 0.72;
      const clawSway = Math.sin(localRad * 0.5) * 0.24;
      crab.leftClawArm.rotation.x = -clawLift;
      crab.leftClawArm.rotation.z = 0.22 + clawSway;
      crab.rightClawArm.rotation.x = -clawLift;
      crab.rightClawArm.rotation.z = -0.22 + clawSway;

      const snap = 0.12 + Math.max(0, Math.sin(localRad * 2)) * 0.36;
      crab.leftPincerTop.rotation.x = Math.PI * 0.38 - snap;
      crab.rightPincerTop.rotation.x = Math.PI * 0.38 - snap;

      // Wiggling eyestalks
      crab.leftEyeStalk.rotation.z = Math.sin(localRad) * 0.18;
      crab.rightEyeStalk.rotation.z = -Math.sin(localRad) * 0.18;

      // Energetic 6-leg scuttle wave
      for (let l = 0; l < 3; l++) {
        const legWave = Math.sin(localRad + l * 1.15) * 0.32;
        crab.leftLegs[l].rotation.z = legWave;
        crab.rightLegs[l].rotation.z = -legWave;
      }

      // Spin DJ Crab golden halo ring
      if (crab.haloRing) {
        crab.haloRing.rotation.z = elapsed * 3.2;
        crab.haloRing.position.y = 1.48 + beatSpike * 0.25;
      }

      // Pulsing neon disco ring beneath every crab
      const ringScale = 0.92 + beatSpike * 0.42;
      crab.floorRing.scale.setScalar(ringScale);
      crab.floorRingMat.color.setHSL((discoHue + i * 0.08) % 1, 0.96, 0.58);
      crab.floorRingMat.opacity = (crab.isDj ? 0.55 : 0.35) + beatSpike * 0.42;
    }
  }

  private getSpeedNormalized(treadmillMult = 0): number {
    const horizSpeed = Math.hypot(this.vx, this.vz);
    const statProgress = Math.min(1, Math.log10(1 + Math.max(0, this.save.speed)) / 7.5);
    const moveProgress = Math.min(1, Math.max(0, (horizSpeed - 6) / 48));
    const treadProgress =
      treadmillMult > 0 ? Math.min(1, Math.log10(1 + treadmillMult) / 6.2) : 0;
    return THREE.MathUtils.clamp(
      Math.max(statProgress * 0.65 + moveProgress * 0.35, treadProgress),
      0,
      1,
    );
  }

  private awardStep(label: string, isLanding: boolean, platform?: KeyPlatform) {
    const stats = computeDerivedStats(this.save);
    if (platform) {
      platform.pressOffset = -0.26;
      if (platform.kind !== 'finish') {
        platform.ledMat.emissiveIntensity = 1.75;
      }
      if (isLanding) {
        const ringCol = platform.ledMat.color.getHex();
        this.spawnBurst(this.px, this.py + 0.15, this.pz, ringCol, 8, 0.85);
        this.spawnShockwave(this.px, this.py + 0.08, this.pz, ringCol, 3.6);
      }
    } else if (isLanding) {
      this.spawnBurst(this.px, this.py + 0.15, this.pz, 0x38bdf8, 6, 0.72);
      this.spawnShockwave(this.px, this.py + 0.08, this.pz, 0x38bdf8, 3.2);
    }
    soundEngine.playLaptopKey(label, isLanding, this.getSpeedNormalized());
    this.lastKeyLabel = label;

    const surgeMult = this.getSpeedSurgeMult();
    const gain = stats.stepGain * surgeMult;
    this.recordSpeedGain(gain);
    const screenPos = this.projectPlayerScreenPos();
    this.callbacks.onStepProgress(gain, 1, screenPos);
  }

  private updateAutoMacro(dt: number) {
    const stats = computeDerivedStats(this.save);
    if (stats.autoStepsPerSec <= 0) return;

    this.autoStepAccum += stats.autoStepsPerSec * dt;
    if (this.autoStepAccum >= 1) {
      const steps = Math.floor(this.autoStepAccum);
      this.autoStepAccum -= steps;
      const surgeMult = this.getSpeedSurgeMult();
      const gain = stats.stepGain * steps * surgeMult;
      this.recordSpeedGain(gain);
      this.callbacks.onStepProgress(gain, steps, null);
    }
  }

  private projectPlayerScreenPos(): { x: number; y: number } | null {
    _v2.set(this.px, this.py + 3.4, this.pz);
    _v2.project(this.camera);
    if (_v2.z > 1) return null;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    return {
      x: ((_v2.x + 1) * 0.5) * w,
      y: ((-_v2.y + 1) * 0.5) * h,
    };
  }

  private updatePlayerPhysics(dt: number) {
    const stats = computeDerivedStats(this.save);
    if (this.hitCooldown > 0) this.hitCooldown -= dt;

    let inX = this.joyX;
    let inZ = this.joyY;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) inX -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) inX += 1;
    if (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp')) inZ -= 1;
    if (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown')) inZ += 1;

    const inputLen = Math.hypot(inX, inZ);
    if (inputLen > 1) {
      inX /= inputLen;
      inZ /= inputLen;
    }

    const isSprinting =
      this.heldKeys.has('ShiftLeft') ||
      this.heldKeys.has('ShiftRight') ||
      Math.hypot(this.joyX, this.joyY) > 0.78 ||
      this.mobileSprint;
    const walkAdminMult = Math.max(1, this.adminWorldState.walkSpeedMult || 1);
    const targetSpeed =
      stats.moveSpeed *
      walkAdminMult *
      (isSprinting ? stats.sprintFactor : 1) *
      Math.min(1, inputLen);

    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);
    const worldDirX = inX * cosY + inZ * sinY;
    const worldDirZ = -inX * sinY + inZ * cosY;

    const accel = this.onGround ? 18 : 10;
    if (inputLen > 0.05) {
      this.vx = THREE.MathUtils.damp(this.vx, worldDirX * targetSpeed, accel, dt);
      this.vz = THREE.MathUtils.damp(this.vz, worldDirZ * targetSpeed, accel, dt);
      const targetYaw = Math.atan2(worldDirX, worldDirZ);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * Math.min(1, dt * 14);
    } else {
      const friction = this.onGround ? 14 : 4;
      this.vx = THREE.MathUtils.damp(this.vx, 0, friction, dt);
      this.vz = THREE.MathUtils.damp(this.vz, 0, friction, dt);
    }

    if (this.onGround) {
      this.coyoteTimer = 0.14;
      this.airJumpsLeft = stats.hasDoubleJump ? 1 : 0;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer -= dt;
    }

    const activeEv = this.getActiveEventId();
    const jumpBoost = (activeEv === 'moon_gravity' ? 1.25 : 1) * this.adminWorldState.superJumpMult;
    const effectiveJumpVel = stats.jumpVelocity * jumpBoost;

    if (this.jumpBufferTimer > 0) {
      if (this.coyoteTimer > 0) {
        this.vy = effectiveJumpVel;
        this.onGround = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.squashY = 1.22;
        soundEngine.playJump(false, this.getSpeedNormalized());
      } else if (this.airJumpsLeft > 0) {
        this.vy = effectiveJumpVel * 0.94;
        this.airJumpsLeft -= 1;
        this.jumpBufferTimer = 0;
        this.squashY = 1.24;
        soundEngine.playJump(true, this.getSpeedNormalized());
        this.spawnBurst(this.px, this.py + 0.2, this.pz, 0x34d399, 12, 1.15);
        this.spawnShockwave(this.px, this.py + 0.12, this.pz, 0x34d399, 4.4);
      }
    }

    const gravity = activeEv === 'moon_gravity' ? 28 : 46;
    this.vy -= gravity * dt;

    const prevY = this.py;
    this.px += this.vx * dt;
    this.py += this.vy * dt;
    this.pz += this.vz * dt;

    // Horizontal Chocolate & Candy Wall Collision (slide smoothly around walls)
    const playerRadius = 0.52;
    for (const w of this.world.walls) {
      const wallBottom = w.y - w.height * 0.5;
      const wallTop = w.y + w.height * 0.5;
      if (this.py < wallTop - 0.35 && this.py + 2.8 > wallBottom) {
        const dx = this.px - w.x;
        const dz = this.pz - w.z;
        const halfW = w.width * 0.5 + playerRadius;
        const halfD = w.depth * 0.5 + playerRadius;
        if (Math.abs(dx) < halfW && Math.abs(dz) < halfD) {
          const overlapX = halfW - Math.abs(dx);
          const overlapZ = halfD - Math.abs(dz);
          if (overlapX < overlapZ) {
            this.px += dx >= 0 ? overlapX : -overlapX;
            this.vx = 0;
          } else {
            this.pz += dz >= 0 ? overlapZ : -overlapZ;
            this.vz = 0;
          }
        }
      }
    }

    // Crushing Candy Pistons Collision
    for (const cw of this.world.crushingWalls) {
      if (this.py < cw.y + cw.wallH - 0.35 && this.py + 2.8 > cw.y) {
        if (Math.abs(this.pz - cw.z) < cw.wallD * 0.5 + playerRadius) {
          const leftEdge = cw.centerX - cw.currentGapHalf;
          const rightEdge = cw.centerX + cw.currentGapHalf;
          if (cw.currentGapHalf < 0.72 && !this.adminWorldState.godMode && this.hitCooldown <= 0) {
            this.hitCooldown = 0.85;
            soundEngine.playHazardHit();
            this.respawnAtCheckpoint();
            this.callbacks.onNotification('Crushed by Candy Pistons! Respawned.');
            return;
          }
          if (this.px < leftEdge + playerRadius && this.px > leftEdge - cw.wallW) {
            this.px = leftEdge + playerRadius;
          } else if (this.px > rightEdge - playerRadius && this.px < rightEdge + cw.wallW) {
            this.px = rightEdge - playerRadius;
          }
        }
      }
    }

    // Platform, FloorSlab, TimedBridge, Wall Top, Treadmills & Giant Hub Baseplate Collision
    const footRadius = 0.45;
    let highestY = -Infinity;
    let shadowY = -Infinity;
    let standingPlat: KeyPlatform | null = null;
    let standingTreadmill: TreadmillZone | null = null;

    // Massive 130 x 92 Hub Baseplate (x: -65..65, z: -38..54, top y=0) & Full-Baseplate Deck Rim
    if (Math.abs(this.px) <= 65 && this.pz >= -38.5 && this.pz <= 54.5) {
      if (this.py >= -0.25) shadowY = Math.max(shadowY, 0);
      if (this.vy <= 0 && prevY + 1.25 >= 0 && this.py <= 0.15) {
        highestY = 0;
      }
      if (Math.abs(this.px) <= 61 && this.pz >= -35 && this.pz <= 51) {
        if (this.py >= 0.45) shadowY = Math.max(shadowY, 0.7);
        if (this.vy <= 0 && prevY + 1.25 >= 0.7 && this.py <= 0.85) {
          highestY = Math.max(highestY, 0.7);
        }
      }
    }

    // Continuous Carpeted Keycap Corridor Slabs across Stages 1..16
    for (const slab of this.world.floorSlabs) {
      if (
        Math.abs(this.px - slab.x) <= slab.halfW + footRadius * 0.25 &&
        this.pz <= slab.zStart + footRadius * 0.3 &&
        this.pz >= slab.zEnd - footRadius * 0.3
      ) {
        if (this.py + 0.35 >= slab.topY) shadowY = Math.max(shadowY, slab.topY);
        if (this.vy <= 0 && prevY + 1.35 >= slab.topY && this.py <= slab.topY + 0.25) {
          if (slab.topY > highestY) {
            highestY = slab.topY;
            standingPlat = null;
            standingTreadmill = null;
          }
        }
      }
    }

    // Timed Disappearing Chocolate Bridges
    for (const tb of this.world.timedBridges) {
      if (!tb.isSolid) continue;
      if (
        Math.abs(this.px - tb.x) <= tb.width * 0.5 + footRadius * 0.35 &&
        Math.abs(this.pz - tb.z) <= tb.depth * 0.5 + footRadius * 0.35
      ) {
        if (this.py + 0.35 >= tb.y) shadowY = Math.max(shadowY, tb.y);
        if (this.vy <= 0 && prevY + 1.35 >= tb.y && this.py <= tb.y + 0.25) {
          if (tb.y > highestY) {
            highestY = tb.y;
            standingPlat = null;
            standingTreadmill = null;
          }
        }
      }
    }

    // Allow standing on top of jumpable Candy/Chocolate walls & Gift Boxes
    for (const w of this.world.walls) {
      const wallTop = w.y + w.height * 0.5;
      if (
        Math.abs(this.px - w.x) <= w.width * 0.5 + footRadius * 0.3 &&
        Math.abs(this.pz - w.z) <= w.depth * 0.5 + footRadius * 0.3
      ) {
        if (this.py + 0.35 >= wallTop) shadowY = Math.max(shadowY, wallTop);
        if (this.vy <= 0 && prevY + 0.5 >= wallTop && this.py <= wallTop + 0.25) {
          if (wallTop > highestY) {
            highestY = wallTop;
            standingPlat = null;
            standingTreadmill = null;
          }
        }
      }
    }

    for (const t of this.world.treadmills) {
      if (t.active === false) continue;
      if (
        Math.abs(this.px - t.x) <= t.width * 0.5 + footRadius * 0.35 &&
        Math.abs(this.pz - t.z) <= t.depth * 0.5 + footRadius * 0.85
      ) {
        if (this.py + 0.35 >= t.y) shadowY = Math.max(shadowY, t.y);
        if (this.vy <= 0 && prevY + 1.35 >= t.y && this.py <= t.y + 0.25) {
          if (t.y > highestY) {
            highestY = t.y;
            standingPlat = null;
            standingTreadmill = t;
          }
        }
      }
    }

    for (const p of this.world.platforms) {
      if (!p.isSolid) continue;
      if (
        Math.abs(this.px - p.x) <= p.width * 0.5 + footRadius * 0.35 &&
        Math.abs(this.pz - p.z) <= p.depth * 0.5 + footRadius * 0.35
      ) {
        if (this.py + 0.35 >= p.y) shadowY = Math.max(shadowY, p.y);
        if (this.vy <= 0 && prevY + 1.35 >= p.y && this.py <= p.y + 0.25) {
          if (p.y > highestY) {
            highestY = p.y;
            standingPlat = p;
            standingTreadmill = null;
          }
        }
      }
    }

    this.surfaceBelowY = shadowY;

    if (highestY > -Infinity) {
      const wasAirborne = !this.onGround && this.vy < -5;
      this.py = highestY;
      this.vy = 0;
      this.onGround = true;

      if (wasAirborne) {
        this.squashY = 0.78;
      }

      if (standingTreadmill) {
        this.activeKeyId = null;
        const padTier = TREADMILL_TIERS.find((tt) => tt.id === standingTreadmill.id);
        const meetsWinPad = padTier?.winReq !== undefined && this.save.wins >= padTier.winReq;
        const isUnlocked =
          standingTreadmill.gemCost === 0 ||
          this.save.unlockedTreadmills.includes(standingTreadmill.id) ||
          meetsWinPad;
        if (!isUnlocked) {
          this.activeTreadmillMult = 0;
          this.treadmillTickAccum = 0;
          if (this.lockedTreadmillCooldown <= 0) {
            this.lockedTreadmillCooldown = 2.0;
            this.callbacks.onLockedTreadmillStep?.(standingTreadmill);
          }
        } else {
          this.activeTreadmillMult = standingTreadmill.flatSpeedGain ?? standingTreadmill.multiplier;
          const visualPace = standingTreadmill.flatSpeedGain
            ? 19.5
            : 12 + Math.min(7.5, Math.log10(Math.max(1, standingTreadmill.multiplier)) * 1.1);
          if (inputLen <= 0.1) {
            let diff = Math.PI - this.playerYaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            this.playerYaw += diff * Math.min(1, dt * 10);
            this.stridePhase += dt * visualPace;
          }
          const tickRate =
            standingTreadmill.flatSpeedGain || standingTreadmill.multiplier >= 1_000_000
              ? 6.5
              : 4.2 + Math.min(4.0, standingTreadmill.multiplier * 0.25);
          this.treadmillTickAccum += dt * tickRate;
          if (this.treadmillTickAccum >= 1) {
            const ticks = Math.floor(this.treadmillTickAccum);
            this.treadmillTickAccum -= ticks;
            const surgeMult = this.getSpeedSurgeMult();
            const perTick = standingTreadmill.flatSpeedGain
              ? standingTreadmill.flatSpeedGain
              : stats.stepGain * standingTreadmill.multiplier;
            const gain = perTick * surgeMult * ticks;
            this.recordSpeedGain(gain);
            soundEngine.playLaptopKey(
              'SPACE',
              false,
              this.getSpeedNormalized(standingTreadmill.flatSpeedGain ?? standingTreadmill.multiplier),
            );
            this.lastKeyLabel = standingTreadmill.name.toUpperCase();
            const sparkHex = standingTreadmill.flatSpeedGain
              ? 0xef4444
              : standingTreadmill.multiplier >= 1_000_000
                ? 0xa855f7
                : standingTreadmill.multiplier >= 25
                  ? 0xf472b6
                  : standingTreadmill.multiplier >= 3
                    ? 0xfacc15
                    : 0x22d3ee;
            this.spawnBurst(this.px, this.py + 0.25, this.pz, sparkHex, 4, 0.85);
            this.callbacks.onStepProgress(gain, ticks, this.projectPlayerScreenPos());
          }
        }
      } else {
        this.activeTreadmillMult = 0;
        this.treadmillTickAccum = 0;

        if (standingPlat) {
          // Carry player on moving keycap platforms
          this.px += standingPlat.x - standingPlat.prevX;
          this.py += standingPlat.y - standingPlat.prevY;
          this.pz += standingPlat.z - standingPlat.prevZ;

          if (standingPlat.id !== this.activeKeyId || wasAirborne) {
            this.activeKeyId = standingPlat.id;
            this.strideAccum = 0;
            this.awardStep(standingPlat.label, wasAirborne, standingPlat);
          }

          if (standingPlat.kind === 'bounce') {
            this.vy = stats.jumpVelocity * 1.65;
            this.onGround = false;
            this.squashY = 1.3;
            soundEngine.playJump(true);
            this.spawnBurst(this.px, this.py + 0.25, this.pz, 0x34d399, 14, 1.3);
          } else if (standingPlat.kind === 'boost') {
            this.vz = Math.min(this.vz, -stats.moveSpeed * 1.9);
            this.spawnBurst(this.px, this.py + 0.4, this.pz, 0xfacc15, 4, 0.9);
          } else if (standingPlat.kind === 'finishClaim' && !this.stageFinishClaimed) {
            this.completeStageRun('claim', standingPlat.stageIndex ?? this.loadedStageNumber);
          } else if (standingPlat.kind === 'finishContinue' && !this.stageFinishClaimed) {
            const st = standingPlat.stageIndex ?? this.loadedStageNumber;
            if (!this.clearedGateStages.has(st)) {
              this.completeStageRun('continue', st);
            }
          }
        } else {
          this.activeKeyId = null;
        }
      }
    } else {
      this.onGround = false;
      this.activeKeyId = null;
      this.activeTreadmillMult = 0;
      this.treadmillTickAccum = 0;
    }

    // Speed Collectibles inside Giant Keyboard Map & Stages
    for (const c of this.world.collectibles) {
      if (!c.active) continue;
      if (
        Math.hypot(this.px - c.x, this.pz - c.z) <= 2.35 &&
        Math.abs(this.py + 1.4 - c.baseY) <= 2.6
      ) {
        c.active = false;
        c.mesh.visible = false;
        c.respawnTimer = 5.0;
        const gain = Math.max(5, stats.stepGain * c.bonusMult);
        this.recordSpeedGain(gain);
        soundEngine.playCollectOrb();
        this.spawnBurst(c.x, c.baseY + 0.2, c.z, 0xf472b6, 12, 1.15);
        this.callbacks.onStepProgress(gain, 1, this.projectPlayerScreenPos());
      }
    }

    // Roblox-Style 3D Hub Touch Pads (Speed Shop, Wins Shop, Pet Eggs, Rebirth)
    if (this.hubPadCooldown > 0) this.hubPadCooldown -= dt;
    let touchingPadId: string | null = null;
    for (const pad of this.world.hubPads) {
      if (Math.hypot(this.px - pad.x, this.pz - pad.z) <= pad.radius && this.py <= 2.4) {
        touchingPadId = pad.id;
        if (this.activePadId !== pad.id && this.hubPadCooldown <= 0) {
          this.hubPadCooldown = 2.5;
          soundEngine.playPurchase();
          this.callbacks.onOpenModal?.(pad.modal);
        }
        break;
      }
    }
    this.activePadId = touchingPadId;

    // Continuous Stage Finish Gate plane crossing check (walking/jumping through any Stage N -> Stage N+1 Arch!)
    if (!this.stageFinishClaimed) {
      for (const gate of this.world.stageGates) {
        if (
          gate.stageNumber === this.loadedStageNumber &&
          !this.clearedGateStages.has(gate.stageNumber) &&
          Math.abs(this.pz - gate.gateZ) <= 4.2 &&
          Math.abs(this.px - gate.x) <= gate.halfW &&
          this.py >= -2
        ) {
          if (gate.stageNumber >= STAGES_PER_WORLD) {
            this.completeStageRun('claim', gate.stageNumber);
          } else {
            this.completeStageRun('continue', gate.stageNumber);
          }
          break;
        }
      }
    }

    // Stride animation + typing sound & +Step Speed on keycaps
    const horizSpeed = Math.hypot(this.vx, this.vz);
    if (this.onGround && horizSpeed > 1.0) {
      const strideSpeedNorm = this.getSpeedNormalized();
      const strideLen = THREE.MathUtils.clamp(2.65 - strideSpeedNorm * 0.48, 2.12, 2.65);
      this.strideAccum += horizSpeed * dt;
      this.stridePhase += (horizSpeed / strideLen) * Math.PI * dt * 1.45;
      if (this.strideAccum >= strideLen) {
        this.strideAccum -= strideLen;
        if (standingPlat) {
          this.awardStep(standingPlat.label, false, standingPlat);
        } else {
          // Walking on the baseplate between keys grants +Step Speed
          this.awardStep('STEP', false);
        }
      }
    }

    // Laser, Rolling Ball, Lava Geyser & Candy Chaser Hazard Checks
    if (!this.adminWorldState.godMode && this.hitCooldown <= 0) {
      let hazardLabel: string | null = null;
      for (const h of this.world.hazards) {
        const hitX = Math.abs(this.px - h.x) <= h.halfWidth + 0.35;
        const hitZ = Math.abs(this.pz - h.z) <= h.halfDepth + 0.35;
        const hitY = this.py + 3.0 >= h.y - h.halfHeight && this.py + 0.2 <= h.y + h.halfHeight;
        if (hitX && hitZ && hitY) {
          hazardLabel = 'Laser Gate';
          break;
        }
      }
      if (!hazardLabel) {
        for (const b of this.world.rollingBalls) {
          const d = Math.hypot(this.px - b.x, this.pz - b.z);
          if (d <= b.radius + 0.45 && this.py + 1.4 <= b.y + b.radius && this.py + 2.8 >= b.y - b.radius) {
            hazardLabel = 'Rolling Candy Ball';
            break;
          }
        }
      }
      if (!hazardLabel) {
        for (const lg of this.world.lavaGeysers) {
          if (!lg.active) continue;
          const d = Math.hypot(this.px - lg.x, this.pz - lg.z);
          if (d <= lg.radius + 0.2 && this.py < lg.baseY + lg.currentHeight) {
            hazardLabel = 'Candy Lava Geyser';
            break;
          }
        }
      }
      if (!hazardLabel) {
        for (const ch of this.world.chasers) {
          const d = Math.hypot(this.px - ch.x, this.pz - ch.z);
          if (d <= 1.35 && Math.abs(this.py - ch.homeY) < 2.2) {
            hazardLabel = 'Candy Guard';
            break;
          }
        }
      }

      if (hazardLabel) {
        soundEngine.playHazardHit();
        this.triggerHitFlash();
        this.spawnBurst(this.px, this.py + 1.4, this.pz, 0xef4444, 14, 1.3);
        if (stats.hasLaserShield && this.shieldCharges > 0) {
          this.shieldCharges = 0;
          this.hitCooldown = 1.25;
          this.syncRunnerEffects();
          this.callbacks.onNotification(`Shield absorbed ${hazardLabel}!`);
        } else {
          this.hitCooldown = 0.85;
          this.respawnAtCheckpoint();
          this.callbacks.onNotification(`Hit ${hazardLabel}! Respawned at Stage Start.`);
        }
      }
    }

    // Fall into void / Lava pit safety respawn
    if (this.py < this.checkpointPos.y - 2.6 || this.py < -10) {
      soundEngine.playHazardHit();
      this.respawnAtCheckpoint();
    }
  }

  private completeStageRun(choice: 'claim' | 'continue' = 'claim', stageNumOverride?: number) {
    const completedStage = stageNumOverride ?? this.loadedStageNumber;
    const worldCompleted = completedStage >= STAGES_PER_WORLD;

    if (choice === 'claim' || worldCompleted) {
      this.stageFinishClaimed = true;
    } else {
      this.clearedGateStages.add(completedStage);
    }

    soundEngine.playVictory();
    this.spawnBurst(this.px, this.py + 2.0, this.pz, 0xfacc15, 18, 1.7);
    this.spawnBurst(this.px, this.py + 2.0, this.pz, 0x22d3ee, 16, 1.6);
    this.spawnBurst(this.px, this.py + 2.0, this.pz, 0x34d399, 14, 1.5);
    this.spawnShockwave(this.px, this.py + 0.15, this.pz, 0xfacc15, 10.5);
    this.spawnShockwave(this.px, this.py + 0.2, this.pz, 0x22d3ee, 7.2);

    const stats = computeDerivedStats(this.save);
    const worldCfg = WORLDS[this.loadedWorldId];
    const stageDef = STAGE_DEFINITIONS[(completedStage - 1) % STAGE_DEFINITIONS.length];
    const stageKey = getStageKey(this.loadedWorldId, completedStage);
    const prevBest = this.save.bestTimes[stageKey];
    const isNewBest = prevBest === undefined || this.runTime < prevBest;
    const nextStageNumber = worldCompleted ? 1 : completedStage + 1;
    const currentMult = this.continueMult;
    const nextContinueMult = Math.min(32, currentMult * 2);
    const winsEarned =
      stats.getStageWinReward(completedStage) *
      currentMult *
      this.getActiveWinMultiplier();

    const finishRunTime = this.runTime;

    // Seamless in-place advance to Stage N+1 along the continuous 16-stage track!
    if (choice === 'continue' && !worldCompleted) {
      this.loadedStageNumber = nextStageNumber;
      const nextSpawn = this.world.stageBounds[nextStageNumber]?.spawnPos;
      if (nextSpawn) {
        this.checkpointPos.copy(nextSpawn);
      }
      this.runTime = 0;
      this.shieldCharges = stats.hasLaserShield ? 1 : 0;
      this.emitHud();
    }

    this.callbacks.onStageVictory({
      worldId: this.loadedWorldId,
      worldName: worldCfg.name,
      stageNumber: completedStage,
      stageTotal: STAGES_PER_WORLD,
      stageName: stageDef.name,
      runTime: finishRunTime,
      isNewBest,
      winsEarned,
      continueMult: currentMult,
      nextContinueMult,
      finishChoice: worldCompleted ? 'claim' : choice,
      speedAtFinish: this.save.speed,
      nextStageNumber,
      worldCompleted,
    });
  }

  private triggerHitFlash() {
    for (const mat of this.runner.hitFlashMaterials) {
      mat.emissive.setHex(0xef4444);
      mat.emissiveIntensity = 1.2;
    }
    window.setTimeout(() => {
      if (this.disposed) return;
      for (const mat of this.runner.hitFlashMaterials) {
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      }
    }, 220);
  }

  private updateRunnerVisuals(dt: number, elapsed: number) {
    this.runner.root.position.set(this.px, this.py, this.pz);
    this.runner.root.rotation.y = this.playerYaw;
    const isTiny = (this.save.activeTikfinityEffects ?? []).includes('tiny');
    const targetScale = THREE.MathUtils.clamp((this.adminWorldState.playerScale || 1) * (isTiny ? 0.45 : 1), 0.32, 3.0);
    const nextScale = THREE.MathUtils.damp(this.runner.root.scale.x, targetScale, 12, dt);
    this.runner.root.scale.setScalar(nextScale);

    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 14, dt);
    const invSquash = 1 / Math.sqrt(this.squashY);
    this.runner.bodyPivot.scale.set(invSquash, this.squashY, invSquash);

    if (this.runner.haloEffect.visible) {
      this.runner.haloEffect.rotation.y = elapsed * 2.4;
    }
    if (this.runner.crownEffect.visible) {
      this.runner.crownEffect.rotation.y = elapsed * 1.4;
      this.runner.crownEffect.position.y = 0.84 + Math.sin(elapsed * 3.2) * 0.08;
    }
    if (this.runner.shieldMesh.visible) {
      this.runner.shieldMesh.rotation.y = -elapsed * 0.8;
    }
    if (this.runner.auraGroup.visible) {
      this.runner.auraGroup.rotation.y = elapsed * 2.8;
    }
    if (this.ownerTagSprite && this.ownerTagSprite.visible) {
      this.ownerTagSprite.position.y = 4.6 + Math.sin(elapsed * 2.8) * 0.12;
      const nowMs = performance.now();
      if (nowMs - this.lastOwnerTagDrawMs >= 42) {
        this.lastOwnerTagDrawMs = nowMs;
        this.drawOwnerNametag(elapsed);
      }
    }

    const horizSpeed = Math.hypot(this.vx, this.vz);
    const isRunningInPlace = this.onGround && this.activeTreadmillMult > 0;
    const isMoving = this.onGround && (horizSpeed > 0.6 || isRunningInPlace);

    if (!this.onGround) {
      // Expressive Jump Launch vs Falling Brace Pose
      const riseFactor = THREE.MathUtils.clamp((this.vy + 4) / 14, 0, 1);
      const targetLeftHip = THREE.MathUtils.lerp(-0.28, -0.82, riseFactor);
      const targetRightHip = THREE.MathUtils.lerp(0.24, 0.42, riseFactor);
      const targetLeftKnee = THREE.MathUtils.lerp(0.32, 1.08, riseFactor);
      const targetRightKnee = THREE.MathUtils.lerp(0.28, 0.42, riseFactor);
      const targetArmX = THREE.MathUtils.lerp(-0.55, -1.65, riseFactor);
      const targetArmFlare = THREE.MathUtils.lerp(0.45, 0.14, riseFactor);
      const targetTorsoX = THREE.MathUtils.lerp(0.14, -0.1, riseFactor);

      this.runner.bodyPivot.position.y = THREE.MathUtils.damp(this.runner.bodyPivot.position.y, 0, 14, dt);
      this.runner.torsoGroup.rotation.x = THREE.MathUtils.damp(this.runner.torsoGroup.rotation.x, targetTorsoX, 12, dt);
      this.runner.torsoGroup.rotation.y = THREE.MathUtils.damp(this.runner.torsoGroup.rotation.y, 0, 10, dt);
      this.runner.head.rotation.x = THREE.MathUtils.damp(this.runner.head.rotation.x, -0.1, 10, dt);

      this.runner.leftLeg.rotation.x = THREE.MathUtils.damp(this.runner.leftLeg.rotation.x, targetLeftHip, 12, dt);
      this.runner.rightLeg.rotation.x = THREE.MathUtils.damp(this.runner.rightLeg.rotation.x, targetRightHip, 12, dt);
      this.runner.leftShin.rotation.x = THREE.MathUtils.damp(this.runner.leftShin.rotation.x, targetLeftKnee, 12, dt);
      this.runner.rightShin.rotation.x = THREE.MathUtils.damp(this.runner.rightShin.rotation.x, targetRightKnee, 12, dt);

      this.runner.leftArm.rotation.x = THREE.MathUtils.damp(this.runner.leftArm.rotation.x, targetArmX, 12, dt);
      this.runner.rightArm.rotation.x = THREE.MathUtils.damp(this.runner.rightArm.rotation.x, targetArmX * 0.85, 12, dt);
      this.runner.leftArm.rotation.z = THREE.MathUtils.damp(this.runner.leftArm.rotation.z, -targetArmFlare, 12, dt);
      this.runner.rightArm.rotation.z = THREE.MathUtils.damp(this.runner.rightArm.rotation.z, targetArmFlare, 12, dt);
      this.runner.leftForearm.rotation.x = THREE.MathUtils.damp(this.runner.leftForearm.rotation.x, -0.55, 12, dt);
      this.runner.rightForearm.rotation.x = THREE.MathUtils.damp(this.runner.rightForearm.rotation.x, -0.55, 12, dt);
    } else if (isMoving) {
      const effectiveSpeed = isRunningInPlace ? 24 : horizSpeed;
      const runBlend = THREE.MathUtils.clamp((effectiveSpeed - 9) / 11, 0, 1);

      const swingAmp = THREE.MathUtils.lerp(0.64, 1.02, runBlend);
      const armAmp = THREE.MathUtils.lerp(0.56, 1.08, runBlend);
      const elbowBend = THREE.MathUtils.lerp(-0.28, -1.05, runBlend);
      const torsoLean = THREE.MathUtils.lerp(0.05, 0.24, runBlend);
      const torsoTwist = THREE.MathUtils.lerp(0.06, 0.14, runBlend);
      const bounceAmp = THREE.MathUtils.lerp(0.08, 0.21, runBlend);

      const phase = this.stridePhase;
      const swing = Math.sin(phase) * swingAmp;
      const leftKneeBend = Math.max(0, Math.sin(phase - 0.55)) * THREE.MathUtils.lerp(0.55, 1.15, runBlend);
      const rightKneeBend = Math.max(0, -Math.sin(phase - 0.55)) * THREE.MathUtils.lerp(0.55, 1.15, runBlend);

      this.runner.bodyPivot.position.y = Math.abs(Math.sin(phase)) * bounceAmp;
      this.runner.torsoGroup.rotation.x = THREE.MathUtils.damp(this.runner.torsoGroup.rotation.x, torsoLean, 14, dt);
      this.runner.torsoGroup.rotation.y = Math.sin(phase) * torsoTwist;
      this.runner.head.rotation.x = THREE.MathUtils.damp(this.runner.head.rotation.x, -torsoLean * 0.65, 12, dt);

      this.runner.leftLeg.rotation.x = swing;
      this.runner.rightLeg.rotation.x = -swing;
      this.runner.leftShin.rotation.x = leftKneeBend;
      this.runner.rightShin.rotation.x = rightKneeBend;

      this.runner.leftArm.rotation.x = -Math.sin(phase) * armAmp;
      this.runner.rightArm.rotation.x = Math.sin(phase) * armAmp;
      this.runner.leftArm.rotation.z = THREE.MathUtils.damp(this.runner.leftArm.rotation.z, -0.06 - runBlend * 0.08, 12, dt);
      this.runner.rightArm.rotation.z = THREE.MathUtils.damp(this.runner.rightArm.rotation.z, 0.06 + runBlend * 0.08, 12, dt);
      this.runner.leftForearm.rotation.x = THREE.MathUtils.damp(this.runner.leftForearm.rotation.x, elbowBend, 14, dt);
      this.runner.rightForearm.rotation.x = THREE.MathUtils.damp(this.runner.rightForearm.rotation.x, elbowBend, 14, dt);
    } else {
      this.runner.bodyPivot.position.y = THREE.MathUtils.damp(this.runner.bodyPivot.position.y, 0, 12, dt);
      this.runner.torsoGroup.rotation.x = THREE.MathUtils.damp(this.runner.torsoGroup.rotation.x, Math.sin(elapsed * 2.2) * 0.02, 10, dt);
      this.runner.torsoGroup.rotation.y = THREE.MathUtils.damp(this.runner.torsoGroup.rotation.y, 0, 10, dt);
      this.runner.head.rotation.x = THREE.MathUtils.damp(this.runner.head.rotation.x, Math.sin(elapsed * 1.4) * 0.04, 8, dt);

      this.runner.leftLeg.rotation.x = THREE.MathUtils.damp(this.runner.leftLeg.rotation.x, 0, 12, dt);
      this.runner.rightLeg.rotation.x = THREE.MathUtils.damp(this.runner.rightLeg.rotation.x, 0, 12, dt);
      this.runner.leftShin.rotation.x = THREE.MathUtils.damp(this.runner.leftShin.rotation.x, 0, 12, dt);
      this.runner.rightShin.rotation.x = THREE.MathUtils.damp(this.runner.rightShin.rotation.x, 0, 12, dt);

      this.runner.leftArm.rotation.x = THREE.MathUtils.damp(this.runner.leftArm.rotation.x, Math.sin(elapsed * 2) * 0.05, 8, dt);
      this.runner.rightArm.rotation.x = THREE.MathUtils.damp(this.runner.rightArm.rotation.x, -Math.sin(elapsed * 2) * 0.05, 8, dt);
      this.runner.leftArm.rotation.z = THREE.MathUtils.damp(this.runner.leftArm.rotation.z, -0.05, 10, dt);
      this.runner.rightArm.rotation.z = THREE.MathUtils.damp(this.runner.rightArm.rotation.z, 0.05, 10, dt);
      this.runner.leftForearm.rotation.x = THREE.MathUtils.damp(this.runner.leftForearm.rotation.x, -0.1, 10, dt);
      this.runner.rightForearm.rotation.x = THREE.MathUtils.damp(this.runner.rightForearm.rotation.x, -0.1, 10, dt);
    }

    if (this.surfaceBelowY > -Infinity) {
      const heightAbove = Math.max(0, this.py - this.surfaceBelowY);
      const shadowScale = THREE.MathUtils.clamp(1 - heightAbove * 0.055, 0.36, 1.0);
      const shadowAlpha = THREE.MathUtils.clamp(0.5 - heightAbove * 0.03, 0.14, 0.5);
      this.contactShadow.visible = true;
      this.contactShadow.position.set(this.px, this.surfaceBelowY + 0.03, this.pz);
      this.contactShadow.scale.setScalar(shadowScale);
      (this.contactShadow.material as THREE.MeshBasicMaterial).opacity = shadowAlpha;
    } else {
      this.contactShadow.visible = false;
    }

    this.keyLight.position.set(this.px + 24, this.py + 42, this.pz + 26);
    this.keyLight.target.position.set(this.px, this.py, this.pz);
    this.keyLight.target.updateMatrixWorld();
  }

  private updatePets(dt: number, elapsed: number) {
    const count = this.petModels.length;
    const horizSpeed = Math.hypot(this.vx, this.vz);
    const speedFactor = THREE.MathUtils.clamp(horizSpeed / 28, 0, 1);
    for (let i = 0; i < count; i++) {
      const pet = this.petModels[i];
      const angle = this.playerYaw + Math.PI + (i - (count - 1) * 0.5) * 0.85;
      const dist = 2.35 + (i % 2) * 0.65 + speedFactor * 0.35;
      const bobFreq = 3.5 + speedFactor * 4.5;
      const targetX = this.px + Math.sin(angle) * dist;
      const targetZ = this.pz + Math.cos(angle) * dist;
      const targetY =
        this.py +
        1.55 +
        (this.onGround ? 0 : 0.25) +
        Math.sin(elapsed * bobFreq + i * 1.4) * (0.28 + speedFactor * 0.14);

      const followDamp = 8.5 + speedFactor * 4.5;
      pet.pos.x = THREE.MathUtils.damp(pet.pos.x, targetX, followDamp, dt);
      pet.pos.y = THREE.MathUtils.damp(pet.pos.y, targetY, 7.5 + speedFactor * 3.0, dt);
      pet.pos.z = THREE.MathUtils.damp(pet.pos.z, targetZ, followDamp, dt);
      pet.group.position.copy(pet.pos);

      const targetYaw = Math.atan2(targetX - pet.pos.x, targetZ - pet.pos.z);
      const blendYaw = horizSpeed > 2.5 ? targetYaw : this.playerYaw;
      let yawDiff = blendYaw - pet.group.rotation.y;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      pet.group.rotation.y = this.playerYaw + yawDiff * 0.25;
      pet.group.rotation.x = THREE.MathUtils.clamp(horizSpeed * 0.014, 0, 0.3);
      pet.group.rotation.z = Math.sin(elapsed * (3.2 + speedFactor * 4) + i) * (0.06 + speedFactor * 0.06);

      const aura = pet.group.getObjectByName('petAura');
      if (aura) {
        aura.rotation.y = elapsed * (2.2 + speedFactor * 3.8) + i;
      }
    }
  }

  private getCachedTrailMat(colorHex: number): THREE.MeshBasicMaterial {
    let mat = this.trailMatCache.get(colorHex);
    if (!mat) {
      if (this.trailMatCache.size >= 24) {
        const firstKey = this.trailMatCache.keys().next().value;
        if (firstKey !== undefined) {
          this.trailMatCache.get(firstKey)?.dispose();
          this.trailMatCache.delete(firstKey);
        }
      }
      mat = new THREE.MeshBasicMaterial({ color: colorHex });
      this.trailMatCache.set(colorHex, mat);
    }
    return mat;
  }

  private getCachedBurstMat(colorHex: number): THREE.MeshBasicMaterial {
    let mat = this.burstMatCache.get(colorHex);
    if (!mat) {
      if (this.burstMatCache.size >= 24) {
        const firstKey = this.burstMatCache.keys().next().value;
        if (firstKey !== undefined) {
          this.burstMatCache.get(firstKey)?.dispose();
          this.burstMatCache.delete(firstKey);
        }
      }
      mat = new THREE.MeshBasicMaterial({ color: colorHex });
      this.burstMatCache.set(colorHex, mat);
    }
    return mat;
  }

  private updateTrailParticles(dt: number, elapsed: number) {
    const trailId = this.save.equippedTrailId;
    const horizSpeed = Math.hypot(this.vx, this.vz);
    if (this.screen === 'playing' && trailId && horizSpeed > 2.2 && this.trailParticles.length < 28) {
      const item = WINS_SHOP_ITEMS.find((i) => i.id === trailId);
      const catTrail = TRAILS_CATALOG.find((t) => t.id === trailId);
      if (item || catTrail) {
        this.trailSpawnAccum += dt;
        if (this.trailSpawnAccum >= 0.075) {
          this.trailSpawnAccum = 0;
          const isRainbow = trailId === 'trail_prism' || Boolean(catTrail?.rainbow);
          if (isRainbow) {
            this.tmpColor.setHSL((Math.floor(elapsed * 12) % 12) / 12, 0.92, 0.56);
          } else {
            this.tmpColor.set(catTrail?.color ?? item?.trailColor ?? '#22d3ee');
          }
          const mat = this.getCachedTrailMat(this.tmpColor.getHex());
          const mesh = new THREE.Mesh(this.trailGeo, mat);
          mesh.position.set(
            this.px + (Math.random() - 0.5) * 0.55,
            this.py + 0.55 + Math.random() * 0.7,
            this.pz + (Math.random() - 0.5) * 0.55,
          );
          this.scene.add(mesh);
          this.trailParticles.push({ mesh, life: 0.42, maxLife: 0.42 });
        }
      }
    }

    for (let i = this.trailParticles.length - 1; i >= 0; i--) {
      const p = this.trailParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.trailParticles.splice(i, 1);
      } else {
        const t = p.life / p.maxLife;
        p.mesh.scale.setScalar(t);
      }
    }
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count: number, speedScale = 1) {
    const budget = Math.min(count, Math.max(0, 64 - this.burstParticles.length));
    if (budget <= 0) return;
    const mat = this.getCachedBurstMat(colorHex);
    for (let i = 0; i < budget; i++) {
      const mesh = new THREE.Mesh(this.burstGeo, mat);
      mesh.position.set(x, y, z);
      const angle = Math.random() * Math.PI * 2;
      const horiz = (2.8 + Math.random() * 5.2) * speedScale;
      const up = (4.2 + Math.random() * 6.0) * speedScale;
      this.scene.add(mesh);
      const maxLife = 0.32 + Math.random() * 0.2;
      this.burstParticles.push({
        mesh,
        vx: Math.cos(angle) * horiz,
        vy: up,
        vz: Math.sin(angle) * horiz,
        life: maxLife,
        maxLife,
      });
    }
  }

  private updateBurstParticles(dt: number) {
    for (let i = this.burstParticles.length - 1; i >= 0; i--) {
      const p = this.burstParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.burstParticles.splice(i, 1);
      } else {
        p.vy -= 22 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += dt * 7;
        p.mesh.rotation.y += dt * 5;
        const t = p.life / p.maxLife;
        p.mesh.scale.setScalar(t);
      }
    }
  }

  private spawnShockwave(x: number, y: number, z: number, colorHex: number, maxScale = 4.2) {
    if (this.shockwaves.length >= 12) {
      const oldest = this.shockwaves.shift();
      if (oldest) {
        this.scene.remove(oldest.mesh);
        oldest.mat.dispose();
      }
    }
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.shockwaveGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(0.4);
    this.scene.add(mesh);
    this.shockwaves.push({ mesh, mat, life: 0.38, maxLife: 0.38, maxScale });
  }

  private updateShockwaves(dt: number) {
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.scene.remove(sw.mesh);
        sw.mat.dispose();
        this.shockwaves.splice(i, 1);
      } else {
        const progress = 1 - sw.life / sw.maxLife;
        const eased = 1 - Math.pow(1 - progress, 2.2);
        sw.mesh.scale.setScalar(0.4 + eased * sw.maxScale);
        sw.mat.opacity = (1 - progress) * 0.82;
      }
    }
  }

  private updateCamera(dt: number, elapsed: number) {
    const horizSpeed = Math.hypot(this.vx, this.vz);
    const speedBoostFov =
      this.screen === 'playing'
        ? this.activeTreadmillMult > 0
          ? 7.5
          : THREE.MathUtils.clamp((horizSpeed - 12) * 0.35, 0, 9.5)
        : 0;
    const crabFovKick = this.crabRaveActive ? this.crabBeatPulse * 1.45 : 0;
    const targetFov = 58 + speedBoostFov + crabFovKick;
    const nextFov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
    if (Math.abs(nextFov - this.camera.fov) > 0.04) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }

    if (this.screen === 'title') {
      this.titlePanAngle += dt * 0.22;
      const rx = Math.sin(this.titlePanAngle) * 28;
      const rz = 24 + Math.cos(this.titlePanAngle) * 12;
      this.camera.position.set(rx, 20 + Math.sin(elapsed * 0.6) * 2, rz);
      this.camera.lookAt(0, 2, -6);
      this.skyDome.position.copy(this.camera.position);
      return;
    }

    const activeTik = this.save.activeTikfinityEffects ?? [];
    const isFirstPerson = activeTik.includes('first_person');
    const isQuake = activeTik.includes('earthquake');
    const effectiveDist = isFirstPerson ? 0.6 : this.camDist;

    _v2.set(this.px, this.py + (isFirstPerson ? 2.75 : 2.2), this.pz);
    this.camTarget.x = THREE.MathUtils.damp(this.camTarget.x, _v2.x, 14, dt);
    this.camTarget.y = THREE.MathUtils.damp(this.camTarget.y, _v2.y, 10, dt);
    this.camTarget.z = THREE.MathUtils.damp(this.camTarget.z, _v2.z, 14, dt);

    const horizDist = Math.cos(this.camPitch) * effectiveDist;
    const vertDist = Math.sin(this.camPitch) * effectiveDist;
    const shakeX = isQuake ? (Math.random() - 0.5) * 0.55 : 0;
    const shakeY = isQuake ? (Math.random() - 0.5) * 0.55 : 0;

    const cx = this.camTarget.x + Math.sin(this.camYaw) * horizDist + shakeX;
    let cy = this.camTarget.y + vertDist + shakeY;
    const cz = this.camTarget.z + Math.cos(this.camYaw) * horizDist;

    // Keep camera smoothly inside the fully-covered hub hall so the overhead cover never blocks view
    if (Math.abs(cx) < 59 && cz > -30 && cz < 49 && cy > 28.5) {
      cy = 28.5;
    }

    this.camera.position.set(cx, cy, cz);
    if (isFirstPerson) {
      this.camera.lookAt(this.px - Math.sin(this.camYaw) * 12, this.py + 2.4, this.pz - Math.cos(this.camYaw) * 12);
    } else {
      this.camera.lookAt(this.camTarget);
    }
    this.skyDome.position.copy(this.camera.position);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);

    disposeBuiltWorld(this.world);
    this.petModels.forEach((p) => this.disposeObjectTree(p.group));
    if (this.rivalMesh) {
      this.scene.remove(this.rivalMesh);
      this.disposeObjectTree(this.rivalMesh);
      this.rivalMesh = null;
    }
    this.fallingEventItems.forEach((item) => this.scene.remove(item.mesh));
    this.tacoShellGeo.dispose();
    this.tacoFillingGeo.dispose();
    this.tacoShellMat.dispose();
    this.tacoLettuceMat.dispose();
    this.tacoMeatMat.dispose();
    this.tacoCheeseMat.dispose();
    this.eventGemGeo.dispose();
    this.eventGemMat.dispose();
    this.eventTrophyGeo.dispose();
    this.eventTrophyMat.dispose();
    this.skyDome.geometry.dispose();
    (this.skyDome.material as THREE.Material).dispose();
    this.trailGeo.dispose();
    this.trailParticles.forEach((p) => this.scene.remove(p.mesh));
    this.trailParticles = [];
    this.trailMatCache.forEach((m) => m.dispose());
    this.trailMatCache.clear();
    soundEngine.setCrabRaveActive(false);
    this.disposeCrabRaveSquad();
    this.shockwaves.forEach((sw) => {
      this.scene.remove(sw.mesh);
      sw.mat.dispose();
    });
    this.shockwaves = [];
    this.shockwaveGeo.dispose();
    this.burstGeo.dispose();
    this.burstParticles.forEach((p) => this.scene.remove(p.mesh));
    this.burstParticles = [];
    this.burstMatCache.forEach((m) => m.dispose());
    this.burstMatCache.clear();
    if (this.ownerTagSprite) {
      this.ownerTagSprite.material.dispose();
      this.ownerTagSprite = null;
    }
    if (this.ownerTagTex) {
      this.ownerTagTex.dispose();
      this.ownerTagTex = null;
    }
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
