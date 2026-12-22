import type { AnomalyStage, ChapterId, ZoneId } from '../types';

interface ZoneDroneProfile {
  baseFreq: number;
  detuneRatio: number;
  filterCutoff: number;
  gain: number;
  lfoRate: number;
}

const ZONE_PROFILES: Record<ZoneId, ZoneDroneProfile> = {
  lobby: { baseFreq: 54, detuneRatio: 2.008, filterCutoff: 150, gain: 0.068, lfoRate: 0.09 },
  stairwell_a: { baseFreq: 50, detuneRatio: 1.502, filterCutoff: 135, gain: 0.075, lfoRate: 0.11 },
  floor_2f: { baseFreq: 49, detuneRatio: 1.495, filterCutoff: 128, gain: 0.078, lfoRate: 0.1 },
  // 3F is unnaturally hushed — very low quiet sub-drone only
  floor_3f: { baseFreq: 44, detuneRatio: 1.004, filterCutoff: 88, gain: 0.018, lfoRate: 0.06 },
  corridor: { baseFreq: 52, detuneRatio: 1.995, filterCutoff: 145, gain: 0.072, lfoRate: 0.1 },
  room_402: { baseFreq: 58, detuneRatio: 1.503, filterCutoff: 130, gain: 0.056, lfoRate: 0.08 },
  stairwell_b: { baseFreq: 48, detuneRatio: 1.488, filterCutoff: 138, gain: 0.082, lfoRate: 0.12 },
  water_tower_stairs: { baseFreq: 46, detuneRatio: 1.414, filterCutoff: 162, gain: 0.092, lfoRate: 0.15 },
  rooftop: { baseFreq: 62, detuneRatio: 1.498, filterCutoff: 210, gain: 0.064, lfoRate: 0.13 },
  floor_404: { baseFreq: 42, detuneRatio: 1.418, filterCutoff: 185, gain: 0.105, lfoRate: 0.19 },
};

/**
 * Continuous procedural Ambient Low-Frequency Drone.
 * Uses a FIXED set of native Oscillators + slow organic LFO modulation (zero per-frame node churn).
 * Smoothly adapts timbre, pitch tension, and level per floor/zone, chapter (especially Ch.3 loop
 * & Ch.4 water tower rooftop), and anomaly stage without jarring jumps.
 */
export class AmbientAudio {
  private readonly ctx: AudioContext;
  private readonly outputGain: GainNode;
  private readonly mainFilter: BiquadFilterNode;
  private readonly oscSub: OscillatorNode;
  private readonly oscFifth: OscillatorNode;
  private readonly oscBreath: OscillatorNode;
  private readonly oscFifthGain: GainNode;
  private readonly oscBreathGain: GainNode;
  private readonly lfoPitch: OscillatorNode;
  private readonly lfoPitchDepth: GainNode;
  private readonly lfoFilter: OscillatorNode;
  private readonly lfoFilterDepth: GainNode;
  private readonly lfoGain: OscillatorNode;
  private readonly lfoGainDepth: GainNode;

  // Soft rooftop wind noise layer (uses shared noise buffer)
  private readonly windSource: AudioBufferSourceNode;
  private readonly windFilter: BiquadFilterNode;
  private readonly windGain: GainNode;

  private zone: ZoneId = 'lobby';
  private chapter: ChapterId = 'ch1';
  private anomalyStage: AnomalyStage = 0;
  private wtLoopCount = 0;
  private wtLoopActive = false;
  private anomalyOverride = 0;
  private quietFactor = 0;
  private blackoutDuck = 1;
  private targetFreq = 54;
  private targetGain = 0.068;
  private disposed = false;

