import { SpatialAudioSource } from './SpatialAudioSource';
import type { Vec3 } from './audioTypes';
import type { AnomalyStage, ChapterId, ZoneId } from '../types';
import { Y_1F, Y_2F, Y_3F, Y_404, Y_4F, Y_RF } from '../worldLayout';

export type PipeSoundKind = 'pipe_knock' | 'pipe_vib' | 'pipe_clank' | 'pipe_drip' | 'pipe_flow';

interface PipeAnchor {
  pos: Vec3;
  zones: ZoneId[];
  weight: number;
}

interface FootstepSequence {
  id: number;
  source: SpatialAudioSource;
  pos: Vec3;
  stepDelta: Vec3;
  stepsRemaining: number;
  nextStepTimer: number;
  baseInterval: number;
  pattern: 'approach' | 'pass_by' | 'retreat' | 'stationary';
  stopOnLook: boolean;
  stoppedOnLook: boolean;
  volumeScale: number;
}

/** Realistic pipe, wall-riser, ceiling, stairwell & water-tower source positions */
const PIPE_ANCHORS: PipeAnchor[] = [
  // 1F Lobby & ceiling risers
  { pos: { x: -3.6, y: Y_1F + 2.5, z: 2.8 }, zones: ['lobby', 'stairwell_a'], weight: 1.0 },
  { pos: { x: 3.4, y: Y_1F + 2.7, z: -2.4 }, zones: ['lobby'], weight: 0.8 },
  // Stairwell vertical standpipes
  { pos: { x: 3.6, y: Y_2F + 1.8, z: 6.2 }, zones: ['stairwell_a', 'floor_2f'], weight: 1.1 },
  { pos: { x: -1.4, y: Y_2F + 2.4, z: 3.2 }, zones: ['floor_2f', 'stairwell_a'], weight: 1.0 },
  // 4F Corridor pipes (along east wall conduit x=0.68)
  { pos: { x: 0.65, y: Y_4F + 2.65, z: -1.6 }, zones: ['corridor', 'room_402'], weight: 1.2 },
  { pos: { x: 0.65, y: Y_4F + 2.6, z: -6.4 }, zones: ['corridor', 'room_402'], weight: 1.1 },
  { pos: { x: -0.5, y: Y_4F + 2.8, z: -9.8 }, zones: ['corridor'], weight: 0.9 },
  // Room 402 old plumbing wall
  { pos: { x: -7.5, y: Y_4F + 1.6, z: -6.9 }, zones: ['room_402'], weight: 0.9 },
  // Water Tower infinite stairwell & pipes
  { pos: { x: 5.5, y: 5.4, z: 9.8 }, zones: ['water_tower_stairs'], weight: 1.3 },
  { pos: { x: 7.9, y: 2.4, z: -3.2 }, zones: ['water_tower_stairs'], weight: 1.2 },
  { pos: { x: 4.9, y: 4.1, z: 3.2 }, zones: ['water_tower_stairs', 'corridor'], weight: 1.0 },
  // Rooftop stainless steel water towers
  { pos: { x: -5.2, y: Y_RF + 1.1, z: -6.3 }, zones: ['rooftop'], weight: 1.6 },
  { pos: { x: -2.5, y: Y_RF + 0.9, z: -6.6 }, zones: ['rooftop'], weight: 1.3 },
  { pos: { x: 1.4, y: Y_RF + 2.1, z: 2.6 }, zones: ['rooftop', 'stairwell_b'], weight: 0.9 },
  // Floor 404 looping corridor wet pipes
  { pos: { x: -1.9, y: Y_404 + 2.9, z: -8.5 }, zones: ['floor_404'], weight: 1.2 },
  { pos: { x: 1.9, y: Y_404 + 2.6, z: -16.2 }, zones: ['floor_404'], weight: 1.1 },
];

/**
 * Schedules irregular, non-repeating 3D spatial environmental sounds with strict polyphony caps:
 * - Random Pipe Noises (knock, vibration, distant clank, water drip/flow)
 * - Creeping Distant Footsteps (psychological dread — can drift closer, pass, retreat, or stop when player looks!)
 * - Muffled 2F furniture drag behind locked 2F door
 */
