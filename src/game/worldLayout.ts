import type { BoxCollider, WalkableZone, ZoneId } from './types';

export const PLAYER_RADIUS = 0.24;
export const EYE_HEIGHT = 1.64;
export const FLOOR_HEIGHT = 3.6;
export const Y_1F = -7.2;
export const Y_2F = -3.6;
export const Y_3F = 0.0;
export const Y_4F = 3.6;
export const Y_RF = 7.2;
export const Y_404 = 14.0;

/**
 * Continuous, real 4-story Taiwanese apartment floor & dogleg stair layout.
 * Existing 4F (3.6), Room 402 (3.6), Rooftop (7.2), and Floor 404 (14.0) coordinates
 * remain 100% unchanged!
 *
 * Y = -7.2 : 1F Lobby, Mailboxes, Caretaker Chen, Door 1F -> Stairwell
 * Y = -7.2 -> -3.6 : Stairwell 1F -> 2F (Mid-landing at -5.4)
 * Y = -3.6 : 2F Landing + Locked Door 2F + Full 2F Corridor & Rooms behind
 * Y = -3.6 ->  0.0 : Stairwell 2F -> 3F (Mid-landing at -1.8)
 * Y =  0.0 : 3F Landing + Locked Door 3F + Full 3F Corridor & Rooms behind
 * Y =  0.0 ->  3.6 : Stairwell 3F -> 4F (Mid-landing at  1.8)
 * Y =  3.6 : 4F Stair Hall + Openable Door 4F -> 4F Corridor & Room 402
 * Y =  3.6 ->  7.2 : Stairwell B (4F -> Rooftop, Mid-landing at 5.4)
 * Y =  7.2 : Rooftop & Water Towers
 * Y = 14.0 : Nonexistent Floor 404 & Inner Sanctum
 * Water Tower Infinite Loop Stairwell (East of 4F Stair Hall via door_water_tower):
 *   Entry Landing (Y = 3.6) splits into continuous UP branch (3.6 -> 5.0 -> 6.4)
 *   and continuous DOWN branch (3.6 -> 2.2 -> 0.8), both exiting back to 4F forever.
 */
