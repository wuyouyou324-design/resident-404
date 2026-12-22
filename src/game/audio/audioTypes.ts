/**
 * Shared types for the Resident 404 3D Spatial Audio Manager.
 * Pure TypeScript / Web Audio API module (zero React dependencies).
 */
import type { AnomalyStage, ChapterId, ZoneId } from '../types';

export type AudioCategory = 'master' | 'ambient' | 'sfx' | 'footsteps' | 'electrical';

export type AudioVolumeMap = Record<AudioCategory, number>;

export type FixtureAudioState = 'normal' | 'flickering' | 'off';

export interface FixtureSyncPayload {
  id: number;
  zone: 'lobby' | 'stair' | 'corridor' | 'room_402' | 'rooftop' | 'floor_404';
  state: FixtureAudioState;
  factor: number; // 0..1 brightness factor from AnomalySystem
  isBlackout: boolean;
  flickerBurst: boolean;
}

export type AudioGameEvent =
  | { type: 'zone_change'; zone: ZoneId; previousZone: ZoneId | null }
  | { type: 'chapter_change'; chapter: ChapterId }
  | { type: 'anomaly_change'; stage: AnomalyStage }
  | { type: 'wt_loop_update'; active: boolean; count: number }
  | { type: 'player_moving'; moving: boolean; sprinting: boolean }
  | { type: 'blackout'; active: boolean }
  | { type: 'paused'; paused: boolean }
  | { type: 'reset' };

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface SpatialSourceOptions {
  position: Vec3;
  refDistance?: number;
  maxDistance?: number;
  rolloffFactor?: number;
  distanceModel?: DistanceModelType;
  lowpassFreq?: number;
  highpassFreq?: number;
  initialGain?: number;
}

export interface AudioDebugSnapshot {
  contextState: AudioContextState | 'uninitialized';
  listenerPos: Vec3;
  listenerForward: Vec3;
  activePipeVoices: number;
  activeFootstepSequences: number;
  registeredFixtures: number;
  activeFixtures: number;
  flickeringFixtures: number;
  volumes: AudioVolumeMap;
  muted: boolean;
  paused: boolean;
  currentZone: ZoneId;
  currentChapter: ChapterId;
  droneTargetFreq: number;
  droneTargetGain: number;
  lastPipeEvent: { kind: string; position: Vec3; time: number } | null;
  lastFootstepEvent: {
    position: Vec3;
    pattern: string;
    stoppedOnLook: boolean;
    time: number;
  } | null;
}

/** Browser-safe AudioListener pose synchronization (handles modern & legacy Safari/Firefox) */
export function applyListenerPose(
  listener: AudioListener,
  pos: Vec3,
  fwd: Vec3,
  up: Vec3,
  now: number,
) {
  if (listener.positionX) {
    listener.positionX.setTargetAtTime(pos.x, now, 0.02);
    listener.positionY.setTargetAtTime(pos.y, now, 0.02);
    listener.positionZ.setTargetAtTime(pos.z, now, 0.02);
    listener.forwardX.setTargetAtTime(fwd.x, now, 0.02);
    listener.forwardY.setTargetAtTime(fwd.y, now, 0.02);
    listener.forwardZ.setTargetAtTime(fwd.z, now, 0.02);
    listener.upX.setTargetAtTime(up.x, now, 0.02);
    listener.upY.setTargetAtTime(up.y, now, 0.02);
    listener.upZ.setTargetAtTime(up.z, now, 0.02);
  } else {
    // Legacy Web Audio API fallback
    const legacy = listener as unknown as {
      setPosition?: (x: number, y: number, z: number) => void;
      setOrientation?: (fx: number, fy: number, fz: number, ux: number, uy: number, uz: number) => void;
    };
    legacy.setPosition?.(pos.x, pos.y, pos.z);
    legacy.setOrientation?.(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z);
  }
}

/** Browser-safe PannerNode position setter */
export function applyPannerPosition(panner: PannerNode, pos: Vec3, now?: number) {
  if (panner.positionX) {
    if (now !== undefined) {
      panner.positionX.setTargetAtTime(pos.x, now, 0.025);
      panner.positionY.setTargetAtTime(pos.y, now, 0.025);
      panner.positionZ.setTargetAtTime(pos.z, now, 0.025);
    } else {
      panner.positionX.value = pos.x;
      panner.positionY.value = pos.y;
      panner.positionZ.value = pos.z;
    }
  } else {
    const legacy = panner as unknown as {
      setPosition?: (x: number, y: number, z: number) => void;
    };
    legacy.setPosition?.(pos.x, pos.y, pos.z);
  }
}

/** Pre-bake a single shared white-noise buffer to avoid allocating buffers per sound event */
export function createSharedNoiseBuffer(ctx: AudioContext, durationSec = 2.0): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}
