import { SpatialAudioSource } from './SpatialAudioSource';
import type { FixtureAudioState, FixtureSyncPayload, Vec3 } from './audioTypes';

interface FixtureVoice {
  id: number;
  zone: FixtureSyncPayload['zone'];
  source: SpatialAudioSource;
  oscBase: OscillatorNode;
  oscBuzz: OscillatorNode;
  oscBuzzGain: GainNode;
  noiseGain: GainNode;
  crackleSource: AudioBufferSourceNode;
  baseFreq: number;
  lastState: FixtureAudioState;
  lastBurstTime: number;
  active: boolean;
  /** Subtle per-fixture character variance so lights never sound identical */
  timbreScale: number;
}

/**
 * Per-fixture 3D spatial fluorescent ballast & electrical buzz system.
 * Strictly driven by AnomalySystem's real light state via syncFixtureState() —
 * NEVER runs its own independent flicker randomness.
 */
export class ElectricalAudio {
  private readonly ctx: AudioContext;
  private readonly destination: AudioNode;
  private readonly sharedNoise: AudioBuffer;
  private readonly voices = new Map<number, FixtureVoice>();
  private readonly activationRadius = 18.0;
  private disposed = false;

  constructor(ctx: AudioContext, destination: AudioNode, sharedNoiseBuffer: AudioBuffer) {
    this.ctx = ctx;
    this.destination = destination;
    this.sharedNoise = sharedNoiseBuffer;
  }

  public registerFixture(
    id: number,
    position: Vec3,
    zone: FixtureSyncPayload['zone'],
    phaseOffset: number,
  ) {
    if (this.disposed || this.voices.has(id)) return;

    // Slight unique hum character per T8 tube (authentic 60Hz Taiwanese mains harmonics: 117..124 Hz)
    const variance = Math.sin(phaseOffset * 12.9898) * 0.5; // -0.5..0.5
    const baseFreq = 120 + variance * 6.5;
    const timbreScale = 0.78 + Math.abs(Math.cos(phaseOffset * 4.13)) * 0.45;

    const source = new SpatialAudioSource(this.ctx, this.destination, {
      position,
      refDistance: 1.4,
      maxDistance: 16.5,
      rolloffFactor: 1.55,
      distanceModel: 'inverse',
      lowpassFreq: 1950,
      initialGain: 0.0,
    });

    const oscBase = this.ctx.createOscillator();
    oscBase.type = 'triangle';
    oscBase.frequency.value = baseFreq;

    const oscBuzz = this.ctx.createOscillator();
    oscBuzz.type = 'sawtooth';
    oscBuzz.frequency.value = baseFreq * 2.0;

    const buzzFilter = this.ctx.createBiquadFilter();
    buzzFilter.type = 'bandpass';
    buzzFilter.frequency.value = 340 + variance * 140;
    buzzFilter.Q.value = 3.4;

    const oscBuzzGain = this.ctx.createGain();
    oscBuzzGain.gain.value = 0.24 * timbreScale;

    // Continuous looping starter-noise carrier gated silently until tube flickers
    const crackleSource = this.ctx.createBufferSource();
    crackleSource.buffer = this.sharedNoise;
    crackleSource.loop = true;
    const crackleFilter = this.ctx.createBiquadFilter();
    crackleFilter.type = 'bandpass';
    crackleFilter.frequency.value = 1850 + variance * 500;
    crackleFilter.Q.value = 2.6;
    const noiseGain = this.ctx.createGain();
    noiseGain.gain.value = 0.0;

    oscBase.connect(source.input);
    oscBuzz.connect(buzzFilter);
    buzzFilter.connect(oscBuzzGain);
    oscBuzzGain.connect(source.input);

    crackleSource.connect(crackleFilter);
    crackleFilter.connect(noiseGain);
    noiseGain.connect(source.input);

    oscBase.start();
    oscBuzz.start();
    crackleSource.start(0, Math.abs(variance) * 1.3);

    this.voices.set(id, {
      id,
      zone,
      source,
      oscBase,
      oscBuzz,
      oscBuzzGain,
      noiseGain,
      crackleSource,
      baseFreq,
      lastState: 'normal',
      lastBurstTime: 0,
      active: false,
      timbreScale,
    });
  }

