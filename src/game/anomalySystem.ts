import * as THREE from 'three';
import type { FluorescentFixture } from './models/props';
import type { AnomalyStage } from './types';

const _tmpColor = new THREE.Color();

interface FixtureFlickerState {
  cooldown: number; // seconds until next flicker burst
  burstLeft: number; // remaining seconds inside active flicker burst
  burstSeed: number;
}

/**
 * Manages authentic intermittent cold-fluorescent T8 tube flicker (double-blinks,
 * starter stutters, brief sharp dips while keeping rooms clearly readable),
 * blackout pulses during reality shifts, and gradual cold-cyan -> crimson drift.
 */
export interface FixtureLiveState {
  state: 'normal' | 'flickering' | 'off';
  factor: number;
  isBlackout: boolean;
  flickerBurst: boolean;
}

export class AnomalySystem {
  private blackoutTimer = 0;
  private blackoutCallback: (() => void) | null = null;
  private blackoutFired = false;
  private totalFlickerBuzz = 0;
  private states = new WeakMap<FluorescentFixture, FixtureFlickerState>();
  /** Invoked per fixture each update with real visual light state for 3D ElectricalAudio sync */
  public onFixtureUpdate?: (fixture: FluorescentFixture, live: FixtureLiveState) => void;

  private getState(f: FluorescentFixture): FixtureFlickerState {
    let s = this.states.get(f);
    if (!s) {
      // Stagger initial burst quickly (1.2s..4.0s) so the player notices the eerie flicker right away
      const frac = Math.abs(Math.sin(f.phaseOffset * 12.9898));
      s = {
        cooldown: 1.2 + frac * 2.8,
        burstLeft: 0,
        burstSeed: frac * 100,
      };
      this.states.set(f, s);
    }
    return s;
  }

  public triggerBlackout(duration: number, onDarkPeak: () => void) {
    this.blackoutTimer = duration;
    this.blackoutCallback = onDarkPeak;
    this.blackoutFired = false;
  }

  public getBlackoutAmount(): number {
    if (this.blackoutTimer <= 0) return 0;
    return Math.min(1, this.blackoutTimer > 0.2 ? 0.94 : this.blackoutTimer * 4.5);
  }

  public getFlickerBuzzFactor(): number {
    return this.totalFlickerBuzz;
  }

  public update(
    dt: number,
    elapsed: number,
    fixtures: FluorescentFixture[],
    stage: AnomalyStage,
  ) {
    if (this.blackoutTimer > 0) {
      this.blackoutTimer -= dt;
      if (!this.blackoutFired && this.blackoutTimer < 0.45) {
        this.blackoutFired = true;
        this.blackoutCallback?.();
        this.blackoutCallback = null;
      }
      if (this.blackoutTimer <= 0) {
        this.blackoutTimer = 0;
      }
    }

    const isBlackout = this.blackoutTimer > 0.14;
    const anomalyBlend = stage === 0 ? 0 : stage === 1 ? 0.28 : stage === 2 ? 0.72 : 0.85;
    let buzzAccum = 0;

    for (const f of fixtures) {
      const st = this.getState(f);

      if (isBlackout) {
        f.currentFactor = THREE.MathUtils.damp(f.currentFactor, 0.08, 18, dt);
      } else {
        let target = 1.0;

        if (st.burstLeft > 0) {
          st.burstLeft -= dt;
          // Crisp double-blink / starter stutter pattern (never stays black)
          const t = elapsed * 26.0 + st.burstSeed;
          const wave = Math.sin(t) * Math.sin(t * 0.43 + 1.1);
          if (wave > 0.22) {
            target = 0.20;
          } else if (wave < -0.35) {
            target = 0.46;
          } else {
            target = 0.96;
          }
          buzzAccum += 0.35;

          if (st.burstLeft <= 0) {
            // Schedule next intermittent flicker (2.6s..6.2s, faster in 404 or high anomaly)
            const speedMult = f.zone === 'floor_404' ? 0.62 : 1.0 - anomalyBlend * 0.35;
            const r = Math.abs(Math.sin(elapsed * 7.3 + f.phaseOffset + st.burstSeed));
            st.cooldown = (2.6 + (1.0 - f.flickerBias * 0.35) * r * 3.8) * speedMult;
          }
        } else {
          st.cooldown -= dt;
          if (st.cooldown <= 0) {
            const r = Math.abs(Math.cos(elapsed * 5.1 + f.phaseOffset));
            st.burstLeft = 0.16 + r * 0.38; // short creepy blink/stutter burst
            st.burstSeed = r * 57.0;
          }
          // Very subtle electrical ballast breath while resting
          target = 0.96 + Math.sin(elapsed * 2.1 + f.phaseOffset) * 0.04;
        }

        // Fast attack so flickers snap crisply, smooth quick recovery
        const lambda = target < f.currentFactor ? 28 : 18;
        f.currentFactor = THREE.MathUtils.damp(f.currentFactor, target, lambda, dt);
      }

      const blend = f.zone === 'floor_404' ? 0.58 : anomalyBlend;
      _tmpColor.copy(f.targetColor).lerp(f.anomalyColor, Math.max(0, Math.min(1, blend)));
      f.light.color.copy(_tmpColor);
      const cullScale = f.light.userData.culled ? 0 : 1;
      f.light.intensity = f.baseIntensity * f.currentFactor * cullScale;
      f.tubeMat.emissive.copy(_tmpColor);
      f.tubeMat.emissiveIntensity = 0.35 + f.currentFactor * 2.35;

      if (this.onFixtureUpdate) {
        const flickerBurst = !isBlackout && st.burstLeft > 0;
        const liveState: 'normal' | 'flickering' | 'off' =
          isBlackout || f.currentFactor < 0.09
            ? 'off'
            : flickerBurst
              ? 'flickering'
              : 'normal';
        this.onFixtureUpdate(f, {
          state: liveState,
          factor: f.currentFactor,
          isBlackout,
          flickerBurst,
        });
      }
    }

    this.totalFlickerBuzz = Math.min(1, buzzAccum);
  }
}