export const WALKABLE_ZONES: WalkableZone[] = [
  // ======================== 1F LOBBY (Y = -7.2) ========================
  {
    id: 'lobby_main',
    minX: -4.2,
    maxX: 4.2,
    minZ: -5.2,
    maxZ: 4.48,
    y: Y_1F,
    surface: 'terrazzo',
    zoneId: 'lobby',
  },
  // Doorway threshold connecting 1F Lobby <-> Stairwell 1F East lane
  {
    id: 'door_1f_threshold',
    minX: 1.4,
    maxX: 3.95,
    minZ: 4.1,
    maxZ: 4.75,
    y: Y_1F,
    surface: 'terrazzo',
    zoneId: 'stairwell_a',
  },

  // ======================== STAIRWELL 1F -> 2F ========================
  {
    id: 'stair_1_2_run1',
    minX: 1.4,
    maxX: 3.95,
    minZ: 4.45,
    maxZ: 9.65,
    y: Y_1F,
    slopeAxis: 'z',
    slopeStart: 4.5,
    slopeEnd: 9.5,
    yStart: Y_1F,
    yEnd: Y_1F + 1.8,
    surface: 'stairs',
    zoneId: 'stairwell_a',
  },
  {
    id: 'stair_1_2_landing',
    minX: -1.7,
    maxX: 3.95,
    minZ: 9.45,
    maxZ: 11.9,
    y: Y_1F + 1.8,
    surface: 'tile',
    zoneId: 'stairwell_a',
  },
  {
    id: 'stair_1_2_run2',
    minX: -1.7,
    maxX: 0.9,
    minZ: 4.45,
    maxZ: 9.65,
    y: Y_1F + 1.8,
    slopeAxis: 'z',
    slopeStart: 9.5,
    slopeEnd: 4.5,
    yStart: Y_1F + 1.8,
    yEnd: Y_2F,
    surface: 'stairs',
    zoneId: 'stairwell_a',
  },

  // ======================== 2F LANDING & CORRIDOR (Y = -3.6) ========================
  {
    id: 'landing_2f',
    minX: -1.7,
    maxX: 3.95,
    minZ: 1.98,
    maxZ: 4.6,
    y: Y_2F,
    surface: 'tile',
    zoneId: 'floor_2f',
  },
  // Real walkable corridor behind locked 2F door (reserved for future plot unlock)
  {
    id: 'corridor_2f_main',
    minX: -1.65,
    maxX: 0.65,
    minZ: -10.2,
    maxZ: 2.02,
    y: Y_2F,
    surface: 'tile',
    zoneId: 'floor_2f',
  },

  // ======================== STAIRWELL 2F -> 3F ========================
  {
    id: 'stair_2_3_run1',
    minX: 1.4,
    maxX: 3.95,
    minZ: 4.45,
    maxZ: 9.65,
    y: Y_2F,
    slopeAxis: 'z',
    slopeStart: 4.5,
    slopeEnd: 9.5,
    yStart: Y_2F,
    yEnd: Y_2F + 1.8,
    surface: 'stairs',
    zoneId: 'stairwell_a',
  },
  {
    id: 'stair_2_3_landing',
    minX: -1.7,
    maxX: 3.95,
    minZ: 9.45,
    maxZ: 11.9,
    y: Y_2F + 1.8,
    surface: 'tile',
    zoneId: 'stairwell_a',
  },
  {
    id: 'stair_2_3_run2',
    minX: -1.7,
    maxX: 0.9,
    minZ: 4.45,
    maxZ: 9.65,
    y: Y_2F + 1.8,
    slopeAxis: 'z',
    slopeStart: 9.5,
    slopeEnd: 4.5,
    yStart: Y_2F + 1.8,
    yEnd: Y_3F,
    surface: 'stairs',
    zoneId: 'stairwell_a',
  },

  // ======================== 3F LANDING & CORRIDOR (Y = 0.0) ========================
  {
    id: 'landing_3f',
    minX: -1.7,
    maxX: 3.95,
    minZ: 1.98,
    maxZ: 4.6,
    y: Y_3F,
    surface: 'tile',
    zoneId: 'floor_3f',
  },
  // Real walkable corridor behind locked 3F door (reserved for future plot unlock)
  {
    id: 'corridor_3f_main',
    minX: -1.65,
    maxX: 0.65,
    minZ: -10.2,
    maxZ: 2.02,
    y: Y_3F,
    surface: 'tile',
    zoneId: 'floor_3f',
  },

  // ======================== STAIRWELL 3F -> 4F ========================
  {
    id: 'stair_3_4_run1',
    minX: 1.4,
    maxX: 3.95,
    minZ: 4.45,
    maxZ: 9.65,
    y: Y_3F,
    slopeAxis: 'z',
    slopeStart: 4.5,
    slopeEnd: 9.5,
    yStart: Y_3F,
    yEnd: Y_3F + 1.8,
    surface: 'stairs',
    zoneId: 'stairwell_a',
  },
  {
    id: 'stair_3_4_landing',
    minX: -1.7,
    maxX: 3.95,
    minZ: 9.45,
    maxZ: 11.9,
    y: Y_3F + 1.8,
    surface: 'tile',
    zoneId: 'stairwell_a',
  },
  {
    id: 'stair_3_4_run2',
    minX: -1.7,
    maxX: 0.9,
    minZ: 4.45,
    maxZ: 9.65,
    y: Y_3F + 1.8,
    slopeAxis: 'z',
    slopeStart: 9.5,
    slopeEnd: 4.5,
    yStart: Y_3F + 1.8,
    yEnd: Y_4F,
    surface: 'stairs',
    zoneId: 'stairwell_a',
  },

  // ======================== 4F CORRIDOR & STAIR HALL (Y = 3.6, PRESERVED) ========================
  {
    id: 'corridor_main',
    minX: -1.65,
    maxX: 0.65,
    minZ: -10.2,
    maxZ: 4.5,
    y: Y_4F,
    surface: 'tile',
    zoneId: 'corridor',
  },
  {
    id: 'corridor_stair_hall',
    minX: -1.7,
    maxX: 4.2,
    minZ: 2.0,
    maxZ: 4.6,
    y: Y_4F,
    surface: 'tile',
    zoneId: 'corridor',
  },
  // Doorway threshold connecting Corridor and Apartment 402
  {
    id: 'door_402_threshold',
    minX: -2.2,
    maxX: -1.4,
    minZ: -5.62,
    maxZ: -4.78,
    y: Y_4F,
    surface: 'wood',
    zoneId: 'room_402',
  },
  // Zone 3: Apartment 402 (PRESERVED)
  {
    id: 'room_402_main',
    minX: -7.5,
    maxX: -1.95,
    minZ: -8.0,
    maxZ: -2.4,
    y: Y_4F,
    surface: 'wood',
    zoneId: 'room_402',
  },

  // ======================== STAIRWELL B: 4F -> ROOFTOP ========================
  {
    id: 'stair_b_run1',
    minX: 1.4,
    maxX: 3.95,
    minZ: 4.45,
    maxZ: 9.65,
    y: Y_4F,
    slopeAxis: 'z',
    slopeStart: 4.5,
    slopeEnd: 9.5,
    yStart: Y_4F,
    yEnd: Y_4F + 1.8,
    surface: 'stairs',
    zoneId: 'stairwell_b',
  },
  {
    id: 'stair_b_landing',
    minX: -1.7,
    maxX: 3.95,
    minZ: 9.45,
    maxZ: 11.9,
    y: Y_4F + 1.8,
    surface: 'concrete',
    zoneId: 'stairwell_b',
  },
  {
    id: 'stair_b_run2',
    minX: -1.7,
    maxX: 0.9,
    minZ: 4.45,
    maxZ: 9.65,
    y: Y_4F + 1.8,
    slopeAxis: 'z',
    slopeStart: 9.5,
    slopeEnd: 4.5,
    yStart: Y_4F + 1.8,
    yEnd: Y_RF,
    surface: 'stairs',
    zoneId: 'stairwell_b',
  },

  // ======================== WATER TOWER INFINITE LOOP STAIRWELL ========================
  // Threshold & Entry Landing (Y = 3.6) connected directly via door_water_tower (x = 4.05, z = 3.25)
  {
    id: 'wt_entry_landing',
    minX: 3.95,
    maxX: 6.52,
    minZ: 1.95,
    maxZ: 4.55,
    y: Y_4F,
    surface: 'concrete',
    zoneId: 'water_tower_stairs',
  },
  // UP branch: 3.6 -> 5.0 -> 6.4 -> wt_exit_up (x = 7.8, z = 2.08)
  {
    id: 'wt_up_run1',
    minX: 4.58,
    maxX: 6.42,
    minZ: 4.45,
    maxZ: 9.1,
    y: Y_4F,
    slopeAxis: 'z',
    slopeStart: 4.5,
    slopeEnd: 9.0,
    yStart: Y_4F,
    yEnd: 5.0,
    surface: 'stairs',
    zoneId: 'water_tower_stairs',
  },
  {
    id: 'wt_up_mid',
    minX: 4.58,
    maxX: 8.85,
    minZ: 8.95,
    maxZ: 11.15,
    y: 5.0,
    surface: 'concrete',
    zoneId: 'water_tower_stairs',
  },
  {
    id: 'wt_up_run2',
    minX: 6.78,
    maxX: 8.65,
    minZ: 4.45,
    maxZ: 9.1,
    y: 5.0,
    slopeAxis: 'z',
    slopeStart: 9.0,
    slopeEnd: 4.5,
    yStart: 5.0,
    yEnd: 6.4,
    surface: 'stairs',
    zoneId: 'water_tower_stairs',
  },
  {
    id: 'wt_up_top',
    minX: 6.72,
    maxX: 8.85,
    minZ: 1.95,
    maxZ: 4.55,
    y: 6.4,
    surface: 'concrete',
    zoneId: 'water_tower_stairs',
  },
  // DOWN branch: 3.6 -> 2.2 -> 0.8 -> wt_exit_down (x = 7.8, z = 4.42)
  {
    id: 'wt_down_run1',
    minX: 4.58,
    maxX: 6.42,
    minZ: -2.6,
    maxZ: 2.05,
    y: Y_4F,
    slopeAxis: 'z',
    slopeStart: 2.0,
    slopeEnd: -2.5,
    yStart: Y_4F,
    yEnd: 2.2,
    surface: 'stairs',
    zoneId: 'water_tower_stairs',
  },
  {
    id: 'wt_down_mid',
    minX: 4.58,
    maxX: 8.85,
    minZ: -4.65,
    maxZ: -2.45,
    y: 2.2,
    surface: 'concrete',
    zoneId: 'water_tower_stairs',
  },
  {
    id: 'wt_down_run2',
    minX: 6.78,
    maxX: 8.65,
    minZ: -2.6,
    maxZ: 2.05,
    y: 2.2,
    slopeAxis: 'z',
    slopeStart: -2.5,
    slopeEnd: 2.0,
    yStart: 2.2,
    yEnd: 0.8,
    surface: 'stairs',
    zoneId: 'water_tower_stairs',
  },
  {
    id: 'wt_down_bot',
    minX: 6.72,
    maxX: 8.85,
    minZ: 1.95,
    maxZ: 4.55,
    y: 0.8,
    surface: 'concrete',
    zoneId: 'water_tower_stairs',
  },

  // ======================== ROOFTOP (Y = 7.2, PRESERVED) ========================
  {
    id: 'rooftop_main',
    minX: -7.9,
    maxX: 5.9,
    minZ: -9.5,
    maxZ: 4.5,
    y: Y_RF,
    surface: 'rooftop',
    zoneId: 'rooftop',
  },

  // ======================== FLOOR 404 (Y = 14.0, PRESERVED) ========================
  {
    id: 'floor_404_corridor',
    minX: -2.0,
    maxX: 2.0,
    minZ: -21.8,
    maxZ: 3.2,
    y: Y_404,
    surface: 'wet',
    zoneId: 'floor_404',
  },
  {
    id: 'floor_404_sanctum',
    minX: -5.2,
    maxX: 5.2,
    minZ: -30.2,
    maxZ: -21.2,
    y: Y_404,
    surface: 'wet',
    zoneId: 'floor_404',
  },
];

