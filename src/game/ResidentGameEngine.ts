import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AnomalySystem } from './anomalySystem';
import { HorrorAudioEngine } from './audioEngine';
import { drawWtNoticeCanvas } from './detailTextures';
import { BloodFootprintSystem } from './footprintSystem';
import { createMaterialLibrary, type MaterialLibrary } from './materials';
import { buildApartmentWorld, type ApartmentWorld } from './models/apartmentBuilder';
import { applyBlenderAssets } from './models/blenderAssetLoader';
import { createPostProcessPipeline, type PostProcessPipeline } from './postProcess';
import {
  CHAPTER_TITLES,
  createDynamicRosterDoc,
  createYinRosterDoc,
  ENDINGS,
  KEY_CLUE_IDS,
  OBJECTIVE_TEXT,
  STORY_DOCUMENTS,
  ZONE_LABELS,
} from './storyData';
import { createProceduralTextures, updateCrtStaticCanvas, type ProceduralTextureSet } from './textures';
import type {
  AnomalyStage,
  BoxCollider,
  ChapterId,
  EndingId,
  GamePhase,
  GameSettings,
  HudSnapshot,
  ZoneId,
} from './types';
import {
  createInitialColliders,
  EYE_HEIGHT,
  findWalkableAt,
  resolvePlayerMovement,
  Y_1F,
  Y_4F,
  Y_RF,
  type FloorSample,
} from './worldLayout';

const NG_PLUS_STORAGE_KEY = 'resident404_ng_plus';

