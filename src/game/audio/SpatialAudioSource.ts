import { applyPannerPosition, type SpatialSourceOptions, type Vec3 } from './audioTypes';

/**
 * Wraps a single 3D-positioned Web Audio signal chain:
 *   [input] -> [filter] -> [gain] -> [panner (HRTF / equalpower)] -> [destinationBus]
 * Supports smooth gain fading, dynamic position updates, distance attenuation,
 * and deterministic node disconnection to prevent leaks.
 */
export class SpatialAudioSource {
  private readonly ctx: AudioContext;
  public readonly input: GainNode;
  public readonly filter: BiquadFilterNode;
  public readonly gainNode: GainNode;
  public readonly panner: PannerNode;
  private position: Vec3;
  private disposed = false;

  constructor(ctx: AudioContext, destination: AudioNode, opts: SpatialSourceOptions) {
    this.ctx = ctx;
    this.position = { ...opts.position };

    this.input = ctx.createGain();
    this.input.gain.value = 1;

    this.filter = ctx.createBiquadFilter();
    if (opts.highpassFreq !== undefined) {
      this.filter.type = 'highpass';
      this.filter.frequency.value = opts.highpassFreq;
    } else {
      this.filter.type = 'lowpass';
      this.filter.frequency.value = opts.lowpassFreq ?? 12000;
    }
    this.filter.Q.value = 0.7;

    this.gainNode = ctx.createGain();
    this.gainNode.gain.value = opts.initialGain ?? 1.0;

    this.panner = ctx.createPanner();
    // Prefer HRTF for authentic front/back/elevation 3D localization; fallback to equalpower
    try {
      this.panner.panningModel = 'HRTF';
    } catch {
      this.panner.panningModel = 'equalpower';
    }
    this.panner.distanceModel = opts.distanceModel ?? 'inverse';
    this.panner.refDistance = opts.refDistance ?? 1.6;
    this.panner.maxDistance = opts.maxDistance ?? 22;
    this.panner.rolloffFactor = opts.rolloffFactor ?? 1.25;
    this.panner.coneInnerAngle = 360;
    this.panner.coneOuterAngle = 360;
    this.panner.coneOuterGain = 0;

    applyPannerPosition(this.panner, this.position);

    this.input.connect(this.filter);
    this.filter.connect(this.gainNode);
    this.gainNode.connect(this.panner);
    this.panner.connect(destination);
  }

  public getPosition(): Vec3 {
    return this.position;
  }

  public setPosition(pos: Vec3, smooth = false) {
    if (this.disposed) return;
    this.position.x = pos.x;
    this.position.y = pos.y;
    this.position.z = pos.z;
    applyPannerPosition(this.panner, pos, smooth ? this.ctx.currentTime : undefined);
  }

  public setGain(value: number, timeConstant = 0.08) {
    if (this.disposed) return;
    const clamped = Math.max(0, value);
    this.gainNode.gain.setTargetAtTime(clamped, this.ctx.currentTime, timeConstant);
  }

  public setFilterFrequency(hz: number, timeConstant = 0.1) {
    if (this.disposed) return;
    const clamped = Math.max(40, Math.min(20000, hz));
    this.filter.frequency.setTargetAtTime(clamped, this.ctx.currentTime, timeConstant);
  }

  public fadeIn(targetGain: number, durationSec = 0.25) {
    if (this.disposed) return;
    const now = this.ctx.currentTime;
    this.gainNode.gain.cancelScheduledValues(now);
    this.gainNode.gain.setValueAtTime(Math.max(0.0001, this.gainNode.gain.value), now);
    this.gainNode.gain.linearRampToValueAtTime(Math.max(0, targetGain), now + durationSec);
  }

  public fadeOut(durationSec = 0.25) {
    if (this.disposed) return;
    const now = this.ctx.currentTime;
    this.gainNode.gain.cancelScheduledValues(now);
    this.gainNode.gain.setValueAtTime(Math.max(0.0001, this.gainNode.gain.value), now);
    this.gainNode.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
  }

  public distanceTo(p: Vec3): number {
    return Math.hypot(this.position.x - p.x, this.position.y - p.y, this.position.z - p.z);
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    try {
      this.input.disconnect();
      this.filter.disconnect();
      this.gainNode.disconnect();
      this.panner.disconnect();
    } catch {
      // Safe cleanup even if context is closing/closed
    }
  }
}
