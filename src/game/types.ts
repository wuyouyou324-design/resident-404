export type GamePhase =
  | 'title'
  | 'playing'
  | 'reading'
  | 'choice'
  | 'paused'
  | 'ending';

export type ChapterId = 'ch1' | 'ch2' | 'ch3' | 'ch4' | 'ch5';

export type ZoneId =
  | 'lobby'
  | 'stairwell_a'
  | 'floor_2f'
  | 'floor_3f'
  | 'corridor'
  | 'room_402'
  | 'stairwell_b'
  | 'water_tower_stairs'
  | 'rooftop'
  | 'floor_404';

export type EndingId = 'escape' | 'release' | 'assimilation';

export type AnomalyStage =
  | 0 // Normal (Ch.1 return)
  | 1 // After 2:17 knock & phone answer (Ch.2-3 anomalies, clock 02:17, first distant sighting)
  | 2 // After rooftop breaker flip (Ch.4 distortion, all doorplates 404, Door 404 manifests)
  | 3; // Inside Floor 404 / Room 404 (Ch.4 loop -> Ch.5 finale)

export interface StoryDocument {
  id: string;
  title: string;
  subtitle: string;
  date: string;
  body: string[];
  stamp?: string;
  category?: 'doc' | 'photo' | 'tape' | 'roster' | 'talisman' | 'ritual';
}

export interface EndingInfo {
  id: EndingId;
  code: string;
  title: string;
  subtitle: string;
  paragraphs: string[];
  epilogue: string;
  doorplateReveal?: string;
}

export interface AudioVolumeSettings {
  ambient: number; // 0..1
  sfx: number; // 0..1
  footsteps: number; // 0..1
  electrical: number; // 0..1
}

export interface GameSettings {
  volume: number; // 0..1 (master)
  sensitivity: number; // 0.3..2.0
  brightness: number; // 0.8..1.6
  muted: boolean;
  audioVolumes?: AudioVolumeSettings;
}

export interface InteractableTarget {
  id: string;
  label: string;
  actionHint?: string;
  enabled: boolean;
  onInteract: () => void;
}

export interface HudSnapshot {
  phase: GamePhase;
  chapter: ChapterId;
  chapterTitle: string;
  zone: ZoneId;
  zoneLabel: string;
  objective: string;
  promptLabel: string | null;
  promptEnabled: boolean;
  flashlightOn: boolean;
  battery: number; // 0..1
  anomalyStage: AnomalyStage;
  subtitle: string | null;
  speaker: string | null;
  pointerLocked: boolean;
  docsCollected: string[];
  keysCollected: string[];
  hasAllKeyClues: boolean;
  ngPlusCycle: boolean;
  activeDoc: StoryDocument | null;
  activeEnding: EndingInfo | null;
  endingDocsCount: number;
  endingTimeSeconds: number;
  notification: string | null;
}

export interface WalkableZone {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Fixed floor elevation (when no slopeAxis is set) */
  y: number;
  /** Optional ramp along X or Z */
  slopeAxis?: 'x' | 'z';
  slopeStart?: number;
  slopeEnd?: number;
  yStart?: number;
  yEnd?: number;
  surface: 'terrazzo' | 'concrete' | 'tile' | 'wood' | 'rooftop' | 'wet' | 'stairs';
  zoneId: ZoneId;
}

export interface BoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  active: boolean;
}