export class RandomSoundScheduler {
  private readonly ctx: AudioContext;
  private readonly sfxBus: AudioNode;
  private readonly footstepsBus: AudioNode;
  private readonly sharedNoise: AudioBuffer;

  private readonly maxPipeVoices = 3;
  private readonly maxFootstepSequences = 1;
  private activePipeVoices = 0;
  private nextPipeTimer = 3.2;
  private nextFootstepTimer = 11.5;
  private nextDragTimer = 6.5;
  private seqCounter = 1;
  private footstepSeqs: FootstepSequence[] = [];
  private readonly activePipeCleanups = new Map<number, () => void>();
  private disposed = false;

  private lastPipeEvent: { kind: string; position: Vec3; time: number } | null = null;
  private lastFootstepEvent: {
    position: Vec3;
    pattern: string;
    stoppedOnLook: boolean;
    time: number;
  } | null = null;

  constructor(
    ctx: AudioContext,
    sfxBus: AudioNode,
    footstepsBus: AudioNode,
    sharedNoiseBuffer: AudioBuffer,
  ) {
    this.ctx = ctx;
    this.sfxBus = sfxBus;
    this.footstepsBus = footstepsBus;
    this.sharedNoise = sharedNoiseBuffer;
  }

  public reset() {
    for (const seq of this.footstepSeqs) {
      seq.source.dispose();
    }
    this.footstepSeqs = [];
    for (const [tid, cleanup] of this.activePipeCleanups) {
      window.clearTimeout(tid);
      cleanup();
    }
    this.activePipeCleanups.clear();
    this.activePipeVoices = 0;
    this.nextPipeTimer = 3.2 + Math.random() * 2.5;
    this.nextFootstepTimer = 11.0 + Math.random() * 6.0;
    this.nextDragTimer = 6.5 + Math.random() * 5.0;
  }

  public update(
    dt: number,
    zone: ZoneId,
    chapter: ChapterId,
    anomalyStage: AnomalyStage,
    listenerPos: Vec3,
    listenerFwd: Vec3,
    wtLoopActive: boolean,
  ) {
    if (this.disposed) return;

    // Preserve eerie silence on 3F — no random pipe drips or footsteps!
    const isHushed3F = zone === 'floor_3f';
    const tension = Math.min(1, anomalyStage * 0.25 + (chapter === 'ch3' ? 0.25 : chapter === 'ch4' ? 0.35 : chapter === 'ch5' ? 0.45 : 0) + (wtLoopActive ? 0.2 : 0));

    // 1. Random Pipe Noises (irregular intervals, weighted probabilities)
    if (!isHushed3F) {
      this.nextPipeTimer -= dt;
      if (this.nextPipeTimer <= 0) {
        if (this.activePipeVoices < this.maxPipeVoices) {
          this.triggerRandomPipe(zone, listenerPos);
        }
        // Irregular interval: generous quiet gaps (3.8s .. 11.5s)
        this.nextPipeTimer = (3.8 + Math.random() * 7.7) * (1.0 - tension * 0.25);
      }
    }

    // 2. Locked 2F door muffled furniture drag (only on 2F landing)
    if (zone === 'floor_2f') {
      this.nextDragTimer -= dt;
      if (this.nextDragTimer <= 0) {
        this.trigger2FFurnitureDrag();
        this.nextDragTimer = 9.0 + Math.random() * 10.5;
      }
    }

    // 3. Creeping Distant Footsteps (psychological, never fixed pattern, stops on look sometimes)
    if (!isHushed3F && zone !== 'lobby') {
      this.nextFootstepTimer -= dt;
      if (this.nextFootstepTimer <= 0 && this.footstepSeqs.length < this.maxFootstepSequences) {
        this.spawnFootstepSequence(zone, listenerPos, listenerFwd, tension);
        this.nextFootstepTimer = (15.0 + Math.random() * 18.0) * (1.0 - tension * 0.28);
      }
    } else if (zone === 'lobby') {
      // Allow very rare faint upstairs footsteps in lobby
      this.nextFootstepTimer -= dt * 0.45;
      if (this.nextFootstepTimer <= 0 && this.footstepSeqs.length < this.maxFootstepSequences) {
        this.spawnFootstepSequence(zone, listenerPos, listenerFwd, 0.1);
        this.nextFootstepTimer = 26.0 + Math.random() * 22.0;
      }
    }

    // Update active creeping footstep sequences
    for (let i = this.footstepSeqs.length - 1; i >= 0; i--) {
      const seq = this.footstepSeqs[i];
      // Check if player just turned directly toward this footstep source
      if (seq.stopOnLook && !seq.stoppedOnLook) {
        const dx = seq.pos.x - listenerPos.x;
        const dz = seq.pos.z - listenerPos.z;
        const d = Math.hypot(dx, dz) || 1;
        const dot = (dx * listenerFwd.x + dz * listenerFwd.z) / d;
        if (dot > 0.78 && d > 3.2) {
          seq.stoppedOnLook = true;
          seq.stepsRemaining = 0;
          if (this.lastFootstepEvent) {
            this.lastFootstepEvent.stoppedOnLook = true;
          }
          seq.source.dispose();
          this.footstepSeqs.splice(i, 1);
          continue;
        }
      }

      seq.nextStepTimer -= dt;
      if (seq.nextStepTimer <= 0) {
        if (seq.stepsRemaining <= 0) {
          seq.source.dispose();
          this.footstepSeqs.splice(i, 1);
          continue;
        }
        // Keep footsteps from ever landing right inside the player's ear
        const nextX = seq.pos.x + seq.stepDelta.x;
        const nextZ = seq.pos.z + seq.stepDelta.z;
        const distToPlayer = Math.hypot(nextX - listenerPos.x, nextZ - listenerPos.z);
        if (distToPlayer >= 3.8) {
          seq.pos.x = nextX;
          seq.pos.y += seq.stepDelta.y;
          seq.pos.z = nextZ;
          seq.source.setPosition(seq.pos, true);
        }
        this.playOneDistantStep(seq.source, seq.volumeScale, distToPlayer);
        seq.stepsRemaining -= 1;
        // Organic irregular human-like (or slightly unnatural) cadence jitter
        seq.nextStepTimer = seq.baseInterval * (0.86 + Math.random() * 0.28);
      }
    }
  }