const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _lookDir = new THREE.Vector3();
const _tmpPos = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class ResidentGameEngine {
  private readonly mount: HTMLElement;
  private readonly onHudUpdate: (snap: HudSnapshot) => void;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly textures: ProceduralTextureSet;
  private readonly materials: MaterialLibrary;
  private readonly world: ApartmentWorld;
  private readonly postProcess: PostProcessPipeline | null;
  private readonly audio: HorrorAudioEngine;
  private readonly anomaly: AnomalySystem;
  private readonly footprints: BloodFootprintSystem;
  private readonly flashlight: THREE.SpotLight;
  private readonly flashlightTarget: THREE.Object3D;
  private readonly raycaster = new THREE.Raycaster();
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly fillLight: THREE.DirectionalLight;
  private readonly customGltfGroup = new THREE.Group();

  // Loop & lifecycle
  private frameId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;
  private lastHudPush = 0;
  private crtTimer = 0;

  // Game state
  private phase: GamePhase = 'title';
  private chapter: ChapterId = 'ch1';
  private zone: ZoneId = 'lobby';
  private anomalyStage: AnomalyStage = 0;
  private colliders: BoxCollider[] = createInitialColliders();
  private docsCollected = new Set<string>();
  private keysCollected = new Set<string>();
  private activeDocId: string | null = null;
  private activeEndingId: EndingId | null = null;
  private playTimeSeconds = 0;
  private ngPlusCycle = false;
  private rosterMode: 'normal' | 'anomaly_404' | 'ng_plus' = 'normal';
  private settings: GameSettings = {
    volume: 0.72,
    sensitivity: 1.0,
    brightness: 1.16,
    muted: false,
  };

  // Interactive progress flags
  private mailbox402Opened = false;
  private mailbox404Opened = false;
  private door402Open = false;
  private door402TargetAngle = 0;
  private doorRooftopOpen = false;
  private doorRooftopTargetAngle = 0;
  private door1FOpen = false;
  private door1FTargetAngle = 0;
  private door4FOpen = false;
  private door4FTargetAngle = 0;
  private waterTowerUnlocked = false;
  private doorWaterTowerOpen = false;
  private doorWaterTowerTargetAngle = 0;
  private wtExitUpOpen = false;
  private wtExitUpTargetAngle = 0;
  private wtExitDownOpen = false;
  private wtExitDownTargetAngle = 0;
  private waterTowerLoopActive = false;
  private waterTowerLoopCount = 0;
  private wtLoopTransitionTimer = 0;
  private wtLoopPendingDir: 'up' | 'down' | 'entry' | 'main_stair' | null = null;
  private wtFadeAlpha = 0;
  private wtDistantSoundTimer = 6.0;
  private bloodEventStarted = false;
  private knock217Played = false;
  private pendingKnock217 = false;
  private checkedDoorAfterKnock = false;
  private phone402Ringing = false;
  private phone402Answered = false;
  private chenTalkCount = 0;
  private breakerFlipped = false;
  private floor404LoopCount = 0;
  private loopCooldown = 0;
  private tvMode: 'off' | 'static' | 'message' = 'off';
  private residentVanishCooldown = 0;
  private entryDateStr = '';
  private rooftopAscendedFromLoop4 = false;
  private loop4BlackoutPhase: 'none' | 'dark' | 'fade_in' = 'none';
  private loop4BlackoutTimer = 0;
  private loop4VoicePlayed = false;
  // Audio event diff trackers
  private lastAudioZone: ZoneId = 'lobby';
  private lastAudioAnomalyStage: AnomalyStage = 0;
  private lastAudioBlackout = false;

  // Player kinematics
  private playerX = 0.25;
  private playerY = Y_1F;
  private playerZ = -3.6;
  private yaw = Math.PI; // looking toward +Z (Lobby interior + Stairwell!)
  private pitch = -0.04;
  private bobTime = 0;
  private bobStrength = 0;
  private velX = 0;
  private velZ = 0;
  private footstepAccum = 0;
  private flashlightOn = true;
  private battery = 1.0;
  private culledPointLights: Array<{
    light: THREE.PointLight;
    worldY: number;
    baseIntensity: number;
    isFixture: boolean;
  }> = [];
  private lastLightCullY = Number.NaN;
  private lastHudSignature = '';

  // Input state
  private keys = new Set<string>();
  private pointerLocked = false;
  private isDragging = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  // Mobile touch joystick & look-swipe state
  private touchMoveX = 0; // -1..1 (strafe)
  private touchMoveY = 0; // -1..1 (forward/back, +1 forward)
  private touchSprint = false;
  private lookTouchId: number | null = null;
  private lastTouchX = 0;
  private lastTouchY = 0;
  private hoveredId: string | null = null;
  private hoveredLabel: string | null = null;
  private hoveredEnabled = true;

  // Transient copy
  private subtitle: string | null = null;
  private speaker: string | null = null;
  private subtitleTimer = 0;
  private notification: string | null = null;
  private notificationTimer = 0;

  constructor(mount: HTMLElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.mount = mount;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareGl();

    const width = Math.max(1, mount.clientWidth || window.innerWidth);
    const height = Math.max(1, mount.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.settings.brightness;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(width, height);
    mount.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x101c22);
    this.scene.fog = new THREE.FogExp2(0x101c22, 0.032);

    // Balanced studio env map so cold light glints softly off glazed green tiles, stainless steel & terrazzo
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.30;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.12, 120);
    this.scene.add(this.camera);

    // Chilly pale blue-cyan ambient so every surface is clearly readable yet unmistakably cold & unsettling
    this.hemiLight = new THREE.HemisphereLight(0x7cb8cc, 0x223036, 0.92);
    this.scene.add(this.hemiLight);
    this.fillLight = new THREE.DirectionalLight(0x88c0d4, 0.42);
    this.fillLight.position.set(6, 12, -8);
    this.scene.add(this.fillLight);

    // Player flashlight (gentle beam that reveals dark corners without blowing out papers)
    this.flashlight = new THREE.SpotLight(0xf3e4c8, 5.4, 20, Math.PI / 5.0, 0.75, 1.35);
    this.flashlight.castShadow = !this.isSoftwareGl;
    this.flashlight.shadow.mapSize.set(512, 512);
    this.flashlight.shadow.bias = -0.0005;
    this.flashlightTarget = new THREE.Object3D();
    this.flashlight.target = this.flashlightTarget;
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlightTarget);
    this.flashlight.position.set(0.18, -0.14, 0.0);
    this.flashlightTarget.position.set(0, -0.06, -4.0);

    // Build textures, materials & 5-zone apartment world
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);
    this.materials = createMaterialLibrary(this.textures, maxAniso);
    this.world = buildApartmentWorld(this.materials, maxAniso);
    this.scene.add(this.world.root);
    this.world.root.updateMatrixWorld(true);
    this.collectCulledLightsAndTrimShadows();
    this.customGltfGroup.name = 'Custom_Blender_Assets';
    this.scene.add(this.customGltfGroup);
    // Keep only the unified Water Tower / Rooftop key (on 4F shoe cabinet)
    this.world.rooftopKeyMesh.visible = false;

    // Apply NG+ cycle state from localStorage right on boot
    try {
      this.ngPlusCycle = window.localStorage.getItem(NG_PLUS_STORAGE_KEY) === '1';
    } catch {
      this.ngPlusCycle = false;
    }
    this.applyRosterMode(this.ngPlusCycle ? 'ng_plus' : 'normal');

    // Load genuine Blender 4.2 exported GLB models asynchronously (graceful procedural fallback)
    void applyBlenderAssets(this.world, maxAniso).then(() => {
      if (this.disposed) return;
      this.world.root.updateMatrixWorld(true);
      this.trimSmallShadows(this.world.root);
      if (!this.isSoftwareGl) {
        this.renderer.compile(this.scene, this.camera);
      }
    });

    // Initial CRT off texture
    updateCrtStaticCanvas(this.textures.crtCanvas, this.textures.crtTexture, 'off', 0);

    // GPU Post-Processing (skipped only on software WebGL to avoid stalling)
    this.postProcess = this.isSoftwareGl
      ? null
      : createPostProcessPipeline(this.renderer, this.scene, this.camera, width, height);

    this.audio = new HorrorAudioEngine();
    this.audio.startVoicePreload();
    this.anomaly = new AnomalySystem();
    this.audio.registerFixtures(this.world.fixtures);
    this.anomaly.onFixtureUpdate = (fixture, live) => {
      this.audio.syncFixtureFromAnomaly(fixture, live);
    };
    this.footprints = new BloodFootprintSystem(maxAniso);
    this.scene.add(this.footprints.group);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.syncCameraTransform();
    this.pushHud(true);
    this.lastTime = performance.now();
    this.tick();
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);

    const dom = this.renderer.domElement;
    dom.style.touchAction = 'none';
    dom.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    dom.addEventListener('touchstart', this.handleTouchStart, { passive: false });
    dom.addEventListener('touchmove', this.handleTouchMove, { passive: false });
    dom.addEventListener('touchend', this.handleTouchEnd);
    dom.addEventListener('touchcancel', this.handleTouchEnd);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handleResize = () => {
    if (this.disposed) return;
    const width = Math.max(1, this.mount.clientWidth || window.innerWidth);
    const height = Math.max(1, this.mount.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(width, height);
    this.postProcess?.resize(width, height);
  };

  private handlePointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.pushHud(true);
  };

  private handleMouseDown = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.isDragging = true;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
    // Try pointer lock first; seamlessly falls back to drag-look inside sandboxed iframes
    if (!this.pointerLocked && e.button === 0) {
      try {
        const res = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {
        // Fallback drag look remains active
      }
    }
  };

  private handleMouseUp = () => {
    this.isDragging = false;
  };

  private handleMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    const sens = 0.0022 * this.settings.sensitivity;
    if (this.pointerLocked) {
      this.yaw -= e.movementX * sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * sens, -1.25, 1.25);
    } else if (this.isDragging) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.yaw -= dx * sens * 1.35;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens * 1.35, -1.25, 1.25);
    }
  };

  private handleTouchStart = (e: TouchEvent) => {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    if (this.lookTouchId !== null) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    e.preventDefault();
    this.lookTouchId = touch.identifier;
    this.lastTouchX = touch.clientX;
    this.lastTouchY = touch.clientY;
  };

  private handleTouchMove = (e: TouchEvent) => {
    if (this.phase !== 'playing' || this.lookTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.lookTouchId) {
        e.preventDefault();
        const dx = t.clientX - this.lastTouchX;
        const dy = t.clientY - this.lastTouchY;
        this.lastTouchX = t.clientX;
        this.lastTouchY = t.clientY;
        const sens = 0.0046 * this.settings.sensitivity;
        this.yaw -= dx * sens;
        this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens, -1.25, 1.25);
        break;
      }
    }
  };

  private handleTouchEnd = (e: TouchEvent) => {
    if (this.lookTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === this.lookTouchId) {
        this.lookTouchId = null;
        break;
      }
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    this.keys.add(code);

    if (code === 'Escape') {
      if (this.phase === 'reading' || this.phase === 'choice') {
        this.closeModal();
      } else if (this.phase === 'playing') {
        this.pauseGame();
      } else if (this.phase === 'paused') {
        this.resumeGame();
      }
      return;
    }

    if (this.phase === 'playing') {
      if (code === 'KeyF') {
        this.toggleFlashlight();
      } else if (code === 'KeyE') {
        this.triggerInteract();
      } else if (code === 'KeyJ' || code === 'Tab') {
        e.preventDefault();
        this.openJournal();
      }
    } else if (this.phase === 'reading' && (code === 'KeyE' || code === 'KeyJ' || code === 'Tab')) {
      e.preventDefault();
      this.closeModal();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  // =========================================================================
  // PUBLIC API FOR REACT SHELL
  // =========================================================================
  public startGame() {
    this.audio.unlock();
    this.resetState();
    this.phase = 'playing';
    const openingLine = this.ngPlusCycle
      ? '……總覺得已經來過這裡很多次了。先看看一樓住戶名單吧。'
      : '外婆走了，我回到安和公寓整理遺物。先看看一樓住戶名單和公告欄吧。';
    this.showSubtitle(openingLine, 5.4, '林佑安');
    this.showNotification(CHAPTER_TITLES.ch1, 3.6);
    this.pushHud(true);
    try {
      const res = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (res && typeof res.catch === 'function') res.catch(() => {});
    } catch {
      // ignore
    }
  }

  public restartGame() {
    this.startGame();
  }

  public pauseGame() {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.audio.onGameEvent({ type: 'paused', paused: true });
    this.keys.clear();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.pushHud(true);
  }

  public resumeGame() {
    if (this.phase !== 'paused') return;
    this.audio.unlock();
    this.audio.onGameEvent({ type: 'paused', paused: false });
    this.phase = 'playing';
    this.pushHud(true);
  }

  public openJournal() {
    if (this.phase !== 'playing') return;
    const list = Array.from(this.docsCollected);
    this.activeDocId = list[list.length - 1] ?? null;
    this.phase = 'reading';
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.pushHud(true);
  }

  public selectDocument(docId: string) {
    if (this.docsCollected.has(docId)) {
      this.activeDocId = docId;
      this.audio.stopVoice(true);
      this.audio.playPaperRustle();
      this.pushHud(true);
    }
  }

  public playTapeDoc(docId: string) {
    if (docId === 'doc_tape_1998') {
      this.audio.playCassettePlay();
      this.audio.playVoice('grandma_tape_1998', { cassette: true, delaySec: 0.45 });
    } else if (docId === 'doc_rooftop_tape') {
      this.audio.playCassettePlay();
      this.audio.playVoice('grandma_rooftop_tape', {
        cassette: true,
        delaySec: 0.45,
        onEnded: () => {
          if (!this.disposed) this.audio.playTapeCutoff();
        },
      });
    }
  }

  public stopTapeVoice() {
    this.audio.stopVoice(true);
  }

  public closeModal() {
    this.audio.stopVoice(true);
    this.activeDocId = null;
    if (this.phase === 'reading' || this.phase === 'choice') {
      this.phase = 'playing';
      if (this.pendingKnock217 && !this.knock217Played) {
        this.pendingKnock217 = false;
        this.fireKnock217Event();
      }
      this.pushHud(true);
    }
  }

  public chooseEnding(endingId: EndingId) {
    this.audio.playClick();
    if (endingId === 'release') {
      this.audio.setPhoneRinging(false);
      this.audio.playCassettePlay();
      this.showNotification('封閉儀式完成……磁帶仍發出一聲輕響。');
    } else if (endingId === 'assimilation') {
      this.audio.playAnomalySting();
      this.world.resident.setPose('ending_close');
      try {
        window.localStorage.setItem(NG_PLUS_STORAGE_KEY, '1');
      } catch {
        // ignore storage errors
      }
      this.ngPlusCycle = true;
    }
    this.triggerEnding(endingId);
  }

  public updateSettings(partial: Partial<GameSettings>) {
    const prevVols = this.settings.audioVolumes ?? {
      ambient: 0.8,
      sfx: 0.85,
      footsteps: 0.85,
      electrical: 0.75,
    };
    this.settings = {
      ...this.settings,
      ...partial,
      audioVolumes: partial.audioVolumes
        ? { ...prevVols, ...partial.audioVolumes }
        : prevVols,
    };
    this.audio.setVolume(this.settings.volume, this.settings.muted);
    if (this.settings.audioVolumes) {
      this.audio.setCategoryVolume('ambient', this.settings.audioVolumes.ambient);
      this.audio.setCategoryVolume('sfx', this.settings.audioVolumes.sfx);
      this.audio.setCategoryVolume('footsteps', this.settings.audioVolumes.footsteps);
      this.audio.setCategoryVolume('electrical', this.settings.audioVolumes.electrical);
    }
    this.renderer.toneMappingExposure = this.settings.brightness;
    this.pushHud(true);
  }

  public toggleFlashlight() {
    if (this.battery <= 0.01 && !this.flashlightOn) return;
    this.flashlightOn = !this.flashlightOn;
    this.audio.playClick();
    this.pushHud(true);
  }

  /** Mobile virtual joystick input: x = strafe (-1..1), y = forward (+1..-1) */
  public setTouchMove(x: number, y: number, sprint = false) {
    this.touchMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMoveY = THREE.MathUtils.clamp(y, -1, 1);
    this.touchSprint = sprint;
  }

  public triggerInteractAction() {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.triggerInteract();
  }

  /** Export the actual live 3D apartment scene to a genuine Blender-ready .glb file */
  public exportSceneGlb() {
    const exporter = new GLTFExporter();
    this.showNotification('正在匯出 3D 場景為 GLB...');
    exporter.parse(
      this.world.root,
      (result) => {
        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'resident404_apartment.glb';
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          this.showNotification('已匯出 resident404_apartment.glb（可直接匯入 Blender）');
        }
      },
      () => {
        this.showNotification('匯出失敗，請重試。');
      },
      { binary: true },
    );
  }

  /** Load an external Blender .glb/.gltf model directly into the live 3D scene */
  public importCustomGlb(file: File) {
    const url = URL.createObjectURL(file);
    const loader = new GLTFLoader();
    loader.load(
      url,
      (gltf) => {
        this.customGltfGroup.clear();
        const model = gltf.scene;
        model.position.set(this.playerX, this.playerY, this.playerZ - 1.5);
        this.customGltfGroup.add(model);
        URL.revokeObjectURL(url);
        this.showNotification(`已載入自訂 3D 模型：${file.name}`);
      },
      undefined,
      () => {
        URL.revokeObjectURL(url);
        this.showNotification('無法讀取該 GLB/GLTF 檔案。');
      },
    );
  }

  private applyRosterMode(mode: 'normal' | 'anomaly_404' | 'ng_plus') {
    this.rosterMode = mode;
    this.materials.rosterBoard.map =
      mode === 'ng_plus'
        ? this.textures.rosterNgPlusMap
        : mode === 'anomaly_404'
          ? this.textures.rosterAnomalyMap
          : this.textures.rosterNormalMap;
    this.materials.rosterBoard.needsUpdate = true;
  }

  private setChapter(next: ChapterId) {
    if (this.chapter === next) return;
    this.chapter = next;
    this.audio.onGameEvent({ type: 'chapter_change', chapter: next });
    this.showNotification(CHAPTER_TITLES[next], 3.8);
    this.pushHud(true);
  }

  private hasAllKeyClues(): boolean {
    return KEY_CLUE_IDS.every((id) => this.docsCollected.has(id));
  }

  private resetState() {
    this.chapter = 'ch1';
    this.zone = 'lobby';
    this.anomalyStage = 0;
    this.colliders = createInitialColliders();
    this.docsCollected.clear();
    this.keysCollected.clear();
    this.activeDocId = null;
    this.activeEndingId = null;
    this.audio.stopVoice();
    this.playTimeSeconds = 0;
    this.velX = 0;
    this.velZ = 0;
    this.bobStrength = 0;
    this.lastLightCullY = Number.NaN;
    this.lastHudSignature = '';

    try {
      this.ngPlusCycle = window.localStorage.getItem(NG_PLUS_STORAGE_KEY) === '1';
    } catch {
      this.ngPlusCycle = false;
    }
    this.applyRosterMode(this.ngPlusCycle ? 'ng_plus' : 'normal');

    this.mailbox402Opened = false;
    this.mailbox404Opened = false;
    this.door402Open = false;
    this.door402TargetAngle = 0;
    this.doorRooftopOpen = false;
    this.doorRooftopTargetAngle = 0;
    this.door1FOpen = false;
    this.door1FTargetAngle = 0;
    this.door4FOpen = false;
    this.door4FTargetAngle = 0;
    this.waterTowerUnlocked = false;
    this.doorWaterTowerOpen = false;
    this.doorWaterTowerTargetAngle = 0;
    this.wtExitUpOpen = false;
    this.wtExitUpTargetAngle = 0;
    this.wtExitDownOpen = false;
    this.wtExitDownTargetAngle = 0;
    this.waterTowerLoopActive = false;
    this.waterTowerLoopCount = 0;
    this.wtLoopTransitionTimer = 0;
    this.wtLoopPendingDir = null;
    this.wtFadeAlpha = 0;
    this.wtDistantSoundTimer = 6.0;
    this.bloodEventStarted = false;
    this.footprints.reset();
    this.knock217Played = false;
    this.pendingKnock217 = false;
    this.checkedDoorAfterKnock = false;
    this.phone402Ringing = false;
    this.phone402Answered = false;
    this.chenTalkCount = 0;
    this.breakerFlipped = false;
    this.floor404LoopCount = 0;
    this.loopCooldown = 0;
    this.tvMode = 'off';
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    this.entryDateStr = `${d.getFullYear()} 年 ${pad(d.getMonth() + 1)} 月 ${pad(d.getDate())} 日`;
    this.rooftopAscendedFromLoop4 = false;
    this.loop4BlackoutPhase = 'none';
    this.loop4BlackoutTimer = 0;
    this.loop4VoicePlayed = false;
    this.audio.setPhoneRinging(false);
    this.audio.onGameEvent({ type: 'reset' });
    this.lastAudioZone = 'lobby';
    this.lastAudioAnomalyStage = 0;
    this.lastAudioBlackout = false;

    // Reset world visuals
    this.world.mailbox402Pivot.rotation.y = 0;
    this.world.mailbox404Pivot.rotation.y = 0;
    this.world.key402Mesh.visible = true;
    this.world.letter404Mesh.visible = true;
    this.world.door402.hinge.rotation.y = 0;
    this.world.doorRooftop.hinge.rotation.y = 0;
    this.world.door1FHall.hinge.rotation.y = 0;
    this.world.door4FHall.hinge.rotation.y = 0;
    this.world.doorWaterTower.hinge.rotation.y = 0;
    this.world.wtPadlockMesh.visible = true;
    this.world.doorWtExitUp.hinge.rotation.y = 0;
    this.world.doorWtExitDown.hinge.rotation.y = 0;
    this.world.doorWtExitUp.setDoorplate('4F', false);
    this.world.doorWtExitDown.setDoorplate('4F', false);
    this.world.waterTowerKeyMesh.visible = true;
    for (const p of [...this.world.wtAnomalyPropsUp, ...this.world.wtAnomalyPropsDown]) {
      p.visible = false;
    }
    drawWtNoticeCanvas(this.world.detailTextures.wtNoticeCanvas, this.world.detailTextures.wtNoticeMap, 0);
    this.world.door401.setDoorplate('401', false);
    this.world.door402.setDoorplate('402', false);
    this.world.door403.setDoorplate('403', false);
    this.world.door404WallBlank.visible = true;
    this.world.door404Manifest.group.visible = false;
    this.world.wardrobeDoorPivot.rotation.y = 0;
    this.world.anomalyChair.position.set(0.35, 3.6, -9.8);
    this.world.anomalyChair.rotation.set(0, 0, 0);
    this.world.clockMesh.material = this.materials.clockMat;
    this.materials.clockMat.map = this.textures.clockNormalMap;
    this.materials.clockMat.needsUpdate = true;
    this.world.rooftopKeyMesh.visible = false;
    this.world.key404Mesh.visible = true;
    this.world.breakerLeverPivot.rotation.x = 0;
    this.world.breakerIndicatorMat.color.setHex(0x38d874);
    this.world.breakerIndicatorMat.emissive.setHex(0x26b05c);
    this.world.shutterMesh.position.y = 1.45;
    // Keep 404 resident hidden in early Chapter 1!
    this.world.resident.setPose('hidden');
    updateCrtStaticCanvas(this.textures.crtCanvas, this.textures.crtTexture, 'off', 0);
    this.materials.crtScreenMat.emissiveIntensity = 0.08;
    this.world.tvGlowLight.intensity = 0;

    // Reset player spawn inside 1F Lobby (Y = Y_1F = -7.2)
    this.playerX = 0.25;
    this.playerY = Y_1F;
    this.playerZ = -3.6;
    this.yaw = Math.PI;
    this.pitch = -0.04;
    this.flashlightOn = true;
    this.battery = 1.0;
    this.keys.clear();
  }

  private getCurrentObjective(): string {
    if (this.chapter === 'ch5' || (this.zone === 'floor_404' && this.playerZ < -20.5)) {
      return OBJECTIVE_TEXT.sanctum;
    }
    if (this.zone === 'floor_404') return OBJECTIVE_TEXT.loopCorridor;
    if (this.breakerFlipped) return OBJECTIVE_TEXT.enter404;
    if (this.keysCollected.has('key_404')) return OBJECTIVE_TEXT.flipBreaker;
    if (this.rooftopAscendedFromLoop4 || this.chapter === 'ch4') return OBJECTIVE_TEXT.inspectShrine;
    if (this.waterTowerLoopActive) return OBJECTIVE_TEXT.wtLoopActive;
    if (this.chapter === 'ch3' || this.keysCollected.has('key_water_tower')) {
      return OBJECTIVE_TEXT.goToRooftop;
    }
    if (this.chapter === 'ch2') return OBJECTIVE_TEXT.talkChen;
    if (this.knock217Played && !this.checkedDoorAfterKnock) return OBJECTIVE_TEXT.waitKnock;
    if (this.phone402Ringing) return OBJECTIVE_TEXT.answerPhone;
    if (this.zone === 'room_402') return OBJECTIVE_TEXT.inspectRoom;
    if (this.keysCollected.has('key_402')) return OBJECTIVE_TEXT.goTo402;
    if (this.docsCollected.has('doc_notice') || this.docsCollected.has('doc_roster')) {
      return OBJECTIVE_TEXT.get402Key;
    }
    return OBJECTIVE_TEXT.start;
  }

  private showSubtitle(text: string, duration = 4.4, speaker: string | null = null) {
    this.subtitle = text;
    this.speaker = speaker;
    this.subtitleTimer = duration;
    this.pushHud(true);
  }

  private showNotification(text: string, duration = 3.2) {
    this.notification = text;
    this.notificationTimer = duration;
    this.pushHud(true);
  }

  private setColliderActive(id: string, active: boolean) {
    const col = this.colliders.find((c) => c.id === id);
    if (col) col.active = active;
  }

  private triggerEnding(id: EndingId) {
    this.activeEndingId = id;
    this.phase = 'ending';
    this.audio.setPhoneRinging(false);
    this.keys.clear();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.pushHud(true);
  }

  // =========================================================================
  // INTERACTIONS & STORY PROGRESSION
  // =========================================================================
  private getInteractDescriptor(id: string): { label: string; enabled: boolean } {
    switch (id) {
      case 'notice_board':
        return { label: '閱讀社區公告', enabled: true };
      case 'doc_roster':
        return {
          label:
            this.rosterMode === 'ng_plus'
              ? '查看住戶名單（404 林佑安）'
              : this.rosterMode === 'anomaly_404'
                ? '查看變動的住戶名單（出現 404）'
                : '查看安和公寓住戶名單',
          enabled: true,
        };
      case 'npc_chen':
        return { label: '與管理員陳伯交談', enabled: true };
      case 'mailbox_402':
        return this.mailbox402Opened
          ? { label: '402 號信箱（已空）', enabled: false }
          : { label: '打開 402 號信箱', enabled: true };
      case 'mailbox_404':
        return {
          label: this.mailbox404Opened ? '重讀 404 號退信' : '檢查角落鏽蝕的信箱縫隙',
          enabled: true,
        };
      case 'door_1f_hall':
        return this.door1FOpen
          ? { label: '關閉一樓樓梯間鐵門', enabled: true }
          : { label: '打開一樓樓梯間鐵門（往 2F–4F）', enabled: true };
      case 'door_2f_hall':
        return { label: '2F 住戶區（上鎖・201／202 室）', enabled: true };
      case 'door_3f_hall':
        return { label: '3F 住戶區（上鎖・301／302 室）', enabled: true };
      case 'door_4f_hall':
        return this.door4FOpen
          ? { label: '關閉四樓走廊鐵門', enabled: true }
          : { label: '打開四樓走廊鐵門（401–403 室）', enabled: true };
      case 'key_water_tower':
        return this.keysCollected.has('key_water_tower')
          ? { label: '已取得頂樓水塔鑰匙', enabled: false }
          : { label: '拾取頂樓水塔鑰匙', enabled: true };
      case 'door_water_tower':
        if (this.waterTowerLoopActive && this.zone === 'water_tower_stairs') {
          return { label: '推開出口門返回四樓', enabled: true };
        }
        if (this.waterTowerUnlocked) {
          return this.doorWaterTowerOpen
            ? { label: '關閉水塔樓梯門', enabled: true }
            : { label: '打開水塔樓梯門', enabled: true };
        }
        return this.keysCollected.has('key_water_tower')
          ? { label: '用鑰匙解鎖頂樓水塔門', enabled: true }
          : { label: '頂樓水塔入口（鎖定・需要頂樓水塔鑰匙）', enabled: true };
      case 'wt_exit_up':
        return { label: '打開上方出口門', enabled: true };
      case 'wt_exit_down':
        return { label: '打開下方出口門', enabled: true };
      case 'door_401':
        return {
          label: this.anomalyStage >= 2 ? '404 號鐵門（反鎖）' : '401 室（反鎖）',
          enabled: true,
        };
      case 'door_403':
        return {
          label: this.anomalyStage >= 2 ? '404 號鐵門（反鎖）' : '403 室（反鎖）',
          enabled: true,
        };
      case 'door_402':
        if (this.door402Open) return { label: '關閉 402 號門', enabled: true };
        return this.keysCollected.has('key_402')
          ? { label: '打開 402 號房門', enabled: true }
          : { label: '需要鑰匙（回一樓 402 信箱取得）', enabled: true };
      case 'doc_grandma_diary':
        return { label: '閱讀外婆的日記（1998）', enabled: true };
      case 'doc_old_photo':
        return { label: '查看四樓走廊老照片', enabled: true };
      case 'doc_tape_1998':
        return { label: '播放外婆的舊錄音帶', enabled: true };
      case 'doc_old_roster_grandma':
        return { label: '查看外婆的舊住戶名冊', enabled: true };
      case 'doc_torn_record':
        return { label: '查看被撕掉的住戶紀錄', enabled: true };
      case 'doc_warning_letter':
        return { label: '閱讀門邊的手寫信', enabled: true };
      case 'doc_pudu_notice':
        return { label: '閱讀 1998 年中元普渡舊公告', enabled: true };
      case 'doc_dijizhu_note':
        return { label: '查看矮凳與紙條（地基主祭痕）', enabled: true };
      case 'key_rooftop':
        return this.keysCollected.has('key_rooftop')
          ? { label: '已取得頂樓鑰匙', enabled: false }
          : { label: '拾取頂樓鐵門鑰匙', enabled: true };
      case 'phone_402':
        if (this.phone402Ringing) return { label: '接聽轉盤電話', enabled: true };
        return {
          label: this.phone402Answered ? '電話已斷線（傳來電流聲）' : '舊轉盤電話',
          enabled: true,
        };
      case 'door_rooftop':
        if (this.doorRooftopOpen) return { label: '頂樓水塔鐵門（已開啟）', enabled: false };
        if (this.waterTowerLoopActive && !this.rooftopAscendedFromLoop4) {
          return { label: '推開鐵門前往頂樓水塔', enabled: true };
        }
        return { label: '通往頂樓水塔（需要頂樓水塔鑰匙）', enabled: true };
      case 'doc_pudu_photo':
        return { label: '查看 1998 年中元普渡舊照片', enabled: true };
      case 'doc_talisman':
        return { label: '檢視褪色的符令（翻看背面）', enabled: true };
      case 'doc_rooftop_tape':
        return { label: '播放水塔旁的錄音帶', enabled: true };
      case 'doc_caretaker_log':
        return { label: '閱讀陳伯的封存紀錄', enabled: true };
      case 'key_404':
        return this.keysCollected.has('key_404')
          ? { label: '已取得 404 銅鑰匙', enabled: false }
          : { label: '拾取 404 銅鑰匙與鐵捲門插銷', enabled: true };
      case 'rooftop_breaker':
        if (this.breakerFlipped) return { label: '總電源閘刀（已重啟）', enabled: false };
        return { label: '拉下頂樓總電源開關', enabled: true };
      case 'door_404_enter':
        return this.keysCollected.has('key_404')
          ? { label: '打開不存在的 404 鐵門', enabled: true }
          : { label: '需要生鏽的 404 銅鑰匙', enabled: false };
      case 'door_404_return':
        return { label: '返回四樓走廊', enabled: true };
      case 'doc_yin_roster':
        return { label: '翻開暗黃線裝簿（住戶名冊）', enabled: true };
      case 'doc_xiulan_letter':
        return { label: '閱讀外婆最後留下的資料', enabled: true };
      case 'phone_404_final':
        return { label: '面對 404 號的最終抉擇', enabled: true };
      case 'exit_shutter':
        return this.keysCollected.has('key_404')
          ? { label: '解除鎖栓並離開安和公寓', enabled: true }
          : { label: '鐵捲門已鎖（需頂樓解除插銷）', enabled: false };
      default:
        return { label: '檢查', enabled: false };
    }
  }

  private maybeTrigger217Knock() {
    if (this.knock217Played || this.pendingKnock217) return;
    // Wait until player has inspected at least 2 clues in 402 so Chapter 1 feels unhurried
    const ch1In402 = [
      'doc_old_roster_grandma',
      'doc_old_photo',
      'doc_torn_record',
      'doc_tape_1998',
      'doc_warning_letter',
      'doc_grandma_diary',
    ].filter((k) => this.docsCollected.has(k)).length;
    if (ch1In402 < 2) return;

    // Wait until the player closes the document/tape so the knock & blackout land in full view
    if (this.phase === 'reading') {
      this.pendingKnock217 = true;
      return;
    }

    this.fireKnock217Event();
  }

  private fireKnock217Event() {
    if (this.knock217Played) return;
    this.knock217Played = true;
    this.audio.playDoorKnock(0.45);
    this.audio.playVoice('stranger_knock_217', {
      muffledDoor: true,
      pan: 0.45,
      delaySec: 1.15,
    });
    this.anomaly.triggerBlackout(0.95, () => {
      // Gently shut Door 402 during the blink so checking outside reliably plays the Ch.1 climax
      this.door402Open = false;
      this.door402TargetAngle = 0;
      this.setColliderActive('col_door_402', true);
      this.materials.clockMat.map = this.textures.clockAnomalyMap;
      this.materials.clockMat.needsUpdate = true;
      if (!this.ngPlusCycle) {
        this.applyRosterMode('anomaly_404');
      }
    });
    this.showSubtitle('「請問……這裡是 404 號嗎？」', 6.4, '門外的陌生聲音');
    this.showNotification('凌晨 02:17 — 去 402 門口查看');
  }

  private checkChapter3Advance() {
    // Ch.3 formally begins when entering the Water Tower infinite stairwell loop.
    // Keep this helper as a gentle nudge if the player finishes 402 exploration early.
    if (
      this.chapter === 'ch2' &&
      this.docsCollected.has('doc_grandma_diary') &&
      this.docsCollected.has('doc_pudu_notice')
    ) {
      this.showSubtitle('外婆日記提到把頂樓鎖起來了……四樓鞋櫃上好像有一把鑰匙。', 4.6, '林佑安');
    }
  }

  private triggerInteract() {
    if (!this.hoveredId || !this.hoveredEnabled) return;
    const id = this.hoveredId;

    switch (id) {
      case 'notice_board':
        this.docsCollected.add('doc_notice');
        this.activeDocId = 'doc_notice';
        this.phase = 'reading';
        this.audio.playPaperRustle();
        break;
      case 'doc_roster':
        this.docsCollected.add('doc_roster');
        this.activeDocId = 'doc_roster';
        this.phase = 'reading';
        this.audio.playPaperRustle();
        if (this.rosterMode === 'ng_plus') {
          this.showSubtitle('名單最底下寫著我的名字……「404 — 林佑安」。', 4.6, '林佑安');
        } else if (this.rosterMode === 'anomaly_404') {
          this.showSubtitle('剛才明明沒有 404……為什麼名單自己多了一行？', 4.4, '林佑安');
        }
        break;
      case 'npc_chen':
        this.audio.playClick();
        this.chenTalkCount += 1;
        if (this.chapter === 'ch1') {
          this.audio.playVoice('chen_ch1');
          this.showSubtitle(
            '林太太的孫子吧？402 鑰匙在信箱裡。整理完早點睡，這棟房子晚上安靜，別隨便替人開門。',
            12.8,
            '陳伯（管理員）',
          );
        } else if (this.chapter === 'ch2') {
          this.audio.playVoice('chen_ch2');
          this.showSubtitle(
            '404？……你聽錯了吧。我們這棟只有到 403。普渡的事過去很久了，別一直往舊紙堆裡翻。',
            14.0,
            '陳伯（管理員）',
          );
        } else if (this.chapter === 'ch3') {
          this.audio.playVoice('chen_ch3');
          this.showSubtitle(
            '你怎麼把水塔門打開了？……既然走進去，記得別在樓梯間停太久。',
            10.2,
            '陳伯（管理員）',
          );
        } else if (this.chapter === 'ch4') {
          this.audio.playVoice('chen_ch4');
          this.showSubtitle(
            '你上去過水塔那裡了？……秀琴太太留的東西，我答應過她不再多說。你問我，我也只能講到這裡。',
            13.0,
            '陳伯（管理員）',
          );
        } else {
          this.audio.playVoice('chen_ch5');
          this.showSubtitle(
            '……要是門已經打開了，想離開就去解除鐵捲門鎖栓吧。留在這裡，不會比較好。',
            10.5,
            '陳伯（管理員）',
          );
        }
        break;
      case 'mailbox_402':
        if (!this.mailbox402Opened) {
          this.mailbox402Opened = true;
          this.keysCollected.add('key_402');
          this.world.key402Mesh.visible = false;
          this.audio.playDoorCreak();
          this.showNotification('取得道具：402 號住家備用鑰匙');
          this.showSubtitle('拿到了 402 的鑰匙。樓梯間很安靜，上去整理外婆的東西吧。', 4.2, '林佑安');
        }
        break;
      case 'mailbox_404':
        this.mailbox404Opened = true;
        this.docsCollected.add('doc_mailbox_404');
        this.world.letter404Mesh.visible = false;
        this.activeDocId = 'doc_mailbox_404';
        this.phase = 'reading';
        this.audio.playDoorCreak();
        this.audio.playPaperRustle();
        break;
      case 'door_1f_hall':
        this.door1FOpen = !this.door1FOpen;
        this.door1FTargetAngle = this.door1FOpen ? Math.PI * 0.56 : 0;
        this.setColliderActive('col_door_1f', !this.door1FOpen);
        this.audio.playDoorCreak();
        break;
      case 'door_2f_hall':
        this.audio.playLockedRattle();
        if (Math.random() < 0.7) {
          window.setTimeout(() => {
            if (!this.disposed) this.audio.playFurnitureDrag(0.15);
          }, 550);
        }
        this.showSubtitle('二樓的門反鎖著。門縫透出微弱的黃光，裡頭似乎剛有人拖動過家具……', 4.0, '林佑安');
        break;
      case 'door_3f_hall':
        this.audio.playLockedRattle();
        this.showSubtitle('三樓的門從裡面鎖死。門後安靜得不太正常，連電流聲都聽不見……', 4.0, '林佑安');
        break;
      case 'door_4f_hall':
        this.door4FOpen = !this.door4FOpen;
        this.door4FTargetAngle = this.door4FOpen ? -Math.PI * 0.58 : 0;
        this.setColliderActive('col_door_4f', !this.door4FOpen);
        this.audio.playDoorCreak();
        if (this.door4FOpen && !this.bloodEventStarted) {
          this.bloodEventStarted = true;
          this.footprints.start();
          this.showSubtitle('四樓走廊看起來和以前一樣，空氣裡有股潮濕的鐵鏽味。', 3.6, '林佑安');
        }
        break;
      case 'key_water_tower':
        if (!this.keysCollected.has('key_water_tower')) {
          this.keysCollected.add('key_water_tower');
          this.world.waterTowerKeyMesh.visible = false;
          this.audio.playClick();
          if (!this.rooftopAscendedFromLoop4 && !this.waterTowerLoopActive) {
            this.waterTowerLoopActive = true;
            this.waterTowerLoopCount = 0;
            this.setChapter('ch3');
            this.audio.setAnomalyIntensity(Math.max(0.38, this.anomalyStage * 0.25));
            this.applyWaterTowerLoopMutations(0);
            this.showNotification('取得道具：頂樓水塔鑰匙（無限四樓已啟動）', 4.0);
            this.showSubtitle('拿到頂樓水塔鑰匙的瞬間，整層樓安靜下來……不管往哪個方向走，似乎都會回到四樓。', 5.0, '林佑安');
          } else {
            this.showNotification('取得道具：頂樓水塔鑰匙');
            this.showSubtitle('鞋櫃上放著一把舊鑰匙，標籤寫著「頂樓水塔」。', 3.8, '林佑安');
          }
        }
        break;
      case 'door_water_tower':
        if (this.waterTowerLoopActive && this.zone === 'water_tower_stairs') {
          this.beginWaterTowerLoopReturn('entry');
          break;
        }
        if (!this.waterTowerUnlocked) {
          if (!this.keysCollected.has('key_water_tower')) {
            this.audio.playLockedRattle();
            this.showSubtitle('頂樓水塔入口上鎖了，需要先找到「頂樓水塔鑰匙」。', 3.4, '林佑安');
            break;
          }
          // Permanently unlock the Water Tower stairwell entrance
          this.waterTowerUnlocked = true;
          this.world.wtPadlockMesh.visible = false;
          this.doorWaterTowerOpen = true;
          this.doorWaterTowerTargetAngle = -Math.PI * 0.58;
          this.setColliderActive('col_door_water_tower', false);
          this.audio.playKeyUnlock();
          window.setTimeout(() => {
            if (!this.disposed) this.audio.playDoorCreak();
          }, 320);
          this.showNotification('水塔樓梯門已永久解鎖');
        } else {
          this.doorWaterTowerOpen = !this.doorWaterTowerOpen;
          this.doorWaterTowerTargetAngle = this.doorWaterTowerOpen ? -Math.PI * 0.58 : 0;
          this.setColliderActive('col_door_water_tower', !this.doorWaterTowerOpen);
          this.audio.playDoorCreak();
        }
        break;
      case 'wt_exit_up':
        this.wtExitUpOpen = true;
        this.wtExitUpTargetAngle = Math.PI * 0.56;
        this.beginWaterTowerLoopReturn('up');
        break;
      case 'wt_exit_down':
        this.wtExitDownOpen = true;
        this.wtExitDownTargetAngle = Math.PI * 0.56;
        this.beginWaterTowerLoopReturn('down');
        break;
      case 'door_401':
        this.audio.playClick();
        this.showSubtitle(
          this.anomalyStage >= 2
            ? '每一扇門牌都變成了 404……去走廊盡頭看看吧。'
            : '401 室燈關著，門從裡面反鎖了。往裡走一點就是外婆的 402 室。',
          3.4,
          '林佑安',
        );
        break;
      case 'door_403':
        this.audio.playClick();
        this.showSubtitle(
          this.anomalyStage >= 2
            ? '每一扇門牌都變成了 404……真正的 404 就在走廊盡頭。'
            : '403 室沒人在家，門鎖得死緊。先去旁邊的 402 室或頂樓找線索吧。',
          3.4,
          '林佑安',
        );
        break;
      case 'door_402':
        if (!this.keysCollected.has('key_402')) {
          this.audio.playClick();
          this.showSubtitle('402 室鎖著，請先回一樓 402 號信箱取得鑰匙。', 3.2, '林佑安');
          break;
        }
        this.door402Open = !this.door402Open;
        this.door402TargetAngle = this.door402Open ? -Math.PI * 0.56 : 0;
        this.setColliderActive('col_door_402', !this.door402Open);
        this.audio.playDoorCreak();
        if (this.door402Open && this.knock217Played && !this.checkedDoorAfterKnock) {
          this.checkedDoorAfterKnock = true;
          this.setChapter('ch2');
          this.showSubtitle('門外走廊……一個人也沒有。可那聲音聽起來確實就在這裡。', 5.0, '林佑安');
          if (!this.phone402Answered && !this.phone402Ringing) {
            this.phone402Ringing = true;
            this.audio.setPhoneRinging(true, 0.4);
          }
        }
        break;
      case 'doc_grandma_diary':
        this.docsCollected.add('doc_grandma_diary');
        this.activeDocId = 'doc_grandma_diary';
        this.phase = 'reading';
        this.audio.playPaperRustle();
        this.maybeTrigger217Knock();
        this.checkChapter3Advance();
        break;
      case 'doc_old_photo':
        this.docsCollected.add('doc_old_photo');
        this.activeDocId = 'doc_old_photo';
        this.phase = 'reading';
        this.audio.playPaperRustle();
        this.maybeTrigger217Knock();
        break;
      case 'doc_tape_1998':
        this.docsCollected.add('doc_tape_1998');
        this.activeDocId = 'doc_tape_1998';
        this.phase = 'reading';
        this.playTapeDoc('doc_tape_1998');
        this.maybeTrigger217Knock();
        break;
      case 'doc_old_roster_grandma':
        this.docsCollected.add('doc_old_roster_grandma');
        this.activeDocId = 'doc_old_roster_grandma';
        this.phase = 'reading';
        this.audio.playPaperRustle();
        this.maybeTrigger217Knock();
        break;
      case 'doc_torn_record':
        this.docsCollected.add('doc_torn_record');
        this.activeDocId = 'doc_torn_record';
        this.phase = 'reading';
        this.audio.playPaperRustle();
        this.maybeTrigger217Knock();
        break;
      case 'doc_warning_letter':
        this.docsCollected.add('doc_warning_letter');
        this.activeDocId = 'doc_warning_letter';
        this.phase = 'reading';
        this.audio.playPaperRustle();
        this.maybeTrigger217Knock();
        break;
      case 'doc_pudu_notice':
        this.docsCollected.add('doc_pudu_notice');
        this.activeDocId = 'doc_pudu_notice';
        this.phase = 'reading';
        this.audio.playPaperRustle();
        this.checkChapter3Advance();
        break;
      case 'doc_dijizhu_note':
        this.docsCollected.add('doc_dijizhu_note');
        this.activeDocId = 'doc_dijizhu_note';
        this.phase = 'reading';
        this.audio.playPaperRustle();
        break;
      case 'key_rooftop':
        if (!this.keysCollected.has('key_rooftop')) {
          this.keysCollected.add('key_rooftop');
          this.world.rooftopKeyMesh.visible = false;
          this.audio.playClick();
          this.showNotification('取得道具：頂樓鐵門鑰匙');
        }
        break;
      case 'phone_402':
        if (this.phone402Ringing) {
          this.phone402Ringing = false;
          this.phone402Answered = true;
          this.audio.setPhoneRinging(false);
          this.audio.playAnomalySting();
          this.showSubtitle(
            '「……不要假裝看不見……1998 年的東西還在頂樓水塔下面……」',
            5.4,
            '話筒裡的低語',
          );
          this.anomaly.triggerBlackout(1.6, () => {
            this.applyAnomalyStage1();
          });
        } else {
          this.audio.playClick();
          this.showSubtitle(
            this.phone402Answered
              ? '只有沙沙的電流聲，像有人貼著話筒呼吸。'
              : '電話線還接著，只是沒有撥號音。',
            3.2,
            '林佑安',
          );
        }
        break;
      case 'door_rooftop':
        if (this.waterTowerLoopActive && !this.rooftopAscendedFromLoop4) {
          this.beginWaterTowerLoopReturn('main_stair');
          break;
        }
        if (!this.rooftopAscendedFromLoop4) {
          this.audio.playLockedRattle();
          this.showSubtitle('頂樓水塔鐵門鎖住了，需要先找到四樓鞋櫃上的「頂樓水塔鑰匙」。', 3.8, '林佑安');
          break;
        }
        if (!this.doorRooftopOpen) {
          this.doorRooftopOpen = true;
          this.doorRooftopTargetAngle = -Math.PI * 0.6;
          this.setColliderActive('col_door_rooftop', false);
          this.audio.playDoorCreak();
          this.showSubtitle('頂樓風很大，白鐵水塔下面有水滴聲。', 4.0, '林佑安');
        }
        break;
      case 'doc_pudu_photo':
        this.docsCollected.add('doc_pudu_photo');
        this.activeDocId = 'doc_pudu_photo';
        this.phase = 'reading';
        this.audio.playPaperRustle();
        break;
      case 'doc_talisman':
        this.docsCollected.add('doc_talisman');
        this.activeDocId = 'doc_talisman';
        this.phase = 'reading';
        this.audio.playPaperRustle();
        this.showSubtitle('符令背面……為什麼寫著我的名字？', 4.4, '林佑安');
        break;
      case 'doc_rooftop_tape':
        this.docsCollected.add('doc_rooftop_tape');
        this.activeDocId = 'doc_rooftop_tape';
        this.phase = 'reading';
        this.playTapeDoc('doc_rooftop_tape');
        break;
      case 'doc_caretaker_log':
        this.docsCollected.add('doc_caretaker_log');
        this.activeDocId = 'doc_caretaker_log';
        this.phase = 'reading';
        this.audio.playPaperRustle();
        break;
      case 'key_404':
        if (!this.keysCollected.has('key_404')) {
          this.keysCollected.add('key_404');
          this.world.key404Mesh.visible = false;
          this.audio.playClick();
          this.showNotification('取得道具：404 銅鑰匙 ＆ 一樓鐵捲門解除插銷');
          this.showSubtitle('可以拉下鐵皮屋旁的總電源開關，或是回一樓離開這棟公寓。', 4.8, '林佑安');
        }
        break;
      case 'rooftop_breaker':
        if (!this.breakerFlipped) {
          this.breakerFlipped = true;
          this.audio.playBreakerClunk();
          this.audio.playAnomalySting();
          this.world.breakerLeverPivot.rotation.x = 1.05;
          this.world.breakerIndicatorMat.color.setHex(0xd43a32);
          this.world.breakerIndicatorMat.emissive.setHex(0xaa241d);
          this.anomaly.triggerBlackout(1.9, () => {
            this.applyAnomalyStage2();
          });
          this.showSubtitle('總電源熄滅了一瞬間。四樓走廊盡頭似乎出現了原本不存在的門。', 5.0, '林佑安');
        }
        break;
      case 'door_404_enter':
        if (!this.keysCollected.has('key_404')) break;
        this.audio.playDoorCreak();
        this.audio.playAnomalySting();
        this.floor404LoopCount = 0;
        this.anomaly.triggerBlackout(1.4, () => {
          this.playerX = 0;
          this.playerY = 14.0;
          this.playerZ = 1.6;
          this.yaw = 0;
          this.pitch = 0;
          this.zone = 'floor_404';
          this.anomalyStage = 3;
          this.audio.setAnomalyIntensity(0.95);
          this.audio.setPhoneRinging(true, 0);
          this.world.resident.setPose('floor404_far');
          this.showSubtitle('這條走廊明明剛才不存在……盡頭好像一模一樣。', 5.0, '林佑安');
          this.pushHud(true);
        });
        break;
      case 'door_404_return':
        this.audio.playDoorCreak();
        this.audio.setPhoneRinging(false);
        this.anomaly.triggerBlackout(1.1, () => {
          this.playerX = -0.5;
          this.playerY = 3.6;
          this.playerZ = -9.1;
          this.yaw = Math.PI;
          this.zone = 'corridor';
          this.anomalyStage = 2;
          this.audio.setAnomalyIntensity(0.6);
          this.pushHud(true);
        });
        break;
      case 'doc_yin_roster':
        this.docsCollected.add('doc_yin_roster');
        this.activeDocId = 'doc_yin_roster';
        this.phase = 'reading';
        this.audio.playPaperRustle();
        this.showSubtitle('404 號後面……寫的是我的名字，日期就是今天。', 5.0, '林佑安');
        break;
      case 'doc_xiulan_letter':
        this.docsCollected.add('doc_xiulan_letter');
        this.activeDocId = 'doc_xiulan_letter';
        this.phase = 'reading';
        this.audio.playPaperRustle();
        break;
      case 'phone_404_final':
        this.phase = 'choice';
        if (document.pointerLockElement === this.renderer.domElement) {
          document.exitPointerLock?.();
        }
        this.pushHud(true);
        break;
      case 'exit_shutter':
        if (this.keysCollected.has('key_404')) {
          this.audio.playDoorCreak();
          this.world.shutterMesh.position.y = 3.2;
          this.triggerEnding('escape');
        }
        break;
    }

    if (document.pointerLockElement === this.renderer.domElement && this.phase === 'reading') {
      document.exitPointerLock?.();
    }
    this.pushHud(true);
  }

  /** Blackout Reality Shift #1: after answering 402 telephone */
  private applyAnomalyStage1() {
    this.anomalyStage = 1;
    this.audio.setAnomalyIntensity(0.45);
    this.tvMode = 'static';
    this.materials.crtScreenMat.emissiveIntensity = 1.6;
    this.world.tvGlowLight.intensity = 3.6;
    this.materials.clockMat.map = this.textures.clockAnomalyMap;
    this.materials.clockMat.needsUpdate = true;
    this.world.wardrobeDoorPivot.rotation.y = 0.52;
    this.door402Open = true;
    this.door402TargetAngle = -Math.PI * 0.42;
    this.setColliderActive('col_door_402', false);
    this.world.resident.setPose('corridor_far');
    this.showNotification('燈光閃滅後，房間裡的電視自己亮了。');
  }

  /** Blackout Reality Shift #2: after flipping Rooftop breaker */
  private applyAnomalyStage2() {
    this.anomalyStage = 2;
    this.audio.setAnomalyIntensity(0.75);
    this.tvMode = 'message';
    this.world.door401.setDoorplate('404', true);
    this.world.door402.setDoorplate('404', true);
    this.world.door403.setDoorplate('404', true);
    this.world.door404WallBlank.visible = false;
    this.world.door404Manifest.group.visible = true;
    this.world.anomalyChair.position.set(-0.6, 3.6, -2.95);
    this.world.anomalyChair.rotation.y = 0.7;
    this.setColliderActive('col_anomaly_chair', true);
    this.world.resident.setPose('rooftop_edge');
  }

  // =========================================================================
  // MAIN GAME LOOP
  // =========================================================================
  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    this.updateSceneEffects(dt);

    if (this.phase === 'title') {
      // Atmospheric slow live pan across the damp 1F Lobby (Y_1F = -7.2)
      this.camera.position.set(
        Math.sin(this.elapsed * 0.18) * 1.45,
        Y_1F + 1.52 + Math.sin(this.elapsed * 0.35) * 0.04,
        -3.8 + Math.cos(this.elapsed * 0.14) * 0.45,
      );
      this.camera.lookAt(0.0, Y_1F + 1.38, 4.2);
      this.flashlight.intensity = 3.8;
    } else if (this.phase === 'playing') {
      this.playTimeSeconds += dt;
      this.updatePlayer(dt);
      this.updateInteractionRaycast();
      const loopFadeScale = 1 - this.wtFadeAlpha * 0.72;
      this.flashlight.intensity = this.flashlightOn
        ? 5.4 * (0.55 + this.battery * 0.45) * (1 - this.anomaly.getBlackoutAmount() * 0.65) * loopFadeScale
        : 0;
    }

    // Update transient subtitle & notification timers
    if (this.subtitleTimer > 0) {
      this.subtitleTimer -= dt;
      if (this.subtitleTimer <= 0) {
        this.subtitle = null;
        this.speaker = null;
        this.pushHud(true);
      }
    }
    if (this.notificationTimer > 0) {
      this.notificationTimer -= dt;
      if (this.notificationTimer <= 0) {
        this.notification = null;
        this.pushHud(true);
      }
    }

    // Per-floor PointLight culling relative to active camera height
    this.updateLightCulling(this.camera.position.y);

    // Render frame
    const anomalyNum = this.anomalyStage / 3;
    const blackout = Math.max(this.anomaly.getBlackoutAmount(), this.wtFadeAlpha);
    if (this.postProcess) {
      this.postProcess.updateUniforms(this.elapsed, anomalyNum, blackout);
      this.postProcess.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (now - this.lastHudPush > 140) {
      this.pushHud(false);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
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

  private updateSceneEffects(dt: number) {
    // Emit discrete audio game events when zone, anomaly stage, or blackout state changes
    if (this.zone !== this.lastAudioZone) {
      this.audio.onGameEvent({
        type: 'zone_change',
        zone: this.zone,
        previousZone: this.lastAudioZone,
      });
      this.lastAudioZone = this.zone;
    }
    if (this.anomalyStage !== this.lastAudioAnomalyStage) {
      this.audio.onGameEvent({ type: 'anomaly_change', stage: this.anomalyStage });
      this.lastAudioAnomalyStage = this.anomalyStage;
    }
    const isDarkBlackout = this.anomaly.getBlackoutAmount() > 0.35 || this.wtFadeAlpha > 0.65;
    if (isDarkBlackout !== this.lastAudioBlackout) {
      this.audio.onGameEvent({ type: 'blackout', active: isDarkBlackout });
      this.lastAudioBlackout = isDarkBlackout;
    }

    // Keep Web Audio AudioListener synced every frame with camera position & look direction
    this.audio.updateListenerFromCamera(this.camera);

    // Flicker fluorescent tubes & emit exact per-fixture visual state to ElectricalAudio
    this.anomaly.update(dt, this.elapsed, this.world.fixtures, this.anomalyStage);
    const targetQuiet = this.zone === 'floor_3f' ? 1.0 : 0.0;
    this.audio.setZoneQuietness(targetQuiet);
    this.audio.update(dt, this.anomaly.getFlickerBuzzFactor(), this.zone);

    // Subtle distant unidentifiable audio inside the Water Tower infinite loop stairwell
    if (this.phase === 'playing' && (this.zone === 'water_tower_stairs' || this.waterTowerLoopActive)) {
      this.wtDistantSoundTimer -= dt;
      if (this.wtDistantSoundTimer <= 0) {
        if (this.zone === 'water_tower_stairs') {
          this.audio.playLoopDistantAnomaly((Math.random() - 0.5) * 1.4);
        }
        this.wtDistantSoundTimer = 8.5 + Math.random() * 11.0;
      }
    }

    // Smooth door swing animations
    this.world.mailbox402Pivot.rotation.y = THREE.MathUtils.damp(
      this.world.mailbox402Pivot.rotation.y,
      this.mailbox402Opened ? 1.45 : 0,
      7,
      dt,
    );
    this.world.mailbox404Pivot.rotation.y = THREE.MathUtils.damp(
      this.world.mailbox404Pivot.rotation.y,
      this.mailbox404Opened ? 1.6 : 0.14,
      7,
      dt,
    );
    this.world.door402.hinge.rotation.y = THREE.MathUtils.damp(
      this.world.door402.hinge.rotation.y,
      this.door402TargetAngle,
      6,
      dt,
    );
    this.world.doorRooftop.hinge.rotation.y = THREE.MathUtils.damp(
      this.world.doorRooftop.hinge.rotation.y,
      this.doorRooftopTargetAngle,
      5,
      dt,
    );
    this.world.door1FHall.hinge.rotation.y = THREE.MathUtils.damp(
      this.world.door1FHall.hinge.rotation.y,
      this.door1FTargetAngle,
      6,
      dt,
    );
    this.world.door4FHall.hinge.rotation.y = THREE.MathUtils.damp(
      this.world.door4FHall.hinge.rotation.y,
      this.door4FTargetAngle,
      6,
      dt,
    );
    this.world.doorWaterTower.hinge.rotation.y = THREE.MathUtils.damp(
      this.world.doorWaterTower.hinge.rotation.y,
      this.doorWaterTowerTargetAngle,
      5.5,
      dt,
    );
    this.world.doorWtExitUp.hinge.rotation.y = THREE.MathUtils.damp(
      this.world.doorWtExitUp.hinge.rotation.y,
      this.wtExitUpTargetAngle,
      5.2,
      dt,
    );
    this.world.doorWtExitDown.hinge.rotation.y = THREE.MathUtils.damp(
      this.world.doorWtExitDown.hinge.rotation.y,
      this.wtExitDownTargetAngle,
      5.2,
      dt,
    );

    // Loop 4 caught-by-footprints pure black narrative transition -> Rooftop Water Tower Shrine (Ch.4)
    if (this.loop4BlackoutPhase === 'dark') {
      this.wtFadeAlpha = 1.0; // instant pure black, NO jump scare
      this.loop4BlackoutTimer += dt;
      if (!this.loop4VoicePlayed && this.loop4BlackoutTimer >= 1.95) {
        this.loop4VoicePlayed = true;
        this.audio.playVoice('grandma_loop4', { distant: true });
        this.showSubtitle('「你終於上來了。」', 3.4, '林秀琴');
      }
      if (this.loop4BlackoutTimer >= 4.2) {
        this.rooftopAscendedFromLoop4 = true;
        this.waterTowerLoopActive = false;
        this.footprints.setLoop4Chase(false);
        // Unlock rooftop stairwell door so player can descend back to 4F after inspecting the shrine
        this.doorRooftopOpen = true;
        this.doorRooftopTargetAngle = -Math.PI * 0.6;
        this.setColliderActive('col_door_rooftop', false);
        // Place player on rooftop directly facing the Water Tower Shrine beside the stainless steel towers
        this.playerX = -2.85;
        this.playerY = Y_RF;
        this.playerZ = -2.4;
        this.yaw = Math.PI * 0.42;
        this.pitch = -0.08;
        this.zone = 'rooftop';
        this.setChapter('ch4');
        this.audio.setAnomalyIntensity(0.45);
        this.loop4BlackoutPhase = 'fade_in';
        this.loop4BlackoutTimer = 0;
        this.pushHud(true);
      }
    } else if (this.loop4BlackoutPhase === 'fade_in') {
      this.loop4BlackoutTimer += dt;
      this.wtFadeAlpha = Math.max(0, 1.0 - this.loop4BlackoutTimer / 2.2);
      if (this.wtFadeAlpha <= 0.01) {
        this.wtFadeAlpha = 0;
        this.loop4BlackoutPhase = 'none';
      }
    } else if (this.wtLoopPendingDir) {
      // Smooth crossfade for Water Tower infinite loop door return (no hard teleport!)
      this.wtLoopTransitionTimer += dt;
      if (this.wtLoopTransitionTimer < 0.42) {
        this.wtFadeAlpha = THREE.MathUtils.damp(this.wtFadeAlpha, 0.25, 4, dt);
      } else if (this.wtLoopTransitionTimer < 0.78) {
        this.wtFadeAlpha = THREE.MathUtils.damp(this.wtFadeAlpha, 0.78, 7, dt);
      } else {
        this.completeWaterTowerLoopReturn(this.wtLoopPendingDir);
        this.wtLoopPendingDir = null;
        this.wtLoopTransitionTimer = 0;
      }
    } else if (this.wtFadeAlpha > 0.001) {
      this.wtFadeAlpha = THREE.MathUtils.damp(this.wtFadeAlpha, 0, 5, dt);
    }

    // Slow-developing 4F blood footprint event (continues even while turning, using flashlight, or looping!)
    if (this.phase === 'playing' && this.loop4BlackoutPhase === 'none') {
      _fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
      const spawned = this.footprints.update(
        dt,
        this.playerX,
        this.playerZ,
        _fwd.x,
        _fwd.z,
        this.waterTowerLoopActive,
      );
      if (spawned && (this.zone === 'corridor' || this.zone === 'room_402')) {
        this.audio.playSubtleWetStep((Math.random() - 0.5) * 0.55);
      }
    }

    // Oscillating standing fan in 402
    this.world.fanHeadPivot.rotation.y = Math.sin(this.elapsed * 0.85) * 0.52;
    this.world.fanBladePivot.rotation.z += dt * 11.0;

    // CRT TV static canvas refresh (throttled ~12fps)
    if (this.tvMode !== 'off') {
      this.crtTimer += dt;
      if (this.crtTimer > 0.085) {
        this.crtTimer = 0;
        updateCrtStaticCanvas(
          this.textures.crtCanvas,
          this.textures.crtTexture,
          this.tvMode,
          this.elapsed,
        );
      }
    }

    // Subtle rain animation on rooftop
    const rainAttr = this.world.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < rainAttr.count; i++) {
      let y = rainAttr.getY(i) - dt * 10.5;
      if (y < 7.2) y = 17.0;
      rainAttr.setY(i, y);
    }
    rainAttr.needsUpdate = true;

    // Slowly blinking Taipei skyline red aviation beacons
    const beaconGlow = Math.sin(this.elapsed * 2.1) > 0.35;
    for (const b of this.world.beaconMeshes) {
      b.visible = beaconGlow;
    }

    // Gently swaying damp curtains on Floor 404
    for (let i = 0; i < this.world.hangingCurtains.length; i++) {
      this.world.hangingCurtains[i].rotation.x = Math.sin(this.elapsed * 0.9 + i * 1.8) * 0.08;
    }

    // Mysterious Resident animation & Chapter 4 Looping Floor 404 trigger
    _tmpPos.set(this.playerX, this.playerY, this.playerZ);
    this.world.resident.update(this.elapsed, _tmpPos);
    if (this.residentVanishCooldown > 0) this.residentVanishCooldown -= dt;
    if (this.loopCooldown > 0) this.loopCooldown -= dt;

    if (this.phase === 'playing' && this.zone === 'floor_404') {
      // Genuine looping corridor in Chapter 4 (2 loops -> Resident closes in -> opens into true 404 Room Ch.5!)
      if (this.floor404LoopCount < 2 && this.loopCooldown <= 0 && this.playerZ < -17.4) {
        this.floor404LoopCount += 1;
        this.loopCooldown = 2.0;
        this.audio.playLoopWhoosh();
        this.anomaly.triggerBlackout(1.05, () => {
          this.playerZ = -1.6;
          if (this.floor404LoopCount === 1) {
            this.world.resident.setPose('floor404_near');
            this.showSubtitle('……怎麼又走回走廊開頭了？那個住戶比剛才更近了。', 4.4, '林佑安');
          } else {
            this.world.resident.setPose('hidden');
            this.showSubtitle('這次盡頭的門打開了……前面就是真正的 404。', 4.4, '林佑安');
          }
          this.pushHud(true);
        });
      } else if (this.floor404LoopCount >= 2 && this.playerZ < -21.2 && this.chapter !== 'ch5') {
        this.setChapter('ch5');
        this.world.resident.setPose('ending_close');
        this.showSubtitle('外婆的最後一份紀錄就在木桌上。', 4.2, '林佑安');
      }
    }

    if (this.phase === 'playing' && this.residentVanishCooldown <= 0) {
      const dist = _tmpPos.distanceTo(this.world.resident.group.position);
      if (this.world.resident.getPose() === 'corridor_far' && this.zone === 'corridor' && dist < 3.8) {
        this.world.resident.setPose('hidden');
        this.residentVanishCooldown = 3.0;
      }
    }

    // Subtle flashlight battery drain/auto-stabilize (keeps play enjoyable, never soft-locks!)
    if (this.phase === 'playing' && this.flashlightOn) {
      this.battery = Math.max(0.18, this.battery - dt * 0.0022);
    }

    // Cold atmospheric fog & background palette per zone (clearly readable yet chilly & eerie)
    const fog = this.scene.fog as THREE.FogExp2;
    if (this.zone === 'floor_404') {
      fog.color.setHex(0x160b0f);
      fog.density = 0.044;
      this.scene.background = fog.color;
    } else if (this.zone === 'rooftop') {
      fog.color.setHex(0x0d1824);
      fog.density = 0.022;
      this.scene.background = fog.color;
    } else {
      fog.color.setHex(0x101c22);
      fog.density = 0.032;
      this.scene.background = fog.color;
    }
  }

  private updatePlayer(dt: number) {
    // Arrow-key look fallback for smooth accessibility / iframe convenience
    const turnSpeed = 1.9 * this.settings.sensitivity;
    if (this.keys.has('ArrowLeft')) this.yaw += turnSpeed * dt;
    if (this.keys.has('ArrowRight')) this.yaw -= turnSpeed * dt;
    if (this.keys.has('ArrowUp')) this.pitch = THREE.MathUtils.clamp(this.pitch + turnSpeed * 0.65 * dt, -1.25, 1.25);
    if (this.keys.has('ArrowDown')) this.pitch = THREE.MathUtils.clamp(this.pitch - turnSpeed * 0.65 * dt, -1.25, 1.25);

    const keyForward = (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0);
    const keySide = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0);
    const moveForward = THREE.MathUtils.clamp(keyForward + this.touchMoveY, -1, 1);
    const moveSide = THREE.MathUtils.clamp(keySide + this.touchMoveX, -1, 1);

    _fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).normalize();
    _right.crossVectors(_fwd, _up).normalize();

    const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint;
    // Perceived elongation inside the Water Tower infinite loop stairwell (never stops player)
    const loopDrag =
      this.zone === 'water_tower_stairs'
        ? Math.max(0.76, 1.0 - this.waterTowerLoopCount * 0.045)
        : 1.0;
    const speed = (sprinting ? 4.35 : 2.65) * loopDrag;

    let targetVx = _fwd.x * moveForward + _right.x * moveSide;
    let targetVz = _fwd.z * moveForward + _right.z * moveSide;
    const mag = Math.hypot(targetVx, targetVz);
    if (mag > 0.001) {
      const analogScale = Math.min(1, mag);
      targetVx = (targetVx / mag) * speed * analogScale;
      targetVz = (targetVz / mag) * speed * analogScale;
    } else {
      targetVx = 0;
      targetVz = 0;
    }

    // Freeze horizontal movement only during the short pure-black Loop 4 narrative bridge
    if (this.loop4BlackoutPhase === 'dark') {
      this.velX = 0;
      this.velZ = 0;
      this.bobStrength = THREE.MathUtils.damp(this.bobStrength, 0, 12, dt);
      return;
    }

    // Smooth acceleration & crisp deceleration so starting/stopping feels natural
    const accelLambda = mag > 0.001 ? 16 : 14;
    this.velX = THREE.MathUtils.damp(this.velX, targetVx, accelLambda, dt);
    this.velZ = THREE.MathUtils.damp(this.velZ, targetVz, accelLambda, dt);
    if (mag <= 0.001 && Math.hypot(this.velX, this.velZ) < 0.01) {
      this.velX = 0;
      this.velZ = 0;
    }

    const dx = this.velX * dt;
    const dz = this.velZ * dt;

    const res = resolvePlayerMovement(this.playerX, this.playerY, this.playerZ, dx, dz, this.colliders);
    this.playerX = res.x;
    this.playerY = THREE.MathUtils.damp(this.playerY, res.y, 14, dt);
    this.playerZ = res.z;
    this.zone = res.zoneId;

    // Permanently engage the Water Tower infinite loop once the player physically enters the stairwell
    if (
      this.zone === 'water_tower_stairs' &&
      this.playerX > 4.45 &&
      !this.waterTowerLoopActive &&
      !this.rooftopAscendedFromLoop4
    ) {
      this.waterTowerLoopActive = true;
      this.setChapter('ch3');
      this.audio.setAnomalyIntensity(Math.max(0.38, this.anomalyStage * 0.25));
      this.applyWaterTowerLoopMutations(0);
    }

    // While trapped in the Water Tower loop, trying to escape via main stairs (2F/3F or RF)
    // also loops seamlessly back to 4F with no cap or way out!
    if (
      this.waterTowerLoopActive &&
      !this.rooftopAscendedFromLoop4 &&
      !this.wtLoopPendingDir &&
      (this.zone === 'floor_2f' || this.zone === 'floor_3f' || this.zone === 'rooftop')
    ) {
      this.beginWaterTowerLoopReturn('main_stair');
    }

    // Gentle head-bob with smooth damping back to eye level on stop
    const targetBob = res.moved ? Math.min(1, Math.hypot(this.velX, this.velZ) / 2.2) : 0;
    this.bobStrength = THREE.MathUtils.damp(this.bobStrength, targetBob, 10, dt);
    if (res.moved) {
      const freq = sprinting ? 11.5 : 7.8;
      this.bobTime += dt * freq;
      this.footstepAccum += dt * (sprinting ? 2.6 : 1.75);
      if (this.footstepAccum >= 1) {
        this.footstepAccum = 0;
        this.audio.playFootstep(res.surface, sprinting);
      }
    }

    this.syncCameraTransform();
  }

  private trimSmallShadows(root: THREE.Object3D) {
    const box = new THREE.Box3();
    const size = new THREE.Vector3();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (mesh.castShadow && mesh.geometry) {
          if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
          if (mesh.geometry.boundingBox) {
            box.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
            box.getSize(size);
            // Skip shadow casting on very small static props to cut shadow-map draw calls
            if (Math.max(size.x, size.y, size.z) < 0.65) {
              mesh.castShadow = false;
            }
          }
        }
      }
    });
  }

  private collectCulledLightsAndTrimShadows() {
    const tmp = new THREE.Vector3();
    const fixtureLights = new Set<THREE.PointLight>(this.world.fixtures.map((f) => f.light));
    this.culledPointLights = [];
    this.world.root.traverse((obj) => {
      if ((obj as THREE.PointLight).isPointLight) {
        const light = obj as THREE.PointLight;
        if (light === this.world.tvGlowLight) return;
        light.getWorldPosition(tmp);
        this.culledPointLights.push({
          light,
          worldY: tmp.y,
          baseIntensity: light.intensity,
          isFixture: fixtureLights.has(light),
        });
      }
    });
    this.trimSmallShadows(this.world.root);
  }

  private updateLightCulling(refY: number) {
    if (Math.abs(refY - this.lastLightCullY) < 0.15) return;
    this.lastLightCullY = refY;
    const maxVerticalDist = 6.6;
    for (let i = 0; i < this.culledPointLights.length; i++) {
      const entry = this.culledPointLights[i];
      const inRange = Math.abs(entry.worldY - refY) <= maxVerticalDist;
      // Keep light.visible permanently true so Three.js never recompiles shaders across floors
      if (entry.isFixture) {
        entry.light.userData.culled = !inRange;
      } else {
        entry.light.intensity = inRange ? entry.baseIntensity : 0;
      }
    }
  }

  private syncCameraTransform() {
    const bobOffset = Math.sin(this.bobTime) * 0.032 * this.bobStrength;
    this.camera.position.set(this.playerX, this.playerY + EYE_HEIGHT + bobOffset, this.playerZ);
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
    this.camera.rotation.z = 0;
    this.camera.updateMatrixWorld();
    this.audio.updateListenerFromCamera(this.camera);
  }

  private updateInteractionRaycast() {
    _lookDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    this.raycaster.set(this.camera.position, _lookDir);
    this.raycaster.far = 3.2;

    const hits = this.raycaster.intersectObjects(this.world.interactMeshes, true);
    let foundId: string | null = null;
    for (const h of hits) {
      const id = h.object.userData?.interactId as string | undefined;
      if (id && h.object.visible) {
        // Ignore hidden door404 before manifestation
        if (id === 'door_404_enter' && !this.world.door404Manifest.group.visible) continue;
        if (id === 'key_402' && this.keysCollected.has('key_402')) continue;
        if (id === 'key_water_tower' && !this.world.waterTowerKeyMesh.visible) continue;
        if (id === 'key_rooftop' && !this.world.rooftopKeyMesh.visible) continue;
        if (id === 'key_404' && !this.world.key404Mesh.visible) continue;
        foundId = id;
        break;
      }
    }

    if (foundId) {
      const desc = this.getInteractDescriptor(foundId);
      this.hoveredId = foundId;
      this.hoveredLabel = desc.label;
      this.hoveredEnabled = desc.enabled;
    } else {
      this.hoveredId = null;
      this.hoveredLabel = null;
      this.hoveredEnabled = false;
    }
  }

  /** Initiate a smooth, continuous exit-door return back to 4F (infinite, no limit) */
  private beginWaterTowerLoopReturn(dir: 'up' | 'down' | 'entry' | 'main_stair') {
    if (this.wtLoopPendingDir) return;
    this.waterTowerLoopActive = true;
    this.wtLoopPendingDir = dir;
    this.wtLoopTransitionTimer = 0;
    this.audio.playDoorCreak();
    this.audio.playLoopWhoosh();
  }

  private completeWaterTowerLoopReturn(dir: 'up' | 'down' | 'entry' | 'main_stair') {
    this.waterTowerLoopCount += 1; // Unlimited infinite count — never disables or resolves!
    this.wtExitUpOpen = false;
    this.wtExitUpTargetAngle = 0;
    this.wtExitDownOpen = false;
    this.wtExitDownTargetAngle = 0;
    this.world.doorWtExitUp.hinge.rotation.y = 0;
    this.world.doorWtExitDown.hinge.rotation.y = 0;

    // Ensure 4F corridor door opens naturally as the player emerges back onto 4F
    this.door4FOpen = true;
    this.door4FTargetAngle = -Math.PI * 0.58;
    this.setColliderActive('col_door_4f', false);

    // Place player smoothly stepping out of the 4F door / stair hall back on 4F
    if (dir === 'up') {
      this.playerX = -0.5;
      this.playerY = Y_4F;
      this.playerZ = 1.05;
      this.yaw = 0; // Looking straight down the 4F residential corridor (-Z)
    } else if (dir === 'down') {
      this.playerX = 0.25;
      this.playerY = Y_4F;
      this.playerZ = 3.1;
      this.yaw = Math.PI * 0.45; // Looking toward 4F stair hall / WT door
    } else {
      this.playerX = 2.4;
      this.playerY = Y_4F;
      this.playerZ = 3.25;
      this.yaw = Math.PI / 2; // Facing west back toward the 4F door
    }
    this.zone = 'corridor';
    this.applyWaterTowerLoopMutations(this.waterTowerLoopCount);

    // Scripted 4-loop narrative arc: 4th loop transitions directly to the Rooftop Water Tower (水塔樓)
    if (this.waterTowerLoopCount === 1) {
      this.showSubtitle('……推開門，外面還是四樓。應該是我剛才走錯方向了。（1／4）', 4.6, '林佑安');
    } else if (this.waterTowerLoopCount === 2) {
      this.showSubtitle('換了方向走，還是回到四樓。牆上的公告跟門牌好像有一點不一樣……（2／4）', 5.0, '林佑安');
    } else if (this.waterTowerLoopCount === 3) {
      this.bloodEventStarted = true;
      this.footprints.seedSparsePrints(3, this.playerX, this.playerZ);
      this.audio.playSubtleWetStep(0.15);
      this.showSubtitle('燈光開始閃了……地上出現了幾個濕漉漉的腳印。（3／4）', 5.0, '林佑安');
    } else if (this.waterTowerLoopCount >= 4 && !this.rooftopAscendedFromLoop4) {
      this.bloodEventStarted = true;
      this.startLoop4BlackoutTransition();
      return;
    } else {
      this.showSubtitle('這座樓梯沒有盡頭……每次推開門，都還是四樓。', 4.4, '林佑安');
    }
    this.pushHud(true);
  }

  /** Instant pure-black transition (NO jump scare) -> water drips -> grandma voice -> Rooftop Shrine */
  private startLoop4BlackoutTransition() {
    if (this.loop4BlackoutPhase !== 'none') return;
    this.loop4BlackoutPhase = 'dark';
    this.loop4BlackoutTimer = 0;
    this.loop4VoicePlayed = false;
    this.wtFadeAlpha = 1.0;
    this.footprints.setLoop4Chase(false);
    this.audio.setPhoneRinging(false);
    this.audio.setAnomalyIntensity(0.1);
    this.audio.playDarknessDripSequence();
    this.subtitle = null;
    this.speaker = null;
    this.pushHud(true);
  }

  /** Apply varied, subtle psychological anomalies on each Water Tower stairwell loop */
  private applyWaterTowerLoopMutations(loop: number) {
    // 1. Update dynamic notice board copy (progressive subtle changes)
    drawWtNoticeCanvas(
      this.world.detailTextures.wtNoticeCanvas,
      this.world.detailTextures.wtNoticeMap,
      loop,
    );

    // 2. Subtle doorplate shifts on the exit doors (never the same every loop)
    const plateCycle: Array<[string, boolean]> = [
      ['4F', false],
      ['40', false],
      ['4F', true],
      ['404', true],
      ['04', false],
      ['402', false],
      ['4F', true],
    ];
    const [upText, upAnom] = plateCycle[loop % plateCycle.length];
    const [dnText, dnAnom] = plateCycle[(loop + 2) % plateCycle.length];
    this.world.doorWtExitUp.setDoorplate(upText, upAnom);
    this.world.doorWtExitDown.setDoorplate(dnText, dnAnom);

    // 3. Gradually heighten stairwell fluorescent flicker (never total darkness)
    for (let i = 0; i < this.world.wtFixtures.length; i++) {
      const f = this.world.wtFixtures[i];
      f.flickerBias = Math.min(0.98, 0.72 + loop * 0.05 + (i % 2) * 0.08);
    }

    // 4. Reveal / swap unfamiliar objects on mid-landings differently per loop
    this.world.wtAnomalyPropsUp.forEach((p, idx) => {
      p.visible = loop >= 1 && (loop + idx) % 2 === 1;
    });
    this.world.wtAnomalyPropsDown.forEach((p, idx) => {
      p.visible = loop >= 1 && (loop + idx + 1) % 2 === 0;
    });

    // 5. Gradually raise ambient tension & notify AudioManager loop state
    this.audio.onGameEvent({ type: 'wt_loop_update', active: true, count: loop });
    this.audio.setAnomalyIntensity(Math.min(0.92, 0.35 + loop * 0.1));
  }

  /** Helper check used externally or for quick sanity inspection */
  public getDebugPosition(): {
    x: number;
    y: number;
    z: number;
    zone: ZoneId;
    sample: FloorSample | null;
    waterTowerLoopActive: boolean;
    waterTowerLoopCount: number;
    bloodFootprints: ReturnType<BloodFootprintSystem['getStats']>;
    audio: ReturnType<HorrorAudioEngine['getDebugStats']>;
  } {
    return {
      x: this.playerX,
      y: this.playerY,
      z: this.playerZ,
      zone: this.zone,
      sample: findWalkableAt(this.playerX, this.playerZ, this.playerY),
      waterTowerLoopActive: this.waterTowerLoopActive,
      waterTowerLoopCount: this.waterTowerLoopCount,
      bloodFootprints: this.footprints.getStats(),
      audio: this.audio.getDebugStats(),
    };
  }

  private pushHud(force: boolean) {
    const now = performance.now();
    if (!force && now - this.lastHudPush < 110) return;

    const objective = this.getCurrentObjective();
    const batteryPct = Math.round(this.battery * 100);
    const timeSec = Math.floor(this.playTimeSeconds);
    const signature = [
      this.phase,
      this.chapter,
      this.zone,
      objective,
      this.hoveredLabel ?? '',
      this.hoveredEnabled ? 1 : 0,
      this.flashlightOn ? 1 : 0,
      batteryPct,
      this.anomalyStage,
      this.subtitle ?? '',
      this.speaker ?? '',
      this.pointerLocked ? 1 : 0,
      this.docsCollected.size,
      this.keysCollected.size,
      this.hasAllKeyClues() ? 1 : 0,
      this.ngPlusCycle ? 1 : 0,
      this.activeDocId ?? '',
      this.rosterMode,
      this.activeEndingId ?? '',
      this.phase === 'ending' ? timeSec : 0,
      this.notification ?? '',
    ].join('|');

    if (!force && signature === this.lastHudSignature) return;
    this.lastHudSignature = signature;
    this.lastHudPush = now;

    const activeDoc =
      this.activeDocId === 'doc_roster'
        ? createDynamicRosterDoc(this.rosterMode)
        : this.activeDocId === 'doc_yin_roster'
          ? createYinRosterDoc(this.entryDateStr || '今日')
          : this.activeDocId
            ? STORY_DOCUMENTS[this.activeDocId] ?? null
            : null;

    this.onHudUpdate({
      phase: this.phase,
      chapter: this.chapter,
      chapterTitle: CHAPTER_TITLES[this.chapter],
      zone: this.zone,
      zoneLabel: ZONE_LABELS[this.zone],
      objective,
      promptLabel: this.hoveredLabel,
      promptEnabled: this.hoveredEnabled,
      flashlightOn: this.flashlightOn,
      battery: this.battery,
      anomalyStage: this.anomalyStage,
      subtitle: this.subtitle,
      speaker: this.speaker,
      pointerLocked: this.pointerLocked,
      docsCollected: Array.from(this.docsCollected),
      keysCollected: Array.from(this.keysCollected),
      hasAllKeyClues: this.hasAllKeyClues(),
      ngPlusCycle: this.ngPlusCycle,
      activeDoc,
      activeEnding: this.activeEndingId ? ENDINGS[this.activeEndingId] : null,
      endingDocsCount: this.docsCollected.size,
      endingTimeSeconds: timeSec,
      notification: this.notification,
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    const dom = this.renderer.domElement;
    dom.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    dom.removeEventListener('touchstart', this.handleTouchStart);
    dom.removeEventListener('touchmove', this.handleTouchMove);
    dom.removeEventListener('touchend', this.handleTouchEnd);
    dom.removeEventListener('touchcancel', this.handleTouchEnd);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);

    if (document.pointerLockElement === dom) {
      document.exitPointerLock?.();
    }

    this.audio.dispose();
    this.footprints.dispose();
    this.postProcess?.dispose();
    this.world.detailTextures.dispose();
    this.materials.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (dom.parentElement) dom.parentElement.removeChild(dom);
  }
}
