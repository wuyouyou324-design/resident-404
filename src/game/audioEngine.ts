import * as THREE from 'three';
import { AudioManager } from './audio/AudioManager';
import type { PipeSoundKind } from './audio/RandomSoundScheduler';
import type {
  AudioCategory,
  AudioDebugSnapshot,
  AudioGameEvent,
  FixtureSyncPayload,
} from './audio/audioTypes';
import type { FluorescentFixture } from './models/props';
import type { WalkableZone } from './types';

const _camPos = new THREE.Vector3();
const _camQuat = new THREE.Quaternion();
const _camFwd = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _fixPos = new THREE.Vector3();

export type VoiceClipId =
  | 'chen_ch1'
  | 'chen_ch2'
  | 'chen_ch3'
  | 'chen_ch4'
  | 'chen_ch5'
  | 'grandma_tape_1998'
  | 'grandma_rooftop_tape'
  | 'grandma_loop4'
  | 'stranger_knock_217';

const VOICE_CLIP_PATHS: Record<VoiceClipId, string> = {
  chen_ch1: '/audio/chen_ch1.wav',
  chen_ch2: '/audio/chen_ch2.wav',
  chen_ch3: '/audio/chen_ch3.wav',
  chen_ch4: '/audio/chen_ch4.wav',
  chen_ch5: '/audio/chen_ch5.wav',
  grandma_tape_1998: '/audio/grandma_tape_1998.wav',
  grandma_rooftop_tape: '/audio/grandma_rooftop_tape.wav',
  grandma_loop4: '/audio/grandma_loop4.wav',
  stranger_knock_217: '/audio/stranger_knock_217.wav',
};

const VOICE_PRELOAD_ORDER: VoiceClipId[] = [
  'chen_ch1',
  'stranger_knock_217',
  'grandma_tape_1998',
  'chen_ch2',
  'chen_ch3',
  'grandma_loop4',
  'grandma_rooftop_tape',
  'chen_ch4',
  'chen_ch5',
];

/**
 * Facade over the centralized 3D Spatial `AudioManager`.
 *
 * Keeps all scripted procedural SFX compatible with ResidentGameEngine while
 * guaranteeing a SINGLE shared Web Audio API `AudioContext`, category bus routing
 * (`master`, `ambient`, `sfx`, `footsteps`, `electrical`), Three.js AudioListener
 * camera synchronization, and per-fixture fluorescent audio synced strictly to AnomalySystem.
 */
export class HorrorAudioEngine {
  public readonly manager = new AudioManager();

  private readonly fixtureIds = new WeakMap<FluorescentFixture, number>();
  private readonly voiceBufferCache = new Map<VoiceClipId, AudioBuffer>();
  private readonly rawVoiceCache = new Map<VoiceClipId, ArrayBuffer>();
  private readonly rawFetchPromises = new Map<VoiceClipId, Promise<ArrayBuffer | null>>();
  private readonly decodePromises = new Map<VoiceClipId, Promise<AudioBuffer | null>>();
  private preloadTimer: number | null = null;
  private preloadStarted = false;
  private preloadDisposed = false;
  private decodeQueueRunning = false;
  private activeVoiceSource: AudioBufferSourceNode | null = null;
  private activeVoiceId: VoiceClipId | null = null;
  private activeVoiceNodes: AudioNode[] = [];
  private activeVoiceSeq = 0;
  private nextFixtureId = 1;
  private phoneTimer = 0;
  private ringingActive = false;
  private ringingPan = 0;
  private volume = 0.7;
  private muted = false;

  public unlock() {
    this.manager.unlock();
    this.manager.setCategoryVolume('master', this.volume);
    this.manager.setMuted(this.muted);
    this.startVoicePreload();
    this.scheduleDecodeQueue();
  }

  /** Begin staggered background fetching (and decoding once AudioContext exists) */
  public startVoicePreload() {
    if (this.preloadStarted || this.preloadDisposed) return;
    this.preloadStarted = true;
    this.runPreloadStep(0);
  }

  private runPreloadStep(index: number) {
    if (this.preloadDisposed || index >= VOICE_PRELOAD_ORDER.length) return;
    const id = VOICE_PRELOAD_ORDER[index];
    this.fetchVoiceBytes(id)
      .then(() => {
        if (this.preloadDisposed) return;
        this.scheduleDecodeQueue();
        this.preloadTimer = window.setTimeout(() => this.runPreloadStep(index + 1), 160);
      })
      .catch(() => {
        if (this.preloadDisposed) return;
        this.preloadTimer = window.setTimeout(() => this.runPreloadStep(index + 1), 240);
      });
  }