  constructor(ctx: AudioContext, destination: AudioNode, sharedNoiseBuffer: AudioBuffer) {
    this.ctx = ctx;

    this.outputGain = ctx.createGain();
    this.outputGain.gain.value = 0.0001; // smooth fade-in on start

    this.mainFilter = ctx.createBiquadFilter();
    this.mainFilter.type = 'lowpass';
    this.mainFilter.frequency.value = 145;
    this.mainFilter.Q.value = 1.6;

    // 1. Sub foundation sine
    this.oscSub = ctx.createOscillator();
    this.oscSub.type = 'sine';
    this.oscSub.frequency.value = 54;

    // 2. Slightly detuned upper harmonic (triangle) creates slow eerie beating
    this.oscFifth = ctx.createOscillator();
    this.oscFifth.type = 'triangle';
    this.oscFifth.frequency.value = 54 * 2.008;
    this.oscFifthGain = ctx.createGain();
    this.oscFifthGain.gain.value = 0.24;

    // 3. Soft low sawtooth breath for Ch.3/Ch.4/404 unease
    this.oscBreath = ctx.createOscillator();
    this.oscBreath.type = 'sawtooth';
    this.oscBreath.frequency.value = 27.15;
    this.oscBreathGain = ctx.createGain();
    this.oscBreathGain.gain.value = 0.04;

    // Organic slow LFOs to prevent mechanical monotony
    this.lfoPitch = ctx.createOscillator();
    this.lfoPitch.type = 'sine';
    this.lfoPitch.frequency.value = 0.07;
    this.lfoPitchDepth = ctx.createGain();
    this.lfoPitchDepth.gain.value = 1.4;
    this.lfoPitch.connect(this.lfoPitchDepth);
    this.lfoPitchDepth.connect(this.oscSub.frequency);
    this.lfoPitchDepth.connect(this.oscFifth.frequency);

    this.lfoFilter = ctx.createOscillator();
    this.lfoFilter.type = 'sine';
    this.lfoFilter.frequency.value = 0.09;
    this.lfoFilterDepth = ctx.createGain();
    this.lfoFilterDepth.gain.value = 28;
    this.lfoFilter.connect(this.lfoFilterDepth);
    this.lfoFilterDepth.connect(this.mainFilter.frequency);

    this.lfoGain = ctx.createOscillator();
    this.lfoGain.type = 'sine';
    this.lfoGain.frequency.value = 0.055;
    this.lfoGainDepth = ctx.createGain();
    this.lfoGainDepth.gain.value = 0.014;
    this.lfoGain.connect(this.lfoGainDepth);
    this.lfoGainDepth.connect(this.outputGain.gain);

    // Subtle looping rooftop wind / corridor air draft
    this.windSource = ctx.createBufferSource();
    this.windSource.buffer = sharedNoiseBuffer;
    this.windSource.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 280;
    this.windFilter.Q.value = 0.9;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.008;

    // Signal routing
    this.oscSub.connect(this.mainFilter);
    this.oscFifth.connect(this.oscFifthGain);
    this.oscFifthGain.connect(this.mainFilter);
    this.oscBreath.connect(this.oscBreathGain);
    this.oscBreathGain.connect(this.mainFilter);
    this.mainFilter.connect(this.outputGain);

    this.windSource.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.outputGain);

    this.outputGain.connect(destination);

    // Start fixed oscillator pool once
    this.oscSub.start();
    this.oscFifth.start();
    this.oscBreath.start();
    this.lfoPitch.start();
    this.lfoFilter.start();
    this.lfoGain.start();
    this.windSource.start();