/** Solid furniture / stairwell dividers / locked-door AABBs */
export function createInitialColliders(): BoxCollider[] {
  return [
    // Lobby furniture (shifted to Y_1F = -7.2)
    { id: 'col_mailbox_bank', minX: -4.4, maxX: -3.55, minY: Y_1F, maxY: Y_1F + 2.2, minZ: -1.9, maxZ: 1.4, active: true },
    { id: 'col_bike', minX: 2.6, maxX: 4.2, minY: Y_1F, maxY: Y_1F + 1.3, minZ: -3.5, maxZ: -1.3, active: true },
    { id: 'col_caretaker_desk', minX: 2.85, maxX: 4.3, minY: Y_1F, maxY: Y_1F + 1.85, minZ: 1.0, maxZ: 2.8, active: true },

    // Main stairwell center spine divider wall (1F -> RF)
    { id: 'col_stair_spine', minX: 1.02, maxX: 1.28, minY: Y_1F - 0.2, maxY: Y_RF + 0.5, minZ: 4.45, maxZ: 9.55, active: true },

    // Floor landing doors (1F & 4F openable; 2F & 3F locked!)
    { id: 'col_door_1f', minX: 1.4, maxX: 4.0, minY: Y_1F - 0.1, maxY: Y_1F + 2.6, minZ: 4.28, maxZ: 4.62, active: true },
    { id: 'col_door_2f', minX: -1.85, maxX: 0.85, minY: Y_2F - 0.1, maxY: Y_2F + 2.6, minZ: 1.78, maxZ: 2.15, active: true },
    { id: 'col_door_3f', minX: -1.85, maxX: 0.85, minY: Y_3F - 0.1, maxY: Y_3F + 2.6, minZ: 1.78, maxZ: 2.15, active: true },
    { id: 'col_door_4f', minX: -1.85, maxX: 0.85, minY: Y_4F - 0.1, maxY: Y_4F + 2.6, minZ: 1.78, maxZ: 2.15, active: true },

    // Water tower stairwell locked entrance door (at 4F stair hall east wall)
    { id: 'col_door_water_tower', minX: 3.9, maxX: 4.22, minY: Y_4F - 0.1, maxY: Y_4F + 2.6, minZ: 2.0, maxZ: 4.5, active: true },
    // Water tower stairwell internal divider spine walls (UP & DOWN branches)
    { id: 'col_wt_spine_up', minX: 6.46, maxX: 6.72, minY: Y_4F - 0.2, maxY: 7.5, minZ: 4.45, maxZ: 9.05, active: true },
    { id: 'col_wt_spine_down', minX: 6.46, maxX: 6.72, minY: 0.4, maxY: Y_4F + 0.5, minZ: -2.55, maxZ: 2.05, active: true },
    // Solid wall separating entry landing from UP/DOWN exit landings
    { id: 'col_wt_entry_east', minX: 6.46, maxX: 6.72, minY: 0.4, maxY: 7.5, minZ: 1.95, maxZ: 4.55, active: true },

    // Door 402 blocker (deactivated when unlocked/opened)
    { id: 'col_door_402', minX: -2.15, maxX: -1.55, minY: 3.5, maxY: 6.2, minZ: -5.8, maxZ: -4.6, active: true },
    // Room 402 furniture
    { id: 'col_402_desk', minX: -7.6, maxX: -6.5, minY: 3.5, maxY: 4.8, minZ: -5.8, maxZ: -3.7, active: true },
    { id: 'col_402_bed', minX: -7.6, maxX: -5.3, minY: 3.5, maxY: 4.5, minZ: -3.45, maxZ: -2.2, active: true },
    { id: 'col_402_tv', minX: -5.4, maxX: -4.0, minY: 3.5, maxY: 4.9, minZ: -8.1, maxZ: -7.1, active: true },
    { id: 'col_402_phone_table', minX: -3.3, maxX: -2.4, minY: 3.5, maxY: 4.7, minZ: -8.1, maxZ: -7.2, active: true },
    { id: 'col_402_wardrobe', minX: -2.55, maxX: -1.8, minY: 3.5, maxY: 5.9, minZ: -8.0, maxZ: -6.2, active: true },
    // Rooftop iron door blocker (deactivated when opened with Rooftop Key)
    { id: 'col_door_rooftop', minX: -1.9, maxX: 0.9, minY: 7.0, maxY: 9.6, minZ: 4.15, maxZ: 4.65, active: true },
    // Rooftop water towers & composite WaterTower_Shrine beside them
    { id: 'col_tower_1', minX: -6.3, maxX: -4.1, minY: 7.0, maxY: 11.2, minZ: -7.4, maxZ: -5.2, active: true },
    { id: 'col_tower_2', minX: -3.6, maxX: -1.4, minY: 7.0, maxY: 11.2, minZ: -7.7, maxZ: -5.5, active: true },
    { id: 'col_wt_shrine', minX: -6.15, maxX: -5.0, minY: 7.0, maxY: 8.6, minZ: -4.05, maxZ: -2.25, active: true },
    // Rooftop shed east-west body block (leaving south door open)
    { id: 'col_roof_shed_east', minX: 0.95, maxX: 1.45, minY: 7.0, maxY: 10.0, minZ: 1.6, maxZ: 4.8, active: true },
    { id: 'col_roof_shed_west', minX: -2.25, maxX: -1.85, minY: 7.0, maxY: 10.0, minZ: 1.6, maxZ: 4.8, active: true },
    // Anomaly shifted chair in 4F corridor (activated at Anomaly Stage 2)
    { id: 'col_anomaly_chair', minX: -0.95, maxX: -0.25, minY: 3.5, maxY: 4.6, minZ: -3.3, maxZ: -2.6, active: false },
    // Floor 404 sanctum altar table
    { id: 'col_404_altar', minX: -1.1, maxX: 1.1, minY: 13.9, maxY: 15.2, minZ: -28.6, maxZ: -27.2, active: true },
  ];
}