  public updateFixturePosition(id: number, pos: Vec3) {
    const v = this.voices.get(id);
    if (v) v.source.setPosition(pos, false);
  }

  /**
   * Called strictly by AnomalySystem whenever a light fixture updates its live factor/state.
   * Synchronizes electrical buzz, stutter, starter crackle, decay-to-off, and smooth recovery.
   */
  public syncFixture(payload: FixtureSyncPayload, listenerPos: Vec3) {
    if (this.disposed) return;
    const v = this.voices.get(payload.id);
    if (!v) return;

    const now = this.ctx.currentTime;
    const dist = v.source.distanceTo(listenerPos);
    const inRange = dist <= this.activationRadius;

    if (!inRange) {
      if (v.active) {
        v.active = false;
        v.source.setGain(0, 0.14);
        v.noiseGain.gain.setTargetAtTime(0, now, 0.06);
      }
      v.lastState = payload.state;
      return;
    }

    v.active = true;
    const factor = Math.max(0, Math.min(1, payload.factor));
    const zoneScale = payload.zone === 'floor_404' ? 1.35 : payload.zone === 'rooftop' ? 0.85 : 1.0;

    if (payload.isBlackout || payload.state === 'off' || factor < 0.09) {
      // Tube off / blackout: decay electrical buzz smoothly to silence
      v.source.setGain(0.0001, 0.09);
      v.noiseGain.gain.setTargetAtTime(0.0, now, 0.04);
      v.oscBase.frequency.setTargetAtTime(v.baseFreq * 0.86, now, 0.08);
    } else if (payload.state === 'flickering' || payload.flickerBurst) {
      // Tube actively stuttering: sync buzz volume & starter crackle directly to live light factor!
      const instability = 1.0 - factor;
      const targetGain = (0.018 + instability * 0.048) * v.timbreScale * zoneScale;
      v.source.setGain(targetGain, 0.02);
      v.oscBase.frequency.setTargetAtTime(
        v.baseFreq + (factor < 0.45 ? -9 : 7),
        now,
        0.02,
      );
      v.oscBuzzGain.gain.setTargetAtTime((0.36 + instability * 0.52) * v.timbreScale, now, 0.02);
      v.noiseGain.gain.setTargetAtTime(
        factor < 0.65 ? 0.16 + instability * 0.22 : 0.03,
        now,
        0.015,
      );
      v.source.setFilterFrequency(2600 + instability * 1800, 0.04);
      v.lastBurstTime = now;
    } else {
      // Normal steady fluorescent ballast hum — very subtle, never intrusive
      const steadyGain = 0.013 * factor * v.timbreScale * zoneScale;
      const recovering = v.lastState === 'off' || v.lastState === 'flickering';
      v.source.setGain(steadyGain, recovering ? 0.18 : 0.12);
      v.oscBase.frequency.setTargetAtTime(v.baseFreq, now, 0.14);
      v.oscBuzzGain.gain.setTargetAtTime(0.22 * v.timbreScale, now, 0.12);
      v.noiseGain.gain.setTargetAtTime(0.0, now, 0.08);
      v.source.setFilterFrequency(1650, 0.15);
    }

    v.lastState = payload.state;
  }

  public getDiagnostics(): {
    registered: number;
    active: number;
    flickering: number;
  } {
    let active = 0;
    let flickering = 0;
    for (const v of this.voices.values()) {
      if (v.active) active += 1;
      if (v.active && v.lastState === 'flickering') flickering += 1;
    }
    return { registered: this.voices.size, active, flickering };
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const v of this.voices.values()) {
      try {
        v.oscBase.stop();
        v.oscBuzz.stop();
        v.crackleSource.stop();
      } catch {
        // ignore if already stopped
      }
      try {
        v.oscBase.disconnect();
        v.oscBuzz.disconnect();
        v.oscBuzzGain.disconnect();
        v.noiseGain.disconnect();
        v.crackleSource.disconnect();
      } catch {
        // ignore
      }
      v.source.dispose();
    }
    this.voices.clear();
  }
}