  private fetchVoiceBytes(id: VoiceClipId): Promise<ArrayBuffer | null> {
    if (this.voiceBufferCache.has(id)) return Promise.resolve(null);
    const raw = this.rawVoiceCache.get(id);
    if (raw) return Promise.resolve(raw);
    const inflight = this.rawFetchPromises.get(id);
    if (inflight) return inflight;

    const p = fetch(VOICE_CLIP_PATHS[id])
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arr) => {
        this.rawFetchPromises.delete(id);
        if (!this.preloadDisposed && !this.voiceBufferCache.has(id)) {
          this.rawVoiceCache.set(id, arr);
        }
        return arr;
      })
      .catch((err) => {
        this.rawFetchPromises.delete(id);
        console.warn(`Failed to preload voice clip "${id}":`, err);
        return null;
      });
    this.rawFetchPromises.set(id, p);
    return p;
  }

  private decodeVoice(id: VoiceClipId, ctx: AudioContext): Promise<AudioBuffer | null> {
    const cached = this.voiceBufferCache.get(id);
    if (cached) return Promise.resolve(cached);
    const inflight = this.decodePromises.get(id);
    if (inflight) return inflight;

    const p = this.fetchVoiceBytes(id)
      .then((bytes) => {
        if (!bytes || this.preloadDisposed) return null;
        // Take ownership before decodeAudioData detaches the ArrayBuffer
        this.rawVoiceCache.delete(id);
        return ctx.decodeAudioData(bytes);
      })
      .then((decoded) => {
        this.decodePromises.delete(id);
        if (decoded && !this.preloadDisposed) {
          this.voiceBufferCache.set(id, decoded);
        }
        return decoded;
      })
      .catch((err) => {
        this.decodePromises.delete(id);
        console.warn(`Failed to decode voice clip "${id}":`, err);
        return null;
      });
    this.decodePromises.set(id, p);
    return p;
  }

  private scheduleDecodeQueue() {
    if (this.decodeQueueRunning || this.preloadDisposed) return;
    const ctx = this.manager.getContext();
    if (!ctx) return;

    const nextId = VOICE_PRELOAD_ORDER.find(
      (id) => this.rawVoiceCache.has(id) && !this.voiceBufferCache.has(id) && !this.decodePromises.has(id),
    );
    if (!nextId) return;

    this.decodeQueueRunning = true;
    const runOne = () => {
      if (this.preloadDisposed) {
        this.decodeQueueRunning = false;
        return;
      }
      const liveCtx = this.manager.getContext();
      if (!liveCtx) {
        this.decodeQueueRunning = false;
        return;
      }
      this.decodeVoice(nextId, liveCtx).finally(() => {
        this.decodeQueueRunning = false;
        if (!this.preloadDisposed) {
          window.setTimeout(() => this.scheduleDecodeQueue(), 90);
        }
      });
    };

    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number })
      .requestIdleCallback;
    if (typeof ric === 'function') {
      ric(runOne, { timeout: 600 });
    } else {
      window.setTimeout(runOne, 80);
    }
  }

  public setVolume(vol: number, muted: boolean) {
    this.volume = vol;
    this.muted = muted;
    this.manager.setCategoryVolume('master', vol);
    this.manager.setMuted(muted);
  }

  public setCategoryVolume(category: AudioCategory, value: number) {
    if (category === 'master') this.volume = value;
    this.manager.setCategoryVolume(category, value);
  }

  public setPaused(paused: boolean) {
    this.manager.setPaused(paused);
  }

  public onGameEvent(event: AudioGameEvent) {
    this.manager.onGameEvent(event);
  }

  public setPhoneRinging(active: boolean, pan = 0) {
    this.ringingActive = active;
    this.ringingPan = pan;
    if (active) this.phoneTimer = 0.1;
  }

  public setAnomalyIntensity(level: number) {
    this.manager.setAnomalyIntensity(level);
  }

  /** Smoothly attenuate ambient building sounds for unnaturally quiet zones (e.g., 3F) */
  public setZoneQuietness(level: number) {
    this.manager.setZoneQuietness(level);
  }

  /** Register all 3D fluorescent light fixtures with ElectricalAudio (queues before unlock) */
  public registerFixtures(fixtures: FluorescentFixture[]) {
    for (const f of fixtures) {
      if (this.fixtureIds.has(f)) continue;
      const id = this.nextFixtureId++;
      this.fixtureIds.set(f, id);
      f.group.getWorldPosition(_fixPos);
      this.manager.registerFixture(
        id,
        { x: _fixPos.x, y: _fixPos.y, z: _fixPos.z },
        f.zone,
        f.phaseOffset,
      );
    }
  }

  /** Forward real-time visual state from AnomalySystem directly to ElectricalAudio */
  public syncFixtureFromAnomaly(
    fixture: FluorescentFixture,
    live: Omit<FixtureSyncPayload, 'id' | 'zone'>,
  ) {
    const id = this.fixtureIds.get(fixture);
    if (id === undefined) return;
    this.manager.syncFixtureState({
      id,
      zone: fixture.zone,
      ...live,
    });
  }

  /** Sync Three.js camera world position & orientation into Web Audio AudioListener */
  public updateListenerFromCamera(camera: THREE.Camera) {
    camera.getWorldPosition(_camPos);
    camera.getWorldQuaternion(_camQuat);
    _camFwd.set(0, 0, -1).applyQuaternion(_camQuat).normalize();
    _camUp.set(0, 1, 0).applyQuaternion(_camQuat).normalize();
    this.manager.updateListenerFromVectors(
      { x: _camPos.x, y: _camPos.y, z: _camPos.z },
      { x: _camFwd.x, y: _camFwd.y, z: _camFwd.z },
      { x: _camUp.x, y: _camUp.y, z: _camUp.z },
    );
  }

  /** Tick AudioManager schedulers (random pipes, creeping footsteps, 2F drag) & rotary phone ring */
  public update(dt: number, _flickerBuzzFactor?: number, _activeZone?: string) {
    this.manager.update(dt);

    if (this.ringingActive && this.manager.isRunning() && !this.manager.getDebugStats().paused) {
      this.phoneTimer -= dt;
      if (this.phoneTimer <= 0) {
        this.playRotaryRingBurst(this.ringingPan);
        this.phoneTimer = 3.2;
      }
    }
  }

  public getDebugStats(): AudioDebugSnapshot {
    return this.manager.getDebugStats();
  }

  public debugTriggerPipe(kind?: PipeSoundKind) {
    this.manager.debugTriggerPipe(kind);
  }

  public debugTriggerFootstep() {
    this.manager.debugTriggerFootstep();
  }

  private createBusPanner(
    category: 'sfx' | 'footsteps',
    pan: number,
  ): { ctx: AudioContext; out: AudioNode; panner: StereoPannerNode | null } | null {
    const ctx = this.manager.getContext();
    const bus = this.manager.getBus(category);
    if (!ctx || !bus || ctx.state !== 'running') return null;
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      p.connect(bus);
      return { ctx, out: p, panner: p };
    }
    return { ctx, out: bus, panner: null };
  }

  private getSfxBus(): { ctx: AudioContext; bus: AudioNode } | null {
    const ctx = this.manager.getContext();
    const bus = this.manager.getBus('sfx');
    if (!ctx || !bus || ctx.state !== 'running') return null;
    return { ctx, bus };
  }

  private getFootstepsBus(): { ctx: AudioContext; bus: AudioNode } | null {
    const ctx = this.manager.getContext();
    const bus = this.manager.getBus('footsteps');
    if (!ctx || !bus || ctx.state !== 'running') return null;
    return { ctx, bus };
  }

  private cleanupAfter(nodes: AudioNode[], delayMs: number) {
    window.setTimeout(() => {
      for (const n of nodes) {
        try {
          n.disconnect();
        } catch {
          // safe cleanup
        }
      }
    }, delayMs);
  }

  public playDoorKnock(pan = 0.35) {
    const target = this.createBusPanner('sfx', pan);
    if (!target) return;
    const { ctx, out, panner } = target;
    const now = ctx.currentTime;
    const cleanup: AudioNode[] = panner ? [panner] : [];
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.42;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(145 - i * 8, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.085);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.24, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.16);
      cleanup.push(osc, g);
    }
    this.cleanupAfter(cleanup, 1250);
  }

  public playCassettePlay() {
    const target = this.getSfxBus();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    this.playClick();

    const shared = this.manager.getSharedNoiseBuffer();
    const noise = ctx.createBufferSource();
    if (shared) {
      noise.buffer = shared;
    } else {
      const bufferSize = Math.floor(ctx.sampleRate * 1.4);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.35;
      }
      noise.buffer = buffer;
    }
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1400;
    filter.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now + 0.05);
    g.gain.linearRampToValueAtTime(0.032, now + 0.14);
    g.gain.setValueAtTime(0.032, now + 1.2);
    g.gain.linearRampToValueAtTime(0.001, now + 1.45);
    noise.connect(filter);
    filter.connect(g);
    g.connect(bus);
    noise.start(now + 0.05, Math.random() * 0.4, 1.4);

    const warble = ctx.createOscillator();
    const wg = ctx.createGain();
    warble.type = 'sine';
    warble.frequency.setValueAtTime(220, now + 0.1);
    warble.frequency.linearRampToValueAtTime(212, now + 1.3);
    wg.gain.setValueAtTime(0.001, now + 0.1);
    wg.gain.linearRampToValueAtTime(0.02, now + 0.35);
    wg.gain.exponentialRampToValueAtTime(0.0008, now + 1.4);
    warble.connect(wg);
    wg.connect(bus);
    warble.start(now + 0.1);
    warble.stop(now + 1.45);
    this.cleanupAfter([noise, filter, g, warble, wg], 1650);
  }

  public playLoopWhoosh() {
    const target = this.getSfxBus();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.85);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    osc.connect(g);
    g.connect(bus);
    osc.start(now);
    osc.stop(now + 1.0);
    this.cleanupAfter([osc, g], 1150);
  }

  public playWaterDrip(pan = 0) {
    const target = this.createBusPanner('sfx', pan);
    if (!target) return;
    const { ctx, out, panner } = target;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const base = 680 + Math.random() * 420;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 2.1, now + 0.055);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.032, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.14);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.16);
    this.cleanupAfter(panner ? [osc, gain, panner] : [osc, gain], 280);
  }

  public playRotaryRingBurst(pan = 0) {
    const target = this.createBusPanner('sfx', pan);
    if (!target) return;
    const { ctx, out, panner } = target;
    const now = ctx.currentTime;
    const cleanup: AudioNode[] = panner ? [panner] : [];
    for (let strike = 0; strike < 14; strike++) {
      const t = now + strike * 0.085;
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc2.type = 'sine';
      osc.frequency.setValueAtTime(strike % 2 === 0 ? 1180 : 1340, t);
      osc2.frequency.setValueAtTime(strike % 2 === 0 ? 2210 : 2480, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.075, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.072);
      osc.connect(g);
      osc2.connect(g);
      g.connect(out);
      osc.start(t);
      osc2.start(t);
      osc.stop(t + 0.08);
      osc2.stop(t + 0.08);
      cleanup.push(osc, osc2, g);
    }
    this.cleanupAfter(cleanup, 1450);
  }

  public playDistantFootsteps(pan: number) {
    const target = this.createBusPanner('footsteps', pan);
    if (!target) return;
    const { ctx, out, panner } = target;
    const now = ctx.currentTime;
    const count = 3 + Math.floor(Math.random() * 2);
    const cleanup: AudioNode[] = panner ? [panner] : [];
    for (let i = 0; i < count; i++) {
      const t = now + i * 0.62;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(92 + Math.random() * 14, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.048, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.2);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.22);
      cleanup.push(osc, g);
    }
    this.cleanupAfter(cleanup, count * 650 + 300);
  }

  public playFootstep(surface: WalkableZone['surface'], sprinting: boolean) {
    const target = this.getFootstepsBus();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    const pitch =
      surface === 'wood' ? 115 : surface === 'wet' ? 185 : surface === 'stairs' ? 132 : 98;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = surface === 'wet' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(pitch + (Math.random() - 0.5) * 20, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.085);
    const amp = sprinting ? 0.085 : 0.05;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(amp, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.1);
    osc.connect(g);
    g.connect(bus);
    osc.start(now);
    osc.stop(now + 0.11);
    this.cleanupAfter([osc, g], 200);
  }

  public playClick() {
    const target = this.getSfxBus();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.03);
    g.gain.setValueAtTime(0.04, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.035);
    osc.connect(g);
    g.connect(bus);
    osc.start(now);
    osc.stop(now + 0.04);
    this.cleanupAfter([osc, g], 120);
  }

  public playDoorCreak() {
    const target = this.getSfxBus();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 390;
    filter.Q.value = 8;
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.linearRampToValueAtTime(220, now + 0.25);
    osc.frequency.linearRampToValueAtTime(135, now + 0.65);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.06, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.68);
    osc.connect(filter);
    filter.connect(g);
    g.connect(bus);
    osc.start(now);
    osc.stop(now + 0.72);
    this.cleanupAfter([osc, filter, g], 850);
  }

  public playBreakerClunk() {
    const target = this.getSfxBus();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.22);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g);
    g.connect(bus);
    osc.start(now);
    osc.stop(now + 0.28);
    this.cleanupAfter([osc, g], 380);
  }

  public playAnomalySting() {
    const target = this.getSfxBus();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    const notes = [88, 93.5, 131];
    const cleanup: AudioNode[] = [];
    for (const f of notes) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * 0.94, now + 1.8);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.055, now + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 2.1);
      osc.connect(filter);
      filter.connect(g);
      g.connect(bus);
      osc.start(now);
      osc.stop(now + 2.15);
      cleanup.push(osc, filter, g);
    }
    this.cleanupAfter(cleanup, 2350);
  }

  public playPaperRustle() {
    const target = this.getSfxBus();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    const shared = this.manager.getSharedNoiseBuffer();
    const noise = ctx.createBufferSource();
    if (shared) {
      noise.buffer = shared;
    } else {
      const bufferSize = Math.floor(ctx.sampleRate * 0.14);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }
      noise.buffer = buffer;
    }
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    noise.connect(filter);
    filter.connect(g);
    g.connect(bus);
    noise.start(now, Math.random() * 0.4, 0.15);
    this.cleanupAfter([noise, filter, g], 280);
  }

  /** Muffled heavy chair/table scraping across tile behind the locked 2F door */
  public playFurnitureDrag(pan = 0) {
    const target = this.createBusPanner('sfx', pan);
    if (!target) return;
    const { ctx, out, panner } = target;
    const now = ctx.currentTime;

    const dur = 1.1 + Math.random() * 0.85;
    const noise = ctx.createBufferSource();
    const shared = this.manager.getSharedNoiseBuffer();
    if (shared) {
      noise.buffer = shared;
    } else {
      const bufSize = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        const t = i / bufSize;
        const env = Math.sin(t * Math.PI) * (0.6 + 0.4 * Math.sin(i * 0.018));
        data[i] = (Math.random() * 2 - 1) * env;
      }
      noise.buffer = buffer;
    }

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(160, now);
    filter.frequency.linearRampToValueAtTime(240, now + dur * 0.5);
    filter.frequency.linearRampToValueAtTime(135, now + dur);
    filter.Q.value = 3.2;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(g);
    g.connect(out);
    noise.start(now, Math.random() * 0.25, dur + 0.05);
    this.cleanupAfter(panner ? [noise, filter, g, panner] : [noise, filter, g], (dur + 0.25) * 1000);
  }

  /** Metallic handle rattle when trying a locked door */
  public playLockedRattle() {
    const target = this.getSfxBus();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    const cleanup: AudioNode[] = [];
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.09;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(310 - i * 28, t);
      osc.frequency.exponentialRampToValueAtTime(95, t + 0.055);
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      osc.connect(g);
      g.connect(bus);
      osc.start(t);
      osc.stop(t + 0.07);
      cleanup.push(osc, g);
    }
    this.cleanupAfter(cleanup, 400);
  }

  /** Crisp brass key tumbler turn & deadbolt unlock sound */
  public playKeyUnlock() {
    const target = this.getSfxBus();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    const freqs = [620, 440, 220];
    const cleanup: AudioNode[] = [];
    freqs.forEach((f, i) => {
      const t = now + i * 0.12;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = i === 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.65, t + 0.08);
      g.gain.setValueAtTime(i === 2 ? 0.1 : 0.075, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
      osc.connect(g);
      g.connect(bus);
      osc.start(t);
      osc.stop(t + 0.1);
      cleanup.push(osc, g);
    });
    this.cleanupAfter(cleanup, 500);
  }

  /** Very faint wet step sound when a new blood footprint batch manifests nearby */
  public playSubtleWetStep(pan = 0) {
    const target = this.createBusPanner('footsteps', pan);
    if (!target) return;
    const { ctx, out, panner } = target;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    const shared = this.manager.getSharedNoiseBuffer();
    if (shared) {
      noise.buffer = shared;
    } else {
      const bufSize = Math.floor(ctx.sampleRate * 0.12);
      const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        const env = Math.pow(1 - i / bufSize, 1.8);
        data[i] = (Math.random() * 2 - 1) * env;
      }
      noise.buffer = buffer;
    }
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 620;
    filter.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.036, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    noise.connect(filter);
    filter.connect(g);
    g.connect(out);
    noise.start(now, Math.random() * 0.5, 0.13);
    this.cleanupAfter(panner ? [noise, filter, g, panner] : [noise, filter, g], 250);
  }

  /** Distant unidentifiable echoing metallic groan / knock inside infinite loop stairwell */
  public playLoopDistantAnomaly(pan = 0) {
    const target = this.createBusPanner('sfx', pan);
    if (!target) return;
    const { ctx, out, panner } = target;
    const now = ctx.currentTime;
    if (Math.random() < 0.5) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140 + Math.random() * 45, now);
      osc.frequency.exponentialRampToValueAtTime(68, now + 1.45);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.045, now + 0.3);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 1.6);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 1.65);
      this.cleanupAfter(panner ? [osc, g, panner] : [osc, g], 1800);
    } else {
      panner?.disconnect();
      this.playDoorKnock(pan);
    }
  }

  /** Abrupt analog cassette stop click & dying hiss (used for rooftop tape) */
  public playTapeCutoff() {
    const target = this.getSfxBus();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    const shared = this.manager.getSharedNoiseBuffer();
    if (shared) {
      noise.buffer = shared;
    } else {
      const bufSize = Math.floor(ctx.sampleRate * 0.45);
      const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (i < bufSize * 0.7 ? 0.3 : 0.05);
      }
      noise.buffer = buffer;
    }
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1650;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.06, now);
    g.gain.setValueAtTime(0.001, now + 0.34);
    noise.connect(filter);
    filter.connect(g);
    g.connect(bus);
    noise.start(now, Math.random() * 0.25, 0.42);

    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(320, now + 0.33);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.38);
    og.gain.setValueAtTime(0.08, now + 0.33);
    og.gain.exponentialRampToValueAtTime(0.0008, now + 0.39);
    osc.connect(og);
    og.connect(bus);
    osc.start(now + 0.33);
    osc.stop(now + 0.4);
    this.cleanupAfter([noise, filter, g, osc, og], 550);
  }

  /** Resonant echoing water drops played in pure darkness during Loop 4 transition */
  public playDarknessDripSequence() {
    const ctx = this.manager.getContext();
    const bus = this.manager.getBus('sfx');
    if (!ctx || !bus || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const delays = [0.28, 1.15, 2.05, 3.0];
    const pans = [-0.28, 0.22, -0.1, 0.05];
    const cleanup: AudioNode[] = [];
    delays.forEach((d, idx) => {
      const t = now + d;
      const out = this.createBusPanner('sfx', pans[idx] ?? 0);
      if (!out) return;
      if (out.panner) cleanup.push(out.panner);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const base = 760 - idx * 35;
      osc.frequency.setValueAtTime(base, t);
      osc.frequency.exponentialRampToValueAtTime(base * 2.25, t + 0.065);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.075, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.28);
      osc.connect(g);
      g.connect(out.out);
      osc.start(t);
      osc.stop(t + 0.32);
      cleanup.push(osc, g);
    });
    this.cleanupAfter(cleanup, 3600);
  }

  /** Restrained low distant voice-like formant swell (never a jump scare) */
  public playMuffledVoiceCue(warm = false) {
    const target = this.getSfxBus();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(warm ? 185 : 138, now);
    osc.frequency.linearRampToValueAtTime(warm ? 168 : 124, now + 0.9);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(warm ? 620 : 480, now);
    filter.Q.value = 3.2;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.048, now + 0.16);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 1.05);
    osc.connect(filter);
    filter.connect(g);
    g.connect(bus);
    osc.start(now);
    osc.stop(now + 1.1);
    this.cleanupAfter([osc, filter, g], 1250);
  }

  /** Play a pre-generated voice line routed through the SFX bus */
  public playVoice(
    id: VoiceClipId,
    options?: {
      cassette?: boolean;
      distant?: boolean;
      muffledDoor?: boolean;
      pan?: number;
      delaySec?: number;
      gain?: number;
      onEnded?: () => void;
    },
  ) {
    this.stopVoice();
    const seq = ++this.activeVoiceSeq;
    const ctx = this.manager.getContext();
    const bus = this.manager.getBus('sfx');
    if (!ctx || !bus) return;

    const startPlayback = (buffer: AudioBuffer) => {
      if (seq !== this.activeVoiceSeq) return;
      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const gainNode = ctx.createGain();
      gainNode.gain.value =
        options?.gain ??
        (options?.cassette
          ? 0.92
          : options?.muffledDoor
            ? 0.95
            : options?.distant
              ? 0.85
              : 1.0);

      const nodes: AudioNode[] = [source, gainNode];
      let head: AudioNode = source;

      if (options?.cassette) {
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 230;
        hp.Q.value = 0.7;

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 3400;
        lp.Q.value = 0.9;

        const mid = ctx.createBiquadFilter();
        mid.type = 'peaking';
        mid.frequency.value = 1450;
        mid.Q.value = 1.1;
        mid.gain.value = 2.5;

        head.connect(hp);
        hp.connect(lp);
        lp.connect(mid);
        head = mid;
        nodes.push(hp, lp, mid);
      } else if (options?.muffledDoor) {
        // Sound passing through a closed wooden apartment door
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 140;
        hp.Q.value = 0.6;

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 1150;
        lp.Q.value = 0.85;

        head.connect(hp);
        hp.connect(lp);
        head = lp;
        nodes.push(hp, lp);
      } else if (options?.distant) {
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 2400;
        lp.Q.value = 0.6;
        head.connect(lp);
        head = lp;
        nodes.push(lp);
      }

      head.connect(gainNode);

      if (typeof options?.pan === 'number' && typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.value = Math.max(-1, Math.min(1, options.pan));
        gainNode.connect(panner);
        panner.connect(bus);
        nodes.push(panner);
      } else {
        gainNode.connect(bus);
      }

      this.activeVoiceSource = source;
      this.activeVoiceId = id;
      this.activeVoiceNodes = nodes;

      source.onended = () => {
        if (this.activeVoiceSeq === seq) {
          this.disconnectNodes(nodes);
          this.activeVoiceSource = null;
          this.activeVoiceId = null;
          this.activeVoiceNodes = [];
          options?.onEnded?.();
        }
      };

      const startAt = ctx.currentTime + (options?.delaySec ?? 0);
      source.start(Math.max(ctx.currentTime, startAt));
    };

    const cached = this.voiceBufferCache.get(id);
    if (cached) {
      startPlayback(cached);
      return;
    }

    this.decodeVoice(id, ctx).then((decoded) => {
      if (decoded) startPlayback(decoded);
    });
  }

  public stopVoice(onlyIfTape = false) {
    if (
      onlyIfTape &&
      this.activeVoiceId !== 'grandma_tape_1998' &&
      this.activeVoiceId !== 'grandma_rooftop_tape'
    ) {
      return;
    }
    this.activeVoiceSeq++;
    const src = this.activeVoiceSource;
    const nodes = this.activeVoiceNodes;
    this.activeVoiceSource = null;
    this.activeVoiceId = null;
    this.activeVoiceNodes = [];
    if (src) {
      src.onended = null;
      try {
        src.stop();
      } catch {
        // Already stopped
      }
    }
    this.disconnectNodes(nodes);
  }

  private disconnectNodes(nodes: AudioNode[]) {
    for (const node of nodes) {
      try {
        node.disconnect();
      } catch {
        // Ignore already disconnected node
      }
    }
  }

  public dispose() {
    this.preloadDisposed = true;
    if (this.preloadTimer !== null) {
      window.clearTimeout(this.preloadTimer);
      this.preloadTimer = null;
    }
    this.stopVoice();
    this.voiceBufferCache.clear();
    this.rawVoiceCache.clear();
    this.rawFetchPromises.clear();
    this.decodePromises.clear();
    this.manager.dispose();
  }
}