function sampleZoneY(zone: WalkableZone, x: number, z: number): number {
  if (!zone.slopeAxis || zone.slopeStart === undefined || zone.slopeEnd === undefined) {
    return zone.y;
  }
  const coord = zone.slopeAxis === 'z' ? z : x;
  const t = Math.max(0, Math.min(1, (coord - zone.slopeStart) / (zone.slopeEnd - zone.slopeStart)));
  return (zone.yStart ?? zone.y) + t * ((zone.yEnd ?? zone.y) - (zone.yStart ?? zone.y));
}

export interface FloorSample {
  y: number;
  zone: WalkableZone;
}

/** Find best walkable zone matching player's current elevation */
export function findWalkableAt(x: number, z: number, currentY: number): FloorSample | null {
  let best: FloorSample | null = null;
  let bestDiff = 0.85; // Max vertical step snapping tolerance
  for (const zone of WALKABLE_ZONES) {
    if (x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ) {
      const y = sampleZoneY(zone, x, z);
      const diff = Math.abs(y - currentY);
      if (diff <= bestDiff) {
        bestDiff = diff;
        best = { y, zone };
      }
    }
  }
  return best;
}

export function resolvePlayerMovement(
  curX: number,
  curY: number,
  curZ: number,
  dx: number,
  dz: number,
  colliders: BoxCollider[],
): { x: number; y: number; z: number; zoneId: ZoneId; surface: WalkableZone['surface']; moved: boolean } {
  let nextX = curX;
  let nextY = curY;
  let nextZ = curZ;

  const isBlockedByBox = (x: number, y: number, z: number): boolean => {
    for (const c of colliders) {
      if (!c.active) continue;
      if (y + 1.4 < c.minY || y + 0.1 > c.maxY) continue;
      if (
        x + PLAYER_RADIUS > c.minX &&
        x - PLAYER_RADIUS < c.maxX &&
        z + PLAYER_RADIUS > c.minZ &&
        z - PLAYER_RADIUS < c.maxZ
      ) {
        return true;
      }
    }
    return false;
  };

  // Try X axis
  const tryX = nextX + dx;
  const hitX = findWalkableAt(tryX, nextZ, nextY);
  let movedX = false;
  if (hitX && !isBlockedByBox(tryX, hitX.y, nextZ)) {
    nextX = tryX;
    nextY = hitX.y;
    movedX = Math.abs(dx) > 1e-6;
  }

  // Try Z axis
  const tryZ = nextZ + dz;
  const hitZ = findWalkableAt(nextX, tryZ, nextY);
  let movedZ = false;
  if (hitZ && !isBlockedByBox(nextX, hitZ.y, tryZ)) {
    nextZ = tryZ;
    nextY = hitZ.y;
    movedZ = Math.abs(dz) > 1e-6;
  }

  // Gentle corner-slide nudge when brushing straight into a narrow doorframe or table corner
  const slideMag = Math.hypot(dx, dz);
  if (slideMag > 0.0005 && !movedX && !movedZ) {
    const nudge = Math.min(0.09, slideMag * 0.65);
    if (Math.abs(dz) >= Math.abs(dx)) {
      for (const dir of [-1, 1] as const) {
        const probeX = nextX + dir * 0.14;
        const probeHit = findWalkableAt(probeX, tryZ, nextY);
        if (probeHit && !isBlockedByBox(probeX, probeHit.y, tryZ)) {
          const stepX = nextX + dir * nudge;
          const stepHit = findWalkableAt(stepX, nextZ, nextY);
          if (stepHit && !isBlockedByBox(stepX, stepHit.y, nextZ)) {
            nextX = stepX;
            nextY = stepHit.y;
            break;
          }
        }
      }
    } else {
      for (const dir of [-1, 1] as const) {
        const probeZ = nextZ + dir * 0.14;
        const probeHit = findWalkableAt(tryX, probeZ, nextY);
        if (probeHit && !isBlockedByBox(tryX, probeHit.y, probeZ)) {
          const stepZ = nextZ + dir * nudge;
          const stepHit = findWalkableAt(nextX, stepZ, nextY);
          if (stepHit && !isBlockedByBox(nextX, stepHit.y, stepZ)) {
            nextZ = stepZ;
            nextY = stepHit.y;
            break;
          }
        }
      }
    }
  }

  const finalSample = findWalkableAt(nextX, nextZ, nextY);
  const moved = Math.hypot(nextX - curX, nextZ - curZ) > 0.0005;
  return {
    x: nextX,
    y: finalSample ? finalSample.y : nextY,
    z: nextZ,
    zoneId: finalSample ? finalSample.zone.zoneId : 'lobby',
    surface: finalSample ? finalSample.zone.surface : 'concrete',
    moved,
  };
}