  /** Manually trigger a distant pipe sound (useful for runtime verification & scripted beats) */
  public triggerRandomPipe(zone: ZoneId, listenerPos: Vec3, forcedKind?: PipeSoundKind) {
    if (this.disposed || this.activePipeVoices >= this.maxPipeVoices) return;

    // Pick anchors matching current zone, with fallback to nearby building risers
    let pool = PIPE_ANCHORS.filter((a) => a.zones.includes(zone));
    if (pool.length === 0) pool = PIPE_ANCHORS;
    const totalW = pool.reduce((acc, a) => acc + a.weight, 0);
    let r = Math.random() * totalW;
    let chosen = pool[0];
    for (const a of pool) {
      r -= a.weight;
      if (r <= 0) {
        chosen = a;
        break;
      }
    }
    const pos: Vec3 = {
      x: chosen.pos.x + (Math.random() - 0.5) * 0.9,
      y: chosen.pos.y + (Math.random() - 0.5) * 0.35,
      z: chosen.pos.z + (Math.random() - 0.5) * 0.9,
    };

    // Weighted probability across sound kinds
    let kind: PipeSoundKind = forcedKind ?? 'pipe_drip';
    if (!forcedKind) {
      const p = Math.random();
      if (p < 0.34) kind = 'pipe_drip';
      else if (p < 0.56) kind = 'pipe_knock';
      else if (p < 0.76) kind = 'pipe_vib';
      else if (p < 0.9) kind = 'pipe_clank';
      else kind = 'pipe_flow';
    }

    const src = new SpatialAudioSource(this.ctx, this.sfxBus, {
      position: pos,
      refDistance: 1.8,
      maxDistance: 24,
      rolloffFactor: 1.25,
      lowpassFreq: Math.hypot(pos.x - listenerPos.x, pos.y - listenerPos.y, pos.z - listenerPos.z) > 10 ? 1800 : 4800,
    });

    this.activePipeVoices += 1;
    this.lastPipeEvent = { kind, position: pos, time: this.ctx.currentTime };
    const now = this.ctx.currentTime;
    const oneShotNodes: AudioNode[] = [];
    let cleanupMs = 900;

    if (kind === 'pipe_drip') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const f = 660 + Math.random() * 440;
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 2.15, now + 0.055);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
      osc.connect(g);
      g.connect(src.input);
      osc.start(now);
      osc.stop(now + 0.28);
      oneShotNodes.push(osc, g);
      cleanupMs = 420;
    } else if (kind === 'pipe_knock') {
      const knocks = Math.random() < 0.5 ? 2 : 1;
      for (let k = 0; k < knocks; k++) {
        const t = now + k * (0.14 + Math.random() * 0.12);
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(210 + Math.random() * 90, t);
        osc.frequency.exponentialRampToValueAtTime(64, t + 0.09);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.14, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        osc.connect(g);
        g.connect(src.input);
        osc.start(t);
        osc.stop(t + 0.18);
        oneShotNodes.push(osc, g);
      }
      cleanupMs = 650;
    } else if (kind === 'pipe_vib') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 185 + Math.random() * 85;
      bp.Q.value = 6.5;
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(86 + Math.random() * 20, now);
      osc.frequency.linearRampToValueAtTime(72, now + 0.9);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.065, now + 0.18);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);
      osc.connect(bp);
      bp.connect(g);
      g.connect(src.input);
      osc.start(now);
      osc.stop(now + 1.1);
      oneShotNodes.push(osc, bp, g);
      cleanupMs = 1250;
    } else if (kind === 'pipe_clank') {
      const freqs = [440 + Math.random() * 140, 710 + Math.random() * 180];
      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.92, now + 0.5);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(idx === 0 ? 0.08 : 0.04, now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
        osc.connect(g);
        g.connect(src.input);
        osc.start(now);
        osc.stop(now + 0.6);
        oneShotNodes.push(osc, g);
      });
      cleanupMs = 750;
    } else {
      // Faint rush of water inside wall riser
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.sharedNoise;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(520, now);
      bp.frequency.linearRampToValueAtTime(340, now + 1.4);
      bp.Q.value = 1.4;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.045, now + 0.35);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);
      noise.connect(bp);
      bp.connect(g);
      g.connect(src.input);
      noise.start(now, Math.random() * 0.5);
      noise.stop(now + 1.55);
      oneShotNodes.push(noise, bp, g);
      cleanupMs = 1700;
    }

    const cleanup = () => {
      for (const n of oneShotNodes) {
        try {
          if ('stop' in n && typeof (n as AudioScheduledSourceNode).stop === 'function') {
            (n as AudioScheduledSourceNode).stop();
          }
        } catch {
          // already stopped
        }
        try {
          n.disconnect();
        } catch {
          // safe cleanup
        }
      }
      src.dispose();
    };

    const tid = window.setTimeout(() => {
      this.activePipeCleanups.delete(tid);
      cleanup();
      this.activePipeVoices = Math.max(0, this.activePipeVoices - 1);
    }, cleanupMs);
    this.activePipeCleanups.set(tid, cleanup);
  }

  /** Spatialized muffled furniture dragging behind the locked 2F door */
  public trigger2FFurnitureDrag() {
    if (this.disposed || this.activePipeVoices >= this.maxPipeVoices) return;
    const src = new SpatialAudioSource(this.ctx, this.sfxBus, {
      position: { x: -0.5 + (Math.random() - 0.5) * 1.4, y: Y_2F + 0.25, z: -2.6 - Math.random() * 2.5 },
      refDistance: 1.5,
      maxDistance: 18,
      rolloffFactor: 1.25,
      lowpassFreq: 850,
    });
    this.activePipeVoices += 1;
    const now = this.ctx.currentTime;
    const dur = 1.2 + Math.random() * 0.7;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.sharedNoise;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(155, now);
    bp.frequency.linearRampToValueAtTime(235, now + dur * 0.5);
    bp.frequency.linearRampToValueAtTime(130, now + dur);
    bp.Q.value = 3.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.16);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    noise.connect(bp);
    bp.connect(g);
    g.connect(src.input);
    noise.start(now, Math.random() * 0.4);
    noise.stop(now + dur + 0.05);
    const cleanup = () => {
      try {
        noise.stop();
      } catch {
        // already stopped
      }
      try {
        noise.disconnect();
        bp.disconnect();
        g.disconnect();
      } catch {
        // safe cleanup
      }
      src.dispose();
    };
    const tid = window.setTimeout(() => {
      this.activePipeCleanups.delete(tid);
      cleanup();
      this.activePipeVoices = Math.max(0, this.activePipeVoices - 1);
    }, (dur + 0.25) * 1000);
    this.activePipeCleanups.set(tid, cleanup);
  }

  public spawnFootstepSequence(
    zone: ZoneId,
    listenerPos: Vec3,
    listenerFwd: Vec3,
    tension: number,
  ) {
    if (this.disposed) return;

    // Bias spawn behind or off-axis from where the player is looking, at least 5.5..10.5m away
    const behindAngle = Math.atan2(-listenerFwd.x, -listenerFwd.z) + (Math.random() - 0.5) * 1.9;
    const dist = 6.2 + Math.random() * 4.5;
    let yOffset = 0;
    if (zone === 'lobby') yOffset = 3.6; // faint steps overhead on 2F
    else if (zone === 'room_402' && Math.random() < 0.65) yOffset = 0;
    else if (zone === 'corridor' && Math.random() < 0.35) yOffset = 3.6; // faint steps above toward rooftop

    const pos: Vec3 = {
      x: listenerPos.x + Math.sin(behindAngle) * dist,
      y: listenerPos.y + yOffset,
      z: listenerPos.z + Math.cos(behindAngle) * dist,
    };

    const pRoll = Math.random();
    const pattern: FootstepSequence['pattern'] =
      pRoll < 0.42 ? 'approach' : pRoll < 0.66 ? 'pass_by' : pRoll < 0.86 ? 'retreat' : 'stationary';

    const dirX = listenerPos.x - pos.x;
    const dirZ = listenerPos.z - pos.z;
    const len = Math.hypot(dirX, dirZ) || 1;
    const nx = dirX / len;
    const nz = dirZ / len;

    const stride = 0.62;
    const stepDelta: Vec3 =
      pattern === 'approach'
        ? { x: nx * stride, y: 0, z: nz * stride }
        : pattern === 'retreat'
          ? { x: -nx * stride, y: 0, z: -nz * stride }
          : pattern === 'pass_by'
            ? { x: -nz * stride, y: 0, z: nx * stride }
            : { x: 0, y: 0, z: 0 };

    const src = new SpatialAudioSource(this.ctx, this.footstepsBus, {
      position: pos,
      refDistance: 2.0,
      maxDistance: 26,
      rolloffFactor: 1.35,
      lowpassFreq: yOffset > 0 ? 480 : 1200,
    });

    const seq: FootstepSequence = {
      id: this.seqCounter++,
      source: src,
      pos,
      stepDelta,
      stepsRemaining: 3 + Math.floor(Math.random() * 5),
      nextStepTimer: 0.25,
      baseInterval: 0.62 + Math.random() * 0.26,
      pattern,
      stopOnLook: Math.random() < 0.58,
      stoppedOnLook: false,
      volumeScale: 0.55 + tension * 0.35,
    };
    this.footstepSeqs.push(seq);
    this.lastFootstepEvent = {
      position: { ...pos },
      pattern,
      stoppedOnLook: false,
      time: this.ctx.currentTime,
    };
  }

  private playOneDistantStep(source: SpatialAudioSource, volumeScale: number, dist: number) {
    const now = this.ctx.currentTime;
    // Dynamic air/wall muffling — farther sounds are darker & softer
    source.setFilterFrequency(dist > 8 ? 540 : dist > 5 ? 920 : 1450, 0.05);

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(86 + Math.random() * 20, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11 * volumeScale, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(g);
    g.connect(source.input);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public getDiagnostics() {
    return {
      activePipeVoices: this.activePipeVoices,
      activeFootstepSequences: this.footstepSeqs.length,
      lastPipeEvent: this.lastPipeEvent,
      lastFootstepEvent: this.lastFootstepEvent,
    };
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const seq of this.footstepSeqs) {
      seq.source.dispose();
    }
    this.footstepSeqs = [];
    for (const [tid, cleanup] of this.activePipeCleanups) {
      window.clearTimeout(tid);
      cleanup();
    }
    this.activePipeCleanups.clear();
    this.activePipeVoices = 0;
  }
}