    this.applyTargets(1.2);
  }

  public setZone(zone: ZoneId) {
    if (this.zone === zone) return;
    this.zone = zone;
    this.applyTargets(0.9);
  }

  public setChapter(chapter: ChapterId) {
    if (this.chapter === chapter) return;
    this.chapter = chapter;
    this.applyTargets(1.6);
  }

  public setAnomalyStage(stage: AnomalyStage) {
    if (this.anomalyStage === stage) return;
    this.anomalyStage = stage;
    this.applyTargets(1.4);
  }

  public setAnomalyIntensity(level: number) {
    this.anomalyOverride = Math.max(0, Math.min(1, level));
    this.applyTargets(0.8);
  }

  public setLoopState(active: boolean, count: number) {
    this.wtLoopActive = active;
    this.wtLoopCount = count;
    this.applyTargets(1.2);
  }

  public setZoneQuietness(level: number) {
    this.quietFactor = Math.max(0, Math.min(1, level));
    this.applyTargets(0.45);
  }

  public setBlackoutDuck(active: boolean) {
    this.blackoutDuck = active ? 0.25 : 1.0;
    this.applyTargets(active ? 0.12 : 0.7);
  }

  public fadeIn(durationSec = 1.4) {
    if (this.disposed) return;
    this.applyTargets(durationSec / 3);
  }

  public fadeOut(durationSec = 1.2) {
    if (this.disposed) return;
    const now = this.ctx.currentTime;
    this.outputGain.gain.setTargetAtTime(0.0001, now, Math.max(0.05, durationSec / 3));
  }

  public getDiagnostics(): { targetFreq: number; targetGain: number } {
    return { targetFreq: this.targetFreq, targetGain: this.targetGain };
  }

  private applyTargets(timeConstant: number) {
    if (this.disposed) return;
    const now = this.ctx.currentTime;
    const profile = ZONE_PROFILES[this.zone] ?? ZONE_PROFILES.lobby;

    // Gradual chapter tension scaling (Ch.3 "第四次循環" & Ch.4 "水塔之上" deepen smoothly)
    const chapterTension =
      this.chapter === 'ch1'
        ? 0.0
        : this.chapter === 'ch2'
          ? 0.18
          : this.chapter === 'ch3'
            ? 0.42 + Math.min(0.28, this.wtLoopCount * 0.07)
            : this.chapter === 'ch4'
              ? 0.56
              : 0.78;

    const tension = Math.max(
      this.anomalyOverride,
      this.anomalyStage / 3,
      chapterTension,
    );

    const hush = this.zone === 'floor_3f' ? 0.25 : 1.0 - this.quietFactor * 0.82;
    const loopShift = this.wtLoopActive ? Math.min(6, this.wtLoopCount * 1.1) : 0;

    // Slight downward pitch drift as tension climbs (classic psychological dread)
    const baseFreq = Math.max(36, profile.baseFreq - tension * 6.5 - loopShift * 0.5);
    const detuneRatio = profile.detuneRatio + tension * 0.024 * (this.zone === 'floor_404' ? -1 : 1);
    const cutoff = Math.min(340, profile.filterCutoff + tension * 85);
    const gain = Math.max(0.0001, (profile.gain + tension * 0.036) * hush * this.blackoutDuck);

    this.targetFreq = Number(baseFreq.toFixed(2));
    this.targetGain = Number(gain.toFixed(4));

    this.oscSub.frequency.setTargetAtTime(baseFreq, now, timeConstant);
    this.oscFifth.frequency.setTargetAtTime(baseFreq * detuneRatio, now, timeConstant);
    this.oscBreath.frequency.setTargetAtTime(baseFreq * 0.502, now, timeConstant);

    this.oscFifthGain.gain.setTargetAtTime(0.2 + tension * 0.14, now, timeConstant);
    this.oscBreathGain.gain.setTargetAtTime(0.025 + tension * 0.085, now, timeConstant);
    this.mainFilter.frequency.setTargetAtTime(cutoff, now, timeConstant);
    this.outputGain.gain.setTargetAtTime(gain, now, timeConstant);

    this.lfoFilter.frequency.setTargetAtTime(profile.lfoRate + tension * 0.09, now, timeConstant);
    this.lfoPitchDepth.gain.setTargetAtTime(1.1 + tension * 2.2, now, timeConstant);
    this.lfoGainDepth.gain.setTargetAtTime(Math.min(0.022, gain * 0.2), now, timeConstant);

    // Subtle open-air wind swell on rooftop & chilly corridor draft elsewhere
    const isOutdoor = this.zone === 'rooftop';
    const windLevel = (isOutdoor ? 0.048 : this.zone === 'water_tower_stairs' ? 0.022 : 0.007) * hush * this.blackoutDuck;
    this.windFilter.frequency.setTargetAtTime(isOutdoor ? 420 : 210, now, timeConstant);
    this.windGain.gain.setTargetAtTime(windLevel, now, timeConstant);
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    const stopSafe = (node: AudioScheduledSourceNode) => {
      try {
        node.stop();
        node.disconnect();
      } catch {
        // already stopped
      }
    };
    stopSafe(this.oscSub);
    stopSafe(this.oscFifth);
    stopSafe(this.oscBreath);
    stopSafe(this.lfoPitch);
    stopSafe(this.lfoFilter);
    stopSafe(this.lfoGain);
    stopSafe(this.windSource);
    try {
      this.oscFifthGain.disconnect();
      this.oscBreathGain.disconnect();
      this.lfoPitchDepth.disconnect();
      this.lfoFilterDepth.disconnect();
      this.lfoGainDepth.disconnect();
      this.mainFilter.disconnect();
      this.windFilter.disconnect();
      this.windGain.disconnect();
      this.outputGain.disconnect();
    } catch {
      // safe cleanup
    }
  }
}
