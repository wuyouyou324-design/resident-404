import { AmbientAudio } from './AmbientAudio';
import { ElectricalAudio } from './ElectricalAudio';
import { RandomSoundScheduler, type PipeSoundKind } from './RandomSoundScheduler';
import { SpatialAudioSource } from './SpatialAudioSource';
import {
  applyListenerPose,
  createSharedNoiseBuffer,
  type AudioCategory,
  type AudioDebugSnapshot,
  type AudioGameEvent,
  type AudioVolumeMap,
  type FixtureSyncPayload,
  type SpatialSourceOptions,
  type Vec3,
} from './audioTypes';
import type { AnomalyStage, ChapterId, ZoneId } from '../types';

interface PendingFixture {
  id: number;
  position: Vec3;
  zone: FixtureSyncPayload['zone'];
  phaseOffset: number;
}

/**
 * Centralized 3D Spatial Audio Manager for 《404號住戶》 (Resident 404).
 *
 * Owns the single shared Web Audio API `AudioContext`, master limiter,
 * 5 independent category GainNode buses (`master`, `ambient`, `sfx`,
 * `footsteps`, `electrical`), Three.js AudioListener synchronization,
 * and all procedural audio subsystems:
 *   - AmbientAudio (low-frequency evolving drone + rooftop wind)
 *   - ElectricalAudio (per-fixture 3D fluorescent hum/flicker synced to AnomalySystem)
 *   - RandomSoundScheduler (pipe noises, 2F furniture drag, creeping distant footsteps)
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private buses: Record<Exclude<AudioCategory, 'master'>, GainNode> | null = null;
  private sharedNoise: AudioBuffer | null = null;

  private ambient: AmbientAudio | null = null;
  private electrical: ElectricalAudio | null = null;
  private randomScheduler: RandomSoundScheduler | null = null;

  private readonly pendingFixtures: PendingFixture[] = [];
  private readonly fixtureMap = new Map<number, PendingFixture>();

  private volumes: AudioVolumeMap = {
    master: 0.7,
    ambient: 0.8,
    sfx: 0.85,
    footsteps: 0.85,
    electrical: 0.75,
  };
  private muted = false;
  private paused = false;
  private disposed = false;

  private listenerPos: Vec3 = { x: 0, y: 1.65, z: 0 };
  private listenerFwd: Vec3 = { x: 0, y: 0, z: -1 };
  private listenerUp: Vec3 = { x: 0, y: 1, z: 0 };

  private currentZone: ZoneId = 'lobby';
  private currentChapter: ChapterId = 'ch1';
  private currentAnomalyStage: AnomalyStage = 0;
  private wtLoopActive = false;
  private wtLoopCount = 0;

  /** Unlock / lazily construct the single AudioContext on first user gesture */
  public unlock(): boolean {
    if (this.disposed) return false;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {
          // Browser autoplay policies may defer until next gesture
        });
      }
      return this.ctx.state === 'running';
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return false;

      let ctx: AudioContext;
      try {
        ctx = new AudioCtx({ latencyHint: 'playback' });
      } catch {
        ctx = new AudioCtx();
      }
      this.ctx = ctx;

      // Soft dynamics compressor acts as a protective master bus limiter
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 6;
      comp.attack.value = 0.01;
      comp.release.value = 0.2;
      comp.connect(ctx.destination);
      this.compressor = comp;

      const master = ctx.createGain();
      master.gain.value = this.effectiveMasterGain();
      master.connect(comp);
      this.masterGain = master;

      const ambientBus = ctx.createGain();
      ambientBus.gain.value = this.volumes.ambient;
      ambientBus.connect(master);

      const sfxBus = ctx.createGain();
      sfxBus.gain.value = this.volumes.sfx;
      sfxBus.connect(master);

      const footstepsBus = ctx.createGain();
      footstepsBus.gain.value = this.volumes.footsteps;
      footstepsBus.connect(master);

      const electricalBus = ctx.createGain();
      electricalBus.gain.value = this.volumes.electrical;
      electricalBus.connect(master);

      this.buses = {
        ambient: ambientBus,
        sfx: sfxBus,
        footsteps: footstepsBus,
        electrical: electricalBus,
      };

      const noise = createSharedNoiseBuffer(ctx, 2.0);
      this.sharedNoise = noise;

      this.ambient = new AmbientAudio(ctx, ambientBus, noise);
      this.ambient.setZone(this.currentZone);
      this.ambient.setChapter(this.currentChapter);
      this.ambient.setAnomalyStage(this.currentAnomalyStage);
      this.ambient.setLoopState(this.wtLoopActive, this.wtLoopCount);

      this.electrical = new ElectricalAudio(ctx, electricalBus, noise);
      for (const pf of this.pendingFixtures) {
        this.electrical.registerFixture(pf.id, pf.position, pf.zone, pf.phaseOffset);
      }
      this.pendingFixtures.length = 0;

      this.randomScheduler = new RandomSoundScheduler(ctx, sfxBus, footstepsBus, noise);

      applyListenerPose(ctx.listener, this.listenerPos, this.listenerFwd, this.listenerUp, ctx.currentTime);

      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  }

  public getContext(): AudioContext | null {
    return this.ctx;
  }

  public getBus(category: AudioCategory): AudioNode | null {
    if (!this.masterGain || !this.buses) return null;
    if (category === 'master') return this.masterGain;
    return this.buses[category];
  }

  public getSharedNoiseBuffer(): AudioBuffer | null {
    return this.sharedNoise;
  }

  public createSpatialSource(
    category: Exclude<AudioCategory, 'master'>,
    opts: SpatialSourceOptions,
  ): SpatialAudioSource | null {
    if (!this.ctx || !this.buses) return null;
    return new SpatialAudioSource(this.ctx, this.buses[category], opts);
  }

  public isRunning(): boolean {
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  /** Sync Three.js camera world pose into Web Audio API AudioListener */
  public updateListenerFromVectors(pos: Vec3, forward: Vec3, up: Vec3) {
    this.listenerPos.x = pos.x;
    this.listenerPos.y = pos.y;
    this.listenerPos.z = pos.z;
    this.listenerFwd.x = forward.x;
    this.listenerFwd.y = forward.y;
    this.listenerFwd.z = forward.z;
    this.listenerUp.x = up.x;
    this.listenerUp.y = up.y;
    this.listenerUp.z = up.z;

    if (this.ctx && this.ctx.state === 'running') {
      applyListenerPose(
        this.ctx.listener,
        this.listenerPos,
        this.listenerFwd,
        this.listenerUp,
        this.ctx.currentTime,
      );
    }
  }

  public getListenerPosition(): Vec3 {
    return this.listenerPos;
  }

  public registerFixture(
    id: number,
    position: Vec3,
    zone: FixtureSyncPayload['zone'],
    phaseOffset: number,
  ) {
    const info: PendingFixture = { id, position: { ...position }, zone, phaseOffset };
    this.fixtureMap.set(id, info);
    if (this.electrical) {
      this.electrical.registerFixture(id, info.position, zone, phaseOffset);
    } else if (!this.pendingFixtures.some((p) => p.id === id)) {
      this.pendingFixtures.push(info);
    }
  }

  /** Forward real-time visual fixture state from AnomalySystem to ElectricalAudio */
  public syncFixtureState(payload: FixtureSyncPayload) {
    if (!this.electrical || !this.ctx || this.ctx.state !== 'running') return;
    this.electrical.syncFixture(payload, this.listenerPos);
  }

  public update(dt: number) {
    if (this.disposed || this.paused || !this.ctx || this.ctx.state !== 'running') return;
    this.randomScheduler?.update(
      dt,
      this.currentZone,
      this.currentChapter,
      this.currentAnomalyStage,
      this.listenerPos,
      this.listenerFwd,
      this.wtLoopActive,
    );
  }

  public onGameEvent(event: AudioGameEvent) {
    if (this.disposed) return;
    switch (event.type) {
      case 'zone_change':
        this.currentZone = event.zone;
        this.ambient?.setZone(event.zone);
        break;
      case 'chapter_change':
        this.currentChapter = event.chapter;
        this.ambient?.setChapter(event.chapter);
        break;
      case 'anomaly_change':
        this.currentAnomalyStage = event.stage;
        this.ambient?.setAnomalyStage(event.stage);
        break;
      case 'wt_loop_update':
        this.wtLoopActive = event.active;
        this.wtLoopCount = event.count;
        this.ambient?.setLoopState(event.active, event.count);
        break;
      case 'blackout':
        this.ambient?.setBlackoutDuck(event.active);
        break;
      case 'paused':
        this.setPaused(event.paused);
        break;
      case 'reset':
        this.currentZone = 'lobby';
        this.currentChapter = 'ch1';
        this.currentAnomalyStage = 0;
        this.wtLoopActive = false;
        this.wtLoopCount = 0;
        this.paused = false;
        this.ambient?.setZone('lobby');
        this.ambient?.setChapter('ch1');
        this.ambient?.setAnomalyStage(0);
        this.ambient?.setLoopState(false, 0);
        this.ambient?.setBlackoutDuck(false);
        this.ambient?.setAnomalyIntensity(0);
        this.ambient?.setZoneQuietness(0);
        this.randomScheduler?.reset();
        this.applyMasterGain(0.08);
        break;
      case 'player_moving':
        break;
    }
  }

  public setAnomalyIntensity(level: number) {
    this.ambient?.setAnomalyIntensity(level);
  }

  public setZoneQuietness(level: number) {
    this.ambient?.setZoneQuietness(level);
  }

  public setCategoryVolume(category: AudioCategory, value: number) {
    const clamped = Math.max(0, Math.min(1, value));
    this.volumes[category] = clamped;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (category === 'master') {
      this.applyMasterGain(0.06);
    } else if (this.buses) {
      this.buses[category].gain.setTargetAtTime(clamped, now, 0.06);
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    this.applyMasterGain(0.05);
  }

  public setPaused(paused: boolean) {
    if (this.paused === paused) return;
    this.paused = paused;
    // Softly duck master output during pause menus instead of abrupt audio drop
    this.applyMasterGain(paused ? 0.12 : 0.14);
  }

  public getVolumes(): AudioVolumeMap {
    return { ...this.volumes };
  }

  private effectiveMasterGain(): number {
    if (this.muted) return 0;
    return this.paused ? this.volumes.master * 0.16 : this.volumes.master;
  }

  private applyMasterGain(timeConstant: number) {
    if (!this.masterGain || !this.ctx) return;
    this.masterGain.gain.setTargetAtTime(
      this.effectiveMasterGain(),
      this.ctx.currentTime,
      timeConstant,
    );
  }

  public debugTriggerPipe(kind?: PipeSoundKind) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.randomScheduler?.triggerRandomPipe(this.currentZone, this.listenerPos, kind);
  }

  public debugTriggerFootstep() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.randomScheduler?.spawnFootstepSequence(
      this.currentZone,
      this.listenerPos,
      this.listenerFwd,
      this.currentAnomalyStage / 3,
    );
  }

  public getDebugStats(): AudioDebugSnapshot {
    const ambientDiag = this.ambient?.getDiagnostics() ?? { targetFreq: 0, targetGain: 0 };
    const elecDiag = this.electrical?.getDiagnostics() ?? {
      registered: this.fixtureMap.size,
      active: 0,
      flickering: 0,
    };
    const randDiag = this.randomScheduler?.getDiagnostics() ?? {
      activePipeVoices: 0,
      activeFootstepSequences: 0,
      lastPipeEvent: null,
      lastFootstepEvent: null,
    };
    return {
      contextState: this.ctx ? this.ctx.state : 'uninitialized',
      listenerPos: { ...this.listenerPos },
      listenerForward: { ...this.listenerFwd },
      activePipeVoices: randDiag.activePipeVoices,
      activeFootstepSequences: randDiag.activeFootstepSequences,
      registeredFixtures: elecDiag.registered,
      activeFixtures: elecDiag.active,
      flickeringFixtures: elecDiag.flickering,
      volumes: { ...this.volumes },
      muted: this.muted,
      paused: this.paused,
      currentZone: this.currentZone,
      currentChapter: this.currentChapter,
      droneTargetFreq: ambientDiag.targetFreq,
      droneTargetGain: ambientDiag.targetGain,
      lastPipeEvent: randDiag.lastPipeEvent,
      lastFootstepEvent: randDiag.lastFootstepEvent,
    };
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.ambient?.dispose();
    this.ambient = null;
    this.electrical?.dispose();
    this.electrical = null;
    this.randomScheduler?.dispose();
    this.randomScheduler = null;
    this.pendingFixtures.length = 0;
    this.fixtureMap.clear();
    if (this.buses) {
      try {
        this.buses.ambient.disconnect();
        this.buses.sfx.disconnect();
        this.buses.footsteps.disconnect();
        this.buses.electrical.disconnect();
      } catch {
        // ignore
      }
      this.buses = null;
    }
    try {
      this.masterGain?.disconnect();
      this.compressor?.disconnect();
    } catch {
      // ignore
    }
    this.masterGain = null;
    this.compressor = null;
    if (this.ctx) {
      if (this.ctx.state !== 'closed') {
        void this.ctx.close().catch(() => {});
      }
      this.ctx = null;
    }
    this.sharedNoise = null;
  }
}
