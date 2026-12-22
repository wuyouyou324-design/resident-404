import * as THREE from 'three';
import type { MaterialLibrary } from '../materials';
import {
  createApartmentDoor,
  createBrassKeyMesh,
  createBreakerBox,
  createCaretakerChen,
  createCassetteTapeMesh,
  createCluePaper,
  createCrtTv,
  createFluorescentFixture,
  createIronWindowGrille,
  createMailboxBank,
  createOldBicycle,
  createRedStool,
  createRotaryPhone,
  createStandingFan,
  createWaterTower,
  type FluorescentFixture,
} from './props';
import { populateApartmentDressing, type EnvDressingRefs } from './environmentDressing';
import type { DetailTextureSet } from '../detailTextures';
import { MysteriousResident } from './resident';

export interface ApartmentWorld {
  root: THREE.Group;
  detailTextures: DetailTextureSet;
  fixtures: FluorescentFixture[];
  interactMeshes: THREE.Object3D[];
  resident: MysteriousResident;
  caretakerGroup: THREE.Group;
  rosterBoardMesh: THREE.Mesh;
  // Animated / Dynamic references
  mailbox402Pivot: THREE.Group;
  mailbox404Pivot: THREE.Group;
  letter404Mesh: THREE.Mesh;
  key402Mesh: THREE.Group;
  door401: ReturnType<typeof createApartmentDoor>;
  door402: ReturnType<typeof createApartmentDoor>;
  door403: ReturnType<typeof createApartmentDoor>;
  door404WallBlank: THREE.Mesh;
  door404Manifest: ReturnType<typeof createApartmentDoor>;
  doorRooftop: ReturnType<typeof createApartmentDoor>;
  door1FHall: ReturnType<typeof createApartmentDoor>;
  door2FHall: ReturnType<typeof createApartmentDoor>;
  door3FHall: ReturnType<typeof createApartmentDoor>;
  door4FHall: ReturnType<typeof createApartmentDoor>;
  doorWaterTower: ReturnType<typeof createApartmentDoor>;
  wtPadlockMesh: THREE.Group;
  doorWtExitUp: ReturnType<typeof createApartmentDoor>;
  doorWtExitDown: ReturnType<typeof createApartmentDoor>;
  waterTowerKeyMesh: THREE.Group;
  wtFixtures: FluorescentFixture[];
  wtAnomalyPropsUp: THREE.Group[];
  wtAnomalyPropsDown: THREE.Group[];
  wtNoticeMeshes: THREE.Mesh[];
  wardrobeDoorPivot: THREE.Group;
  anomalyChair: THREE.Group;
  fanHeadPivot: THREE.Group;
  fanBladePivot: THREE.Group;
  tvGlowLight: THREE.PointLight;
  clockMesh: THREE.Mesh;
  diaryMesh: THREE.Mesh;
  oldPhotoMesh: THREE.Mesh;
  cassetteMesh: THREE.Group;
  oldRosterGrandmaMesh: THREE.Mesh;
  tornRecordMesh: THREE.Mesh;
  warningLetterMesh: THREE.Mesh;
  puduNoticeMesh: THREE.Mesh;
  dijizhuGroup: THREE.Group;
  rooftopKeyMesh: THREE.Group;
  phone402Group: THREE.Group;
  breakerLeverPivot: THREE.Group;
  breakerIndicatorMat: THREE.MeshStandardMaterial;
  caretakerNoteMesh: THREE.Mesh;
  key404Mesh: THREE.Group;
  shrineTabletMesh: THREE.Mesh;
  puduPhotoMesh: THREE.Mesh;
  rooftopTapeMesh: THREE.Group;
  talismanMesh: THREE.Mesh;
  yinRosterMesh: THREE.Mesh;
  xiulanLetterMesh: THREE.Mesh;
  phone404Group: THREE.Group;
  shutterMesh: THREE.Mesh;
  beaconMeshes: THREE.Mesh[];
  rainPoints: THREE.Points;
  hangingCurtains: THREE.Mesh[];
  redStools: THREE.Group[];
  waterTowers: THREE.Group[];
  tvGroup: THREE.Group;
  tvScreenMesh: THREE.Mesh;
  fanGroup: THREE.Group;
  bicycleGroup: THREE.Group;
  deskLamps: THREE.Group[];
  // New Blender 4.2 architectural environment swap targets
  doors: Array<{
    door: ReturnType<typeof createApartmentDoor>;
    interactId?: string;
    extraChildren?: THREE.Object3D[];
  }>;
  mailboxGroup: THREE.Group;
  windowGrilles: THREE.Group[];
  meterBoxes: THREE.Group[];
  hydrantGroup: THREE.Group;
  shoeCabinets: THREE.Group[];
  wallSwitches: THREE.Group[];
}

/**
 * Scale BoxGeometry UVs into real-world meter tiling so every wall, floor,
 * concrete ceiling, and stair tread has razor-sharp, unstretched texture density.
 */
function applyWorldBoxUVs(
  geo: THREE.BoxGeometry,
  w: number,
  h: number,
  d: number,
  tileSize = 1.6,
) {
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  // Three.js BoxGeometry face order: +X (d,h), -X (d,h), +Y (w,d), -Y (w,d), +Z (w,h), -Z (w,h)
  const faceDims: [number, number][] = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let face = 0; face < 6; face++) {
    const [fw, fh] = faceDims[face];
    const uScale = Math.max(0.25, fw / tileSize);
    const vScale = Math.max(0.25, fh / tileSize);
    for (let v = 0; v < 4; v++) {
      const idx = face * 4 + v;
      uv.setXY(idx, uv.getX(idx) * uScale, uv.getY(idx) * vScale);
    }
  }
  uv.needsUpdate = true;
}

function addBox(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  opts?: { castShadow?: boolean; receiveShadow?: boolean; uvTile?: number },
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (opts?.uvTile !== 0) {
    applyWorldBoxUVs(geo, w, h, d, opts?.uvTile ?? 1.85);
  }
  // Three.js r152+ reads aoMap from uv1 instead of uv2
  geo.setAttribute('uv1', geo.attributes.uv);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = opts?.castShadow ?? false;
  m.receiveShadow = opts?.receiveShadow ?? true;
  parent.add(m);
  return m;
}

/** Add two-tone Taiwanese apartment wall (lower matte green ceramic tile dado + upper rough stucco plaster) */
function addDadoWall(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  yBottom: number,
  z: number,
  mats: MaterialLibrary,
  tileRatio = 0.44,
  useBeigeTile = false,
) {
  const dadoH = h * tileRatio;
  const upperH = h - dadoH;
  addBox(
    parent,
    w,
    dadoH,
    d,
    x,
    yBottom + dadoH / 2,
    z,
    useBeigeTile ? mats.beigeTile : mats.greenTile,
    {
      receiveShadow: true,
      uvTile: 1.05, // realistic ceramic tile scale
    },
  );
  addBox(parent, w, upperH, d, x, yBottom + dadoH + upperH / 2, z, mats.plaster, {
    receiveShadow: true,
    uvTile: 2.3, // calm seamless plaster density without visible tiling
  });
  // Thin dark ceramic cap rail
  const trimW = w > d ? w : w + 0.025;
  const trimD = d > w ? d : d + 0.025;
  addBox(parent, trimW, 0.045, trimD, x, yBottom + dadoH, z, mats.rustIronDark, { uvTile: 0 });
  // Baseboard grime skirt strip along bottom
  addBox(parent, trimW, 0.09, trimD, x, yBottom + 0.045, z, mats.stairRiser, { uvTile: 1.6 });
}

/**
 * Add realistic 1980s Taiwanese stepped concrete & terrazzo stair run:
 * - Separate matte concrete riser vs gritty grooved non-slip terrazzo tread
 * - Brass/dark-iron edge nosing strip on every step so steps read sharply
 * - Solid wall-side stringer skirt + rusted handrail & balusters
 */
function addStairRun(
  parent: THREE.Group,
  xCenter: number,
  width: number,
  zStart: number,
  zEnd: number,
  yStart: number,
  yEnd: number,
  steps: number,
  mats: MaterialLibrary,
) {
  const dz = (zEnd - zStart) / steps;
  const dy = (yEnd - yStart) / steps;
  const stepDepth = Math.abs(dz);
  const stepH = Math.abs(dy);
  const dirZ = Math.sign(zEnd - zStart) || 1;

  for (let i = 0; i < steps; i++) {
    const topY = yStart + dy * (i + 1);
    const sz = zStart + dz * (i + 0.5);

    // Solid darker matte concrete riser body
    const bodyH = stepH + 0.12;
    addBox(
      parent,
      width,
      bodyH,
      stepDepth + 0.02,
      xCenter,
      topY - 0.035 - bodyH / 2,
      sz,
      mats.stairRiser,
      { receiveShadow: true, uvTile: 1.2 },
    );

    // Top gritty non-slip terrazzo tread slab (sunk 4mm on final edge to prevent landing Z-fighting)
    const treadTop = i === steps - 1 ? topY - 0.005 : topY;
    addBox(
      parent,
      width + 0.02,
      0.042,
      stepDepth + 0.035,
      xCenter,
      treadTop - 0.021,
      sz - dirZ * 0.012,
      mats.stairTread,
      { receiveShadow: true, uvTile: 0.9 },
    );

    // Metallic dark-brass anti-slip nosing strip along front edge of each tread
    addBox(
      parent,
      width + 0.024,
      0.016,
      0.032,
      xCenter,
      topY - 0.002,
      sz - dirZ * (stepDepth * 0.5 + 0.008),
      mats.rustIronDark,
      { receiveShadow: true, uvTile: 0 },
    );
  }

  // Handrail + posts
  const runLen = Math.hypot(zEnd - zStart, yEnd - yStart);
  const angle = Math.atan2(yEnd - yStart, zEnd - zStart);
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, runLen, 8), mats.rustIron);
  rail.rotation.x = Math.PI / 2 - angle;
  const railSide = xCenter > 1.0 ? -width / 2 + 0.08 : width / 2 - 0.08;
  rail.position.set(xCenter + railSide, (yStart + yEnd) / 2 + 0.9, (zStart + zEnd) / 2);
  parent.add(rail);

  for (let p = 0; p <= 4; p++) {
    const t = p / 4;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.92, 6), mats.rustIronDark);
    post.position.set(
      xCenter + railSide,
      yStart + (yEnd - yStart) * t + 0.46,
      zStart + (zEnd - zStart) * t,
    );
    parent.add(post);
  }
}

export function buildApartmentWorld(mats: MaterialLibrary, maxAnisotropy = 4): ApartmentWorld {
  const root = new THREE.Group();
  root.name = 'Resident404_Apartment';
  const fixtures: FluorescentFixture[] = [];
  const interactMeshes: THREE.Object3D[] = [];
  const beaconMeshes: THREE.Mesh[] = [];
  const hangingCurtains: THREE.Mesh[] = [];
  const redStools: THREE.Group[] = [];
  const waterTowers: THREE.Group[] = [];
  const deskLamps: THREE.Group[] = [];
  const doors: ApartmentWorld['doors'] = [];
  const windowGrilles: THREE.Group[] = [];

  const tagInteract = (obj: THREE.Object3D, id: string) => {
    obj.traverse((child) => {
      child.userData.interactId = id;
    });
    interactMeshes.push(obj);
  };

  // =========================================================================
  // ZONE 1: 1F LOBBY, MAILBOXES, ROSTER & CARETAKER CHEN (Y = -7.2)
  // =========================================================================
  const lobbyGroup = new THREE.Group();
  lobbyGroup.name = 'Zone1_Lobby';
  lobbyGroup.position.y = -7.2;
  root.add(lobbyGroup);

  addBox(lobbyGroup, 9.2, 0.2, 10.4, 0, -0.1, -0.4, mats.terrazzo, { uvTile: 2.0 });
  // Keep lobby ceiling cleanly below 2F floor slab (-3.6)
  addBox(lobbyGroup, 9.2, 0.1, 10.2, 0, 3.45, -0.5, mats.ceiling, { uvTile: 2.2 });

  // Structural concrete ceiling beams for authentic apartment depth
  for (const bz of [-3.2, 0.2, 3.2]) {
    addBox(lobbyGroup, 9.0, 0.22, 0.26, 0, 3.3, bz, mats.concrete, { uvTile: 2.0 });
  }

  // Lobby perimeter walls
  addDadoWall(lobbyGroup, 0.2, 3.4, 10.0, -4.5, 0, -0.5, mats);
  addDadoWall(lobbyGroup, 0.2, 3.4, 10.0, 4.5, 0, -0.5, mats);
  addDadoWall(lobbyGroup, 9.2, 3.4, 0.2, 0, 0, -5.5, mats);
  addDadoWall(lobbyGroup, 6.45, 3.4, 0.2, -1.375, 0, 4.5, mats);
  // Short jambs + lintel framing the openable 1F stairwell door at x=2.65, z=4.5
  addDadoWall(lobbyGroup, 0.25, 3.4, 0.2, 1.92, 0, 4.5, mats);
  addDadoWall(lobbyGroup, 1.25, 3.4, 0.2, 3.92, 0, 4.5, mats);
  addBox(lobbyGroup, 1.4, 1.22, 0.2, 2.65, 2.79, 4.5, mats.plaster, { uvTile: 1.8 });

  const door1FHall = createApartmentDoor(mats, '1F', { maxWidth: 1.24 });
  door1FHall.group.rotation.y = Math.PI / 2; // Front (+X) faces -Z into 1F Lobby
  door1FHall.group.position.set(2.65, 0, 4.48);
  lobbyGroup.add(door1FHall.group);
  tagInteract(door1FHall.group, 'door_1f_hall');
  doors.push({ door: door1FHall, interactId: 'door_1f_hall' });

  // Rolling Exit Shutter on North wall
  addBox(lobbyGroup, 0.16, 2.7, 0.18, -1.45, 1.35, -5.35, mats.rustIronDark, { uvTile: 0 });
  addBox(lobbyGroup, 0.16, 2.7, 0.18, 1.45, 1.35, -5.35, mats.rustIronDark, { uvTile: 0 });
  const shutterMesh = addBox(lobbyGroup, 2.8, 2.45, 0.08, 0, 1.45, -5.36, mats.shutterSteel, {
    castShadow: true,
    uvTile: 1.4,
  });
  tagInteract(shutterMesh, 'exit_shutter');

  const streetBackdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 0.8),
    new THREE.MeshBasicMaterial({ color: 0x18252b }),
  );
  streetBackdrop.position.set(0, 0.3, -5.42);
  lobbyGroup.add(streetBackdrop);
  const streetLight = new THREE.PointLight(0x88bfd6, 3.8, 9.0, 2);
  streetLight.position.set(0, 0.45, -4.7);
  lobbyGroup.add(streetLight);

  // Mailbox bank on West wall
  const mb = createMailboxBank(mats);
  mb.group.position.set(-4.38, 0, -0.25);
  lobbyGroup.add(mb.group);
  tagInteract(mb.door402Pivot, 'mailbox_402');
  tagInteract(mb.key402Mesh, 'mailbox_402');
  tagInteract(mb.door404Pivot, 'mailbox_404');
  tagInteract(mb.letter404Mesh, 'mailbox_404');

  // Dynamic Resident Roster Board (安和公寓住戶名單) beside notice board on East wall
  const rosterBoardMesh = addBox(lobbyGroup, 0.055, 1.15, 0.92, 4.36, 1.68, -2.05, mats.rosterBoard, {
    uvTile: 0,
  });
  tagInteract(rosterBoardMesh, 'doc_roster');

  // Community Notice Board on East wall
  const noticeBoard = addBox(lobbyGroup, 0.06, 1.28, 1.75, 4.36, 1.65, -0.2, mats.noticeBoard, {
    uvTile: 0,
  });
  tagInteract(noticeBoard, 'notice_board');

  // Caretaker Chen's wooden desk & Caretaker Chen NPC (陳伯)
  const deskChen = new THREE.Group();
  deskChen.position.set(3.5, 0, 1.9);
  addBox(deskChen, 0.85, 0.78, 1.45, 0, 0.39, 0, mats.wood, { castShadow: true, uvTile: 1.4 });
  addBox(deskChen, 0.92, 0.04, 1.54, 0, 0.8, 0, mats.woodLight, { uvTile: 1.4 });
  // Small warm desk lamp for Chen (gentle pool without blowing out the ledger paper)
  const chenLamp = new THREE.PointLight(0xd9ac6a, 0.95, 4.2, 1.45);
  chenLamp.position.set(-0.18, 1.28, -0.32);
  deskChen.add(chenLamp);
  lobbyGroup.add(deskChen);

  const caretakerGroup = createCaretakerChen(mats);
  caretakerGroup.position.set(3.98, 0, 1.9);
  caretakerGroup.rotation.y = -Math.PI / 2;
  lobbyGroup.add(caretakerGroup);
  tagInteract(caretakerGroup, 'npc_chen');
  tagInteract(deskChen, 'npc_chen');

  // Old bicycle near East wall north corner
  const bike = createOldBicycle(mats);
  bike.position.set(3.55, 0, -3.55);
  bike.rotation.y = 0.25;
  lobbyGroup.add(bike);

  // Subtle damp puddle reflecting fluorescent tube
  const lobbyPuddle = new THREE.Mesh(new THREE.CircleGeometry(0.95, 24), mats.wetConcrete);
  lobbyPuddle.rotation.x = -Math.PI / 2;
  lobbyPuddle.position.set(-1.3, 0.016, 1.3);
  lobbyPuddle.renderOrder = 1;
  lobbyGroup.add(lobbyPuddle);

  const lobbyStool = createRedStool(mats);
  lobbyStool.position.set(-3.3, 0, 2.8);
  lobbyGroup.add(lobbyStool);
  redStools.push(lobbyStool);

  const ext = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.56, 12), mats.redPlastic);
  ext.position.set(-3.8, 0.28, -4.4);
  ext.castShadow = true;
  lobbyGroup.add(ext);

  addBox(lobbyGroup, 0.11, 3.4, 0.11, -4.15, 1.7, 4.15, mats.pvcPipe, { uvTile: 0 });

  const fixLobby1 = createFluorescentFixture(mats, {
    x: 0,
    y: 3.38,
    z: -1.6,
    color: 0x9fe4f7,
    anomalyColor: 0xc84a48,
    intensity: 12.2,
    distance: 18,
    zone: 'lobby',
    flickerBias: 0.72,
    castShadow: true,
  });
  lobbyGroup.add(fixLobby1.group);
  fixtures.push(fixLobby1);

  const fixLobby2 = createFluorescentFixture(mats, {
    x: 2.2,
    y: 3.38,
    z: 2.6,
    rotY: Math.PI / 2,
    color: 0x8fd8f2,
    anomalyColor: 0xc44440,
    intensity: 7.4,
    distance: 14,
    zone: 'lobby',
    flickerBias: 0.82,
  });
  lobbyGroup.add(fixLobby2.group);
  fixtures.push(fixLobby2);

  addBox(lobbyGroup, 0.55, 0.24, 0.08, 0, 2.95, -5.3, mats.exitSign, { uvTile: 0 });

  // =========================================================================
  // CONTINUOUS 4-STORY STAIRWELL (1F=-7.2 -> 2F=-3.6 -> 3F=0.0 -> 4F=3.6 -> RF=7.2)
  // =========================================================================
  const stairGroup = new THREE.Group();
  stairGroup.name = 'Stairwells_1F_to_RF';
  root.add(stairGroup);

  // Outer perimeter walls spanning full 1F->RF vertical shaft (-7.2 to 8.6)
  addDadoWall(stairGroup, 0.22, 15.8, 8.0, 4.2, -7.2, 8.3, mats, 0.22);
  addDadoWall(stairGroup, 0.22, 15.8, 8.0, -1.9, -7.2, 8.3, mats, 0.22);
  addDadoWall(stairGroup, 6.3, 15.8, 0.22, 1.15, -7.2, 12.2, mats, 0.22);
  // Central dividing spine wall between East (+Z ascending) and West (-Z ascending) lanes
  addBox(stairGroup, 0.14, 14.8, 5.1, 1.15, 0.2, 7.0, mats.plaster, { uvTile: 1.9 });

  // Iron-barred stairwell windows & cool night moonlight at every floor
  for (const wy of [-4.0, -0.4, 3.2, 6.8]) {
    const win = createIronWindowGrille(mats, 1.8, 1.35);
    win.position.set(1.15, wy, 12.02);
    win.rotation.y = Math.PI;
    stairGroup.add(win);
    windowGrilles.push(win);
    const moon = new THREE.PointLight(0x527084, 3.8, 9, 2);
    moon.position.set(1.15, wy, 11.2);
    stairGroup.add(moon);
  }

  // Real continuous dogleg stair flights for every floor pair
  const stairBaseFloors = [-7.2, -3.6, 0.0, 3.6];
  stairBaseFloors.forEach((baseY, idx) => {
    const midY = baseY + 1.8;
    const topY = baseY + 3.6;
    const isTop = idx === stairBaseFloors.length - 1;
    // East lane: climbs South (+Z) from floor to mid-landing
    addStairRun(stairGroup, 2.65, 2.35, 4.5, 9.5, baseY, midY, 12, mats);
    // Mid-landing slab
    addBox(stairGroup, 6.1, 0.2, 2.8, 1.15, midY - 0.1, 10.8, isTop ? mats.concrete : mats.terrazzo, { uvTile: 1.9 });
    // West lane: climbs North (-Z) from mid-landing to next floor
    addStairRun(stairGroup, -0.5, 2.45, 9.5, 4.5, midY, topY, 12, mats);
  });

  // Stairwell fluorescent tube fixtures on every floor mid-landing
  const stairFixtureDefs = [
    { y: -2.7, intensity: 8.6, bias: 0.72 },
    { y: 0.9, intensity: 7.4, bias: 0.62 },
    { y: 4.5, intensity: 9.8, bias: 0.78 },
    { y: 8.1, intensity: 8.6, bias: 0.85 },
  ];
  for (const fd of stairFixtureDefs) {
    const fx = createFluorescentFixture(mats, {
      x: 1.15,
      y: fd.y,
      z: 10.8,
      rotY: Math.PI / 2,
      color: fd.y === 0.9 ? 0x86b9cc : 0x98e0f6,
      anomalyColor: 0xcc423c,
      intensity: fd.intensity,
      distance: 15,
      zone: 'stair',
      flickerBias: fd.bias,
    });
    stairGroup.add(fx.group);
    fixtures.push(fx);
  }

  // Vertical utility riser pipes spanning entire 4-story stairwell
  addBox(stairGroup, 0.09, 15.0, 0.09, 3.92, 0.3, 11.85, mats.pvcPipe, { uvTile: 0 });
  addBox(stairGroup, 0.07, 15.0, 0.07, 3.74, 0.3, 11.85, mats.rustIronDark, { uvTile: 0 });

  // =========================================================================
  // 2F (Y=-3.6) & 3F (Y=0.0) LANDINGS, LOCKED DOORS & REAL CORRIDORS/ROOMS
  // =========================================================================
  const buildClosedFloorWing = (
    yFloor: number,
    floorLabel: '2F' | '3F',
    doorInteractId: 'door_2f_hall' | 'door_3f_hall',
    unitA: string,
    unitB: string,
    isWarm: boolean,
  ): ReturnType<typeof createApartmentDoor> => {
    const fg = new THREE.Group();
    fg.name = `Floor_${floorLabel}`;
    root.add(fg);

    // Stairwell landing floor slab (strictly below upper floors, flush at yFloor)
    addBox(fg, 6.1, 0.14, 2.75, 1.15, yFloor - 0.07, 3.275, mats.terrazzo, { uvTile: 1.9 });
    // Stairwell landing ceiling under next landing (only north half above landing, leaving stairwell open!)
    addBox(fg, 6.1, 0.12, 2.65, 1.15, yFloor + 3.44, 3.25, mats.ceiling, { uvTile: 2.0 });
    // Landing perimeter side & north walls
    addDadoWall(fg, 0.2, 3.3, 2.7, 4.15, yFloor, 3.25, mats);
    addDadoWall(fg, 0.2, 3.3, 2.7, -1.85, yFloor, 3.25, mats);
    addDadoWall(fg, 3.4, 3.3, 0.2, 2.5, yFloor, 1.95, mats);

    // Landing door jambs & lintel framing the locked floor door at x=-0.5, z=1.98
    addDadoWall(fg, 0.72, 3.3, 0.2, -1.48, yFloor, 1.95, mats);
    addDadoWall(fg, 0.72, 3.3, 0.2, 0.48, yFloor, 1.95, mats);
    // Frosted transom slit above door allowing faint interior corridor light to peek out
    const lintelMat = new THREE.MeshStandardMaterial({
      color: isWarm ? 0x6e5c42 : 0x3b4d52,
      emissive: new THREE.Color(isWarm ? 0xdca55a : 0x5c7f8c),
      emissiveIntensity: isWarm ? 0.55 : 0.28,
      roughness: 0.35,
      transparent: true,
      opacity: 0.72,
    });
    addBox(fg, 1.24, 0.32, 0.04, -0.5, yFloor + 2.42, 1.96, lintelMat, { uvTile: 0 });
    addBox(fg, 1.24, 0.72, 0.2, -0.5, yFloor + 2.94, 1.95, mats.plaster, { uvTile: 1.8 });

    // Under-door subtle interior light strip peeking onto stairwell landing floor
    const gapGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.16, 0.34),
      new THREE.MeshBasicMaterial({
        color: isWarm ? 0xd49d56 : 0x62808c,
        transparent: true,
        opacity: isWarm ? 0.26 : 0.14,
        depthWrite: false,
      }),
    );
    gapGlow.rotation.x = -Math.PI / 2;
    gapGlow.position.set(-0.5, yFloor + 0.008, 2.22);
    fg.add(gapGlow);

    const doorLight = new THREE.PointLight(isWarm ? 0xd9a864 : 0x6f92a0, isWarm ? 1.8 : 1.0, 4.8, 2);
    doorLight.position.set(-0.5, yFloor + 0.55, 2.38);
    fg.add(doorLight);

    // Real vintage locked floor door (frame, handle, lock, peephole, enamel plate)
    const hallDoor = createApartmentDoor(mats, floorLabel, { maxWidth: 1.24, hasCouplet: isWarm });
    hallDoor.group.rotation.y = -Math.PI / 2; // Front (+X) faces +Z into stairwell landing
    hallDoor.group.position.set(-0.5, yFloor, 1.98);
    fg.add(hallDoor.group);
    tagInteract(hallDoor.group, doorInteractId);
    doors.push({ door: hallDoor, interactId: doorInteractId });

    // REAL CORRIDOR & RESIDENTIAL DOORS BEHIND THE LOCKED DOOR (not a fake wall!)
    addBox(fg, 2.8, 0.09, 12.6, -0.5, yFloor - 0.045, -4.35, mats.terrazzo, { uvTile: 1.9 });
    addBox(fg, 2.8, 0.18, 12.6, -0.5, yFloor + 3.02, -4.35, mats.ceiling, { uvTile: 2.0 });
    addDadoWall(fg, 0.2, 2.95, 12.6, 0.85, yFloor, -4.35, mats);
    addDadoWall(fg, 0.2, 2.95, 12.6, -1.85, yFloor, -4.35, mats);
    addDadoWall(fg, 2.85, 2.95, 0.22, -0.5, yFloor, -10.52, mats);

    // Two real unit doors inside each corridor (201/202 or 301/302) with frames & plates
    const uA = createApartmentDoor(mats, unitA, { hasCouplet: isWarm });
    uA.group.position.set(-1.76, yFloor, -2.2);
    fg.add(uA.group);
    doors.push({ door: uA });

    const uB = createApartmentDoor(mats, unitB, { hasCouplet: false });
    uB.group.position.set(-1.76, yFloor, -7.2);
    fg.add(uB.group);
    doors.push({ door: uB });

    // Furnishings visible behind the door gap / ready for future expansion
    const stool = createRedStool(mats);
    stool.position.set(0.32, yFloor, -1.1);
    fg.add(stool);
    redStools.push(stool);

    // Small interior apartment light leaking warmly/coldly through transom & crack
    const innerLight = new THREE.PointLight(isWarm ? 0xdba55c : 0x627c88, isWarm ? 3.8 : 1.5, 9.5, 2);
    innerLight.position.set(-0.5, yFloor + 2.55, -0.8);
    fg.add(innerLight);

    const innerFix = createFluorescentFixture(mats, {
      x: -0.5,
      y: yFloor + 2.92,
      z: -2.4,
      color: isWarm ? 0xe0ba7d : 0x769aa8,
      anomalyColor: 0xc2463d,
      intensity: isWarm ? 5.6 : 2.2,
      distance: 10,
      zone: 'corridor',
      flickerBias: isWarm ? 0.52 : 0.25,
    });
    fg.add(innerFix.group);
    fixtures.push(innerFix);

    // Landing fluorescent light on the stairwell side so doorplates & locks read crisply
    const landingFix = createFluorescentFixture(mats, {
      x: 1.0,
      y: yFloor + 3.32,
      z: 3.25,
      rotY: Math.PI / 2,
      color: isWarm ? 0xa3d8ea : 0x8cb8c8,
      anomalyColor: 0xc8443e,
      intensity: isWarm ? 7.8 : 5.4,
      distance: 12,
      zone: 'stair',
      flickerBias: isWarm ? 0.65 : 0.3,
    });
    fg.add(landingFix.group);
    fixtures.push(landingFix);

    return hallDoor;
  };

  const door2FHall = buildClosedFloorWing(-3.6, '2F', 'door_2f_hall', '201', '202', true);
  const door3FHall = buildClosedFloorWing(0.0, '3F', 'door_3f_hall', '301', '302', false);

  // =========================================================================
  // ZONE 2: 4F RESIDENTIAL CORRIDOR (Y = 3.6)
  // =========================================================================
  const corrGroup = new THREE.Group();
  corrGroup.name = 'Zone2_Corridor4F';
  root.add(corrGroup);

  // 4F floor slabs occupy [3.51, 3.60] (1cm clear of lobby ceiling top at 3.50)
  addBox(corrGroup, 2.8, 0.09, 15.2, -0.5, 3.555, -2.95, mats.terrazzo, { uvTile: 1.9 });
  // Stair hall starts cleanly at x = 0.9 (zero overlap with corridor_main ending at x = 0.9!)
  addBox(corrGroup, 3.1, 0.09, 2.8, 2.45, 3.555, 3.2, mats.terrazzo, { uvTile: 1.9 });
  addBox(corrGroup, 2.8, 0.2, 15.2, -0.5, 6.6, -2.95, mats.ceiling, { uvTile: 2.0 });
  addBox(corrGroup, 3.1, 0.2, 2.8, 2.45, 6.6, 3.2, mats.ceiling, { uvTile: 2.0 });

  // Corridor ceiling beams
  for (const cz of [0.2, -3.0, -6.5, -9.2]) {
    addBox(corrGroup, 2.75, 0.16, 0.22, -0.5, 6.44, cz, mats.concrete, { uvTile: 1.6 });
  }

  addDadoWall(corrGroup, 0.2, 2.95, 12.6, 0.85, 3.6, -4.15, mats);
  // East wall of 4F Stair Hall split around the Water Tower Stairwell entrance door at z=3.25
  addDadoWall(corrGroup, 0.2, 2.95, 0.75, 4.05, 3.6, 2.275, mats);
  addDadoWall(corrGroup, 0.2, 2.95, 0.7, 4.05, 3.6, 4.25, mats);
  addBox(corrGroup, 0.2, 0.8, 1.32, 4.05, 6.15, 3.25, mats.plaster, { uvTile: 1.8 });
  addDadoWall(corrGroup, 3.3, 2.95, 0.2, 2.4, 3.6, 1.9, mats);

  // Openable 4F stairwell residential door (triggers slow-developing blood footprint event!)
  addDadoWall(corrGroup, 0.72, 2.95, 0.2, -1.48, 3.6, 1.95, mats);
  addDadoWall(corrGroup, 0.72, 2.95, 0.2, 0.48, 3.6, 1.95, mats);
  addBox(corrGroup, 1.26, 0.8, 0.2, -0.5, 6.15, 1.95, mats.plaster, { uvTile: 1.8 });
  const door4FHall = createApartmentDoor(mats, '4F', { maxWidth: 1.24 });
  door4FHall.group.rotation.y = -Math.PI / 2; // Front (+X) faces +Z into 4F Stair Hall
  door4FHall.group.position.set(-0.5, 3.6, 1.98);
  corrGroup.add(door4FHall.group);
  tagInteract(door4FHall.group, 'door_4f_hall');
  doors.push({ door: door4FHall, interactId: 'door_4f_hall' });

  // Pickable 3D Water Tower Stairwell Key resting squarely on shoe cabinet beside flowerpot outside 401
  const waterTowerKeyMesh = createBrassKeyMesh(mats);
  waterTowerKeyMesh.scale.set(1.55, 1.55, 1.55);
  waterTowerKeyMesh.position.set(-1.56, 4.338, 0.42);
  waterTowerKeyMesh.rotation.y = 0.65;
  corrGroup.add(waterTowerKeyMesh);
  const wtKeyGlow = new THREE.PointLight(0xe6c373, 0.9, 2.2, 2);
  wtKeyGlow.position.set(-1.32, 4.5, 0.42);
  corrGroup.add(wtKeyGlow);
  tagInteract(waterTowerKeyMesh, 'key_water_tower');

  // Locked Water Tower Stairwell Entrance Door on East wall of 4F Stair Hall
  const doorWaterTower = createApartmentDoor(mats, 'WT', { maxWidth: 1.22 });
  doorWaterTower.group.rotation.y = Math.PI; // Front (+X) faces -X into 4F Stair Hall
  doorWaterTower.group.position.set(4.05, 3.6, 3.25);
  // Subtle brass padlock bar mounted on door handle until unlocked
  const wtPadlockMesh = new THREE.Group();
  const lockBody = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.085, 0.085), mats.brass);
  lockBody.position.set(0.09, 0.94, 0.42);
  wtPadlockMesh.add(lockBody);
  const lockShackle = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.008, 6, 12, Math.PI), mats.chrome);
  lockShackle.position.set(0.09, 0.99, 0.42);
  lockShackle.rotation.y = Math.PI / 2;
  wtPadlockMesh.add(lockShackle);
  doorWaterTower.group.add(wtPadlockMesh);
  corrGroup.add(doorWaterTower.group);
  tagInteract(doorWaterTower.group, 'door_water_tower');
  doors.push({ door: doorWaterTower, interactId: 'door_water_tower', extraChildren: [wtPadlockMesh] });

  addDadoWall(corrGroup, 0.2, 2.95, 9.25, -1.85, 3.6, -0.025, mats);
  addDadoWall(corrGroup, 0.2, 2.95, 4.85, -1.85, 3.6, -8.175, mats);
  addBox(corrGroup, 0.2, 0.8, 1.12, -1.85, 6.15, -5.2, mats.plaster, { uvTile: 1.8 });

  const door404WallBlank = addBox(corrGroup, 2.85, 2.95, 0.22, -0.5, 5.075, -10.52, mats.plaster, {
    uvTile: 1.9,
  });

  const door401 = createApartmentDoor(mats, '401', { hasCouplet: true });
  door401.group.position.set(-1.76, 3.6, -1.0);
  corrGroup.add(door401.group);
  tagInteract(door401.group, 'door_401');
  doors.push({ door: door401, interactId: 'door_401' });

  const door402 = createApartmentDoor(mats, '402', { hasCouplet: false });
  door402.group.position.set(-1.78, 3.6, -5.2);
  corrGroup.add(door402.group);
  tagInteract(door402.group, 'door_402');
  doors.push({ door: door402, interactId: 'door_402' });

  const door403 = createApartmentDoor(mats, '403', { hasCouplet: true });
  door403.group.position.set(-1.76, 3.6, -8.6);
  corrGroup.add(door403.group);
  tagInteract(door403.group, 'door_403');
  doors.push({ door: door403, interactId: 'door_403' });

  const door401Light = new THREE.PointLight(0x9eb8b2, 1.4, 4.5, 2);
  door401Light.position.set(-1.25, 5.75, -1.0);
  corrGroup.add(door401Light);

  const door402Light = new THREE.PointLight(0xe4bf86, 2.6, 4.8, 2);
  door402Light.position.set(-1.15, 5.75, -5.2);
  corrGroup.add(door402Light);

  const door403Light = new THREE.PointLight(0x9eb8b2, 1.4, 4.5, 2);
  door403Light.position.set(-1.25, 5.75, -8.6);
  corrGroup.add(door403Light);

  const door404Manifest = createApartmentDoor(mats, '404', { anomalousPlate: true, maxWidth: 1.12 });
  door404Manifest.group.rotation.y = -Math.PI / 2;
  door404Manifest.group.position.set(-0.5, 3.6, -10.35);
  const door404Glow = new THREE.PointLight(0xd93a32, 2.8, 5.2, 2);
  door404Glow.position.set(0.45, 2.05, 0);
  door404Manifest.group.add(door404Glow);
  door404Manifest.group.visible = false;
  corrGroup.add(door404Manifest.group);
  tagInteract(door404Manifest.group, 'door_404_enter');
  doors.push({ door: door404Manifest, interactId: 'door_404_enter', extraChildren: [door404Glow] });

  addBox(corrGroup, 0.14, 0.85, 1.4, 0.68, 5.25, -1.6, mats.rustIronDark, { uvTile: 0 });
  addBox(corrGroup, 0.06, 0.06, 14.2, 0.68, 6.28, -3.1, mats.pvcPipe, { uvTile: 0 });

  // Ch.2: 1998 中元普渡 old red notice pinned on the 4F corridor east wall near stair landing
  const puduNoticeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0.0,
  });
  const puduNoticeMesh = addBox(corrGroup, 0.02, 0.56, 0.42, 0.71, 5.15, 0.65, puduNoticeMat, { uvTile: 0 });
  tagInteract(puduNoticeMesh, 'doc_pudu_notice');

  const anomalyChair = createRedStool(mats);
  anomalyChair.position.set(0.35, 3.6, -9.8);
  corrGroup.add(anomalyChair);
  redStools.push(anomalyChair);

  addBox(corrGroup, 0.52, 0.22, 0.08, -0.5, 6.2, 4.35, mats.exitSign, { uvTile: 0 });

  const fixCorr1 = createFluorescentFixture(mats, {
    x: -0.5,
    y: 6.48,
    z: 1.6,
    color: 0x9de4f8,
    anomalyColor: 0xc94640,
    intensity: 9.2,
    distance: 14,
    zone: 'corridor',
    flickerBias: 0.72,
  });
  corrGroup.add(fixCorr1.group);
  fixtures.push(fixCorr1);

  const fixCorr2 = createFluorescentFixture(mats, {
    x: -0.5,
    y: 6.48,
    z: -4.2,
    color: 0xa6e8fa,
    anomalyColor: 0xd4423a,
    intensity: 9.8,
    distance: 15,
    zone: 'corridor',
    flickerBias: 0.86,
    castShadow: true,
  });
  corrGroup.add(fixCorr2.group);
  fixtures.push(fixCorr2);

  const fixCorr3 = createFluorescentFixture(mats, {
    x: -0.5,
    y: 6.48,
    z: -8.8,
    color: 0x8fd6f2,
    anomalyColor: 0xd83830,
    intensity: 8.8,
    distance: 14,
    zone: 'corridor',
    flickerBias: 0.92,
  });
  corrGroup.add(fixCorr3.group);
  fixtures.push(fixCorr3);

  // =========================================================================
  // ZONE 3: APARTMENT 402 — GRANDMOTHER'S ROOM (Y = 3.6)
  // =========================================================================
  const roomGroup = new THREE.Group();
  roomGroup.name = 'Zone3_Room402';
  root.add(roomGroup);

  // Room 402 ends cleanly at x = -1.9 and sits at [3.51, 3.60] to prevent Z-fighting with lobby ceiling
  addBox(roomGroup, 6.05, 0.09, 6.2, -4.925, 3.555, -5.2, mats.woodFloor, { uvTile: 1.8 });
  addBox(roomGroup, 6.05, 0.2, 6.2, -4.925, 6.6, -5.2, mats.ceiling, { uvTile: 2.0 });
  addDadoWall(roomGroup, 0.2, 2.95, 6.2, -7.85, 3.6, -5.2, mats, 0.22, true);
  addDadoWall(roomGroup, 6.2, 2.95, 0.2, -4.85, 3.6, -8.25, mats, 0.22, true);
  addDadoWall(roomGroup, 6.2, 2.95, 0.2, -4.85, 3.6, -2.15, mats, 0.22, true);

  const roomWin = createIronWindowGrille(mats, 1.9, 1.3);
  roomWin.rotation.y = Math.PI / 2;
  roomWin.position.set(-7.7, 5.25, -5.2);
  roomGroup.add(roomWin);
  windowGrilles.push(roomWin);
  const windowMoon = new THREE.PointLight(0x4c6b7a, 3.6, 8.5, 2);
  windowMoon.position.set(-7.0, 5.2, -5.2);
  roomGroup.add(windowMoon);

  // Wooden desk with Grandmother's Diary, 1998 Photo, Cassette Tape & Rooftop Key
  const desk = new THREE.Group();
  desk.position.set(-7.05, 3.6, -4.75);
  addBox(desk, 0.85, 0.05, 1.75, 0, 0.74, 0, mats.woodLight, { castShadow: true, uvTile: 1.4 });
  for (const [lx, lz] of [
    [-0.36, -0.78],
    [0.36, -0.78],
    [-0.36, 0.78],
    [0.36, 0.78],
  ]) {
    addBox(desk, 0.07, 0.74, 0.07, lx, 0.37, lz, mats.wood, { uvTile: 0 });
  }
  addBox(desk, 0.72, 0.18, 0.56, 0, 0.62, 0.45, mats.wood, { uvTile: 0 });
  const room402LampGroup = new THREE.Group();
  room402LampGroup.position.set(-0.2, 0.765, -0.62);
  room402LampGroup.rotation.y = Math.PI * 0.45;
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.04, 12), mats.brass);
  lampBase.position.set(0, 0.02, 0);
  room402LampGroup.add(lampBase);
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 8), mats.brass);
  lampStem.position.set(0, 0.2, 0);
  room402LampGroup.add(lampStem);
  const lampShade = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.16, 12, 1, true), mats.greenTile);
  lampShade.position.set(0.06, 0.36, 0);
  room402LampGroup.add(lampShade);
  desk.add(room402LampGroup);
  deskLamps.push(room402LampGroup);
  const deskLight = new THREE.PointLight(0xd6a666, 1.15, 5.0, 1.45);
  deskLight.position.set(-0.12, 1.24, -0.48);
  desk.add(deskLight);
  roomGroup.add(desk);

  const diaryMesh = createCluePaper(mats, 0.28, 0.36);
  diaryMesh.position.set(-6.95, 4.375, -4.25);
  diaryMesh.rotation.y = 0.18;
  roomGroup.add(diaryMesh);
  tagInteract(diaryMesh, 'doc_grandma_diary');

  // 1998 Old Photograph resting on desk
  const oldPhotoMesh = addBox(roomGroup, 0.22, 0.01, 0.17, -6.92, 4.375, -4.68, mats.oldPhoto1998, {
    uvTile: 0,
  });
  oldPhotoMesh.rotation.y = -0.22;
  roomGroup.add(oldPhotoMesh);
  tagInteract(oldPhotoMesh, 'doc_old_photo');

  // Grandmother's Cassette Tape on desk edge
  const cassetteMesh = createCassetteTapeMesh(mats);
  cassetteMesh.position.set(-6.86, 4.365, -5.06);
  cassetteMesh.rotation.y = 0.38;
  roomGroup.add(cassetteMesh);
  tagInteract(cassetteMesh, 'doc_tape_1998');

  const rooftopKeyMesh = createBrassKeyMesh(mats);
  rooftopKeyMesh.scale.set(1.35, 1.35, 1.35);
  rooftopKeyMesh.position.set(-6.92, 4.385, -5.36);
  rooftopKeyMesh.rotation.y = -0.5;
  roomGroup.add(rooftopKeyMesh);
  tagInteract(rooftopKeyMesh, 'key_rooftop');

  // Ch.1: Grandma's old resident roster on front corner of desk
  const oldRosterGrandmaMesh = createCluePaper(mats, 0.24, 0.31);
  oldRosterGrandmaMesh.position.set(-7.26, 4.374, -4.08);
  oldRosterGrandmaMesh.rotation.y = -0.16;
  roomGroup.add(oldRosterGrandmaMesh);
  tagInteract(oldRosterGrandmaMesh, 'doc_old_roster_grandma');

  // Ch.1: Torn resident record sheet near the old wardrobe
  const tornRecordMesh = createCluePaper(mats, 0.22, 0.26);
  tornRecordMesh.position.set(-2.72, 3.61, -6.55);
  tornRecordMesh.rotation.y = 0.52;
  roomGroup.add(tornRecordMesh);
  tagInteract(tornRecordMesh, 'doc_torn_record');

  // Ch.1: Warning letter tucked just inside Door 402
  const warningLetterMesh = createCluePaper(mats, 0.21, 0.28);
  warningLetterMesh.position.set(-2.34, 3.61, -5.18);
  warningLetterMesh.rotation.y = -0.25;
  roomGroup.add(warningLetterMesh);
  tagInteract(warningLetterMesh, 'doc_warning_letter');

  // Ch.2: Low-stool 地基主 offering prop facing abnormally OUT toward Door 402
  const dijizhuGroup = new THREE.Group();
  dijizhuGroup.name = 'Room402_DiJiZhu_Offering';
  dijizhuGroup.position.set(-3.7, 3.6, -3.15);
  dijizhuGroup.rotation.y = Math.atan2(1.9, -2.05); // angled unnaturally toward Door 402
  // Low wooden stool
  addBox(dijizhuGroup, 0.54, 0.04, 0.36, 0, 0.34, 0, mats.wood, { castShadow: true, uvTile: 0 });
  for (const [lx, lz] of [[-0.22, -0.13], [0.22, -0.13], [-0.22, 0.13], [0.22, 0.13]]) {
    addBox(dijizhuGroup, 0.045, 0.34, 0.045, lx, 0.17, lz, mats.wood, { uvTile: 0 });
  }
  // Small porcelain rice bowl & chopsticks pair
  const djBowlMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c0, roughness: 0.35, metalness: 0.05 });
  const djBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.038, 0.058, 12), djBowlMat);
  djBowl.position.set(-0.1, 0.39, 0.02);
  dijizhuGroup.add(djBowl);
  const djStickMat = new THREE.MeshStandardMaterial({ color: 0x6f5333, roughness: 0.7 });
  for (const off of [-0.015, 0.015]) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.003, 0.2, 6), djStickMat);
    st.rotation.z = Math.PI / 2;
    st.position.set(-0.1, 0.425, 0.02 + off);
    dijizhuGroup.add(st);
  }
  // Small cup of rice wine / ash tin
  const djCup = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.05, 10), mats.brass);
  djCup.position.set(0.11, 0.385, -0.02);
  dijizhuGroup.add(djCup);
  const djStick1 = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.18, 5), mats.rustIronDark);
  djStick1.position.set(0.11, 0.46, -0.02);
  djStick1.rotation.z = 0.08;
  dijizhuGroup.add(djStick1);
  // Note beside offering
  const djNote = createCluePaper(mats, 0.16, 0.2);
  djNote.position.set(0.14, 0.365, 0.1);
  djNote.rotation.y = 0.3;
  dijizhuGroup.add(djNote);
  roomGroup.add(dijizhuGroup);
  tagInteract(dijizhuGroup, 'doc_dijizhu_note');

  const bed = new THREE.Group();
  bed.position.set(-6.45, 3.6, -2.85);
  addBox(bed, 2.05, 0.28, 1.02, 0, 0.22, 0, mats.wood, { castShadow: true, uvTile: 1.5 });
  addBox(bed, 1.96, 0.18, 0.96, 0, 0.44, 0, mats.fabricBed, { uvTile: 1.5 });
  addBox(bed, 1.18, 0.21, 0.98, 0.32, 0.46, 0, mats.fabricBlanket, { uvTile: 1.5 });
  addBox(bed, 0.38, 0.12, 0.56, -0.68, 0.58, 0, mats.paperClue, { uvTile: 0 });
  addBox(bed, 0.08, 0.92, 1.04, -1.0, 0.46, 0, mats.wood, { uvTile: 1.4 });
  roomGroup.add(bed);

  const tv = createCrtTv(mats);
  tv.group.position.set(-4.7, 3.6, -7.75);
  roomGroup.add(tv.group);

  const phoneTable = new THREE.Group();
  phoneTable.position.set(-2.9, 3.6, -7.7);
  addBox(phoneTable, 0.62, 0.72, 0.52, 0, 0.36, 0, mats.wood, { castShadow: true, uvTile: 1.2 });
  const phone402Group = createRotaryPhone(mats, 0x26211c);
  phone402Group.position.set(0, 0.72, 0);
  phoneTable.add(phone402Group);
  roomGroup.add(phoneTable);
  tagInteract(phone402Group, 'phone_402');

  const wardrobe = new THREE.Group();
  wardrobe.position.set(-2.22, 3.6, -7.15);
  addBox(wardrobe, 0.62, 2.05, 1.48, 0, 1.025, 0, mats.wood, { castShadow: true, uvTile: 1.5 });
  const wardrobeDoorPivot = new THREE.Group();
  wardrobeDoorPivot.position.set(-0.32, 1.02, -0.72);
  const wDoor = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.94, 0.72), mats.woodLight);
  wDoor.position.set(0, 0, 0.36);
  wardrobeDoorPivot.add(wDoor);
  wardrobe.add(wardrobeDoorPivot);
  roomGroup.add(wardrobe);

  const fan = createStandingFan(mats);
  fan.group.position.set(-5.3, 3.6, -5.65);
  fan.group.rotation.y = 0.85;
  roomGroup.add(fan.group);

  // Wall clock (snaps to 02:17 at Chapter 2!) & 1998 Calendar
  const clockRim = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.04, 24), mats.blackPlastic);
  clockRim.rotation.x = Math.PI / 2;
  clockRim.position.set(-4.7, 5.65, -8.12);
  roomGroup.add(clockRim);
  const clockMesh = new THREE.Mesh(new THREE.CircleGeometry(0.21, 24), mats.clockMat);
  clockMesh.position.set(-4.7, 5.65, -8.095);
  roomGroup.add(clockMesh);

  const calMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.52), mats.calendar);
  calMesh.position.set(-3.0, 5.45, -8.12);
  roomGroup.add(calMesh);

  const fix402 = createFluorescentFixture(mats, {
    x: -4.8,
    y: 6.48,
    z: -5.2,
    color: 0xa4e2f2,
    anomalyColor: 0xd14c42,
    intensity: 9.2,
    distance: 14,
    zone: 'room_402',
    flickerBias: 0.65,
  });
  roomGroup.add(fix402.group);
  fixtures.push(fix402);

  // =========================================================================
  // ZONE 4: ROOFTOP & WATER TOWERS (Y = 7.2)
  // =========================================================================
  const roofGroup = new THREE.Group();
  roofGroup.name = 'Zone4_Rooftop';
  root.add(roofGroup);

  addBox(roofGroup, 14.8, 0.24, 15.0, -1.0, 7.08, -2.5, mats.concrete, { uvTile: 2.0 });
  addBox(roofGroup, 14.8, 1.25, 0.24, -1.0, 7.82, -9.9, mats.concrete, { uvTile: 1.8 });
  addBox(roofGroup, 0.24, 1.25, 15.0, -8.3, 7.82, -2.5, mats.concrete, { uvTile: 1.8 });
  addBox(roofGroup, 0.24, 1.25, 15.0, 6.3, 7.82, -2.5, mats.concrete, { uvTile: 1.8 });
  // Split south parapet around the stairwell shed (X: -2.17..1.27) so it doesn't block doorRooftop
  addBox(roofGroup, 6.01, 1.25, 0.24, -5.175, 7.82, 4.9, mats.concrete, { uvTile: 1.8 });
  addBox(roofGroup, 4.91, 1.25, 0.24, 3.725, 7.82, 4.9, mats.concrete, { uvTile: 1.8 });

  addBox(roofGroup, 3.6, 0.16, 3.8, -0.5, 9.92, 3.25, mats.corrugated, { castShadow: true, uvTile: 1.6 });
  addBox(roofGroup, 0.18, 2.7, 3.4, 1.18, 8.55, 3.25, mats.corrugated, { uvTile: 1.6 });
  addBox(roofGroup, 0.18, 2.7, 3.4, -2.08, 8.55, 3.25, mats.corrugated, { uvTile: 1.6 });

  const doorRooftop = createApartmentDoor(mats, 'RF', { maxWidth: 1.2 });
  doorRooftop.group.rotation.y = -Math.PI / 2;
  doorRooftop.group.position.set(-0.5, 7.2, 4.45);
  roofGroup.add(doorRooftop.group);
  tagInteract(doorRooftop.group, 'door_rooftop');
  doors.push({ door: doorRooftop, interactId: 'door_rooftop' });

  const breaker = createBreakerBox(mats);
  breaker.group.rotation.y = Math.PI / 2;
  breaker.group.position.set(1.36, 8.2, 2.9);
  roofGroup.add(breaker.group);
  tagInteract(breaker.group, 'rooftop_breaker');

  const tower1 = createWaterTower(mats);
  tower1.position.set(-5.2, 7.2, -6.3);
  roofGroup.add(tower1);
  waterTowers.push(tower1);
  const tower2 = createWaterTower(mats);
  tower2.position.set(-2.5, 7.2, -6.6);
  tower2.scale.setScalar(0.95);
  roofGroup.add(tower2);
  waterTowers.push(tower2);

  addBox(roofGroup, 0.9, 0.65, 0.5, -3.9, 7.52, -5.0, mats.rustIronDark, { castShadow: true, uvTile: 0 });
  const caretakerNoteMesh = createCluePaper(mats, 0.28, 0.34);
  caretakerNoteMesh.position.set(-4.08, 7.86, -4.98);
  caretakerNoteMesh.rotation.y = 0.2;
  roofGroup.add(caretakerNoteMesh);
  tagInteract(caretakerNoteMesh, 'doc_caretaker_log');

  const key404Mesh = createBrassKeyMesh(mats);
  key404Mesh.scale.set(1.45, 1.45, 1.45);
  key404Mesh.position.set(-3.68, 7.86, -4.98);
  key404Mesh.rotation.y = 0.4;
  roofGroup.add(key404Mesh);
  tagInteract(key404Mesh, 'key_404');

  // ===== CH.4: COMPOSITE WATER TOWER SHRINE (fictional supernatural shrine beside water towers) =====
  const shrineGroup = new THREE.Group();
  shrineGroup.name = 'WaterTower_Shrine';
  shrineGroup.position.set(-5.6, 7.2, -3.15);
  shrineGroup.rotation.y = Math.PI / 2; // faces +X toward open rooftop & Loop 4 player arrival
  roofGroup.add(shrineGroup);

  // Weathered low wooden altar table + back plank holding yellowed talismans
  addBox(shrineGroup, 1.42, 0.06, 0.68, 0, 0.78, 0, mats.wood, { castShadow: true, uvTile: 1.2 });
  for (const [lx, lz] of [[-0.64, -0.28], [0.64, -0.28], [-0.64, 0.28], [0.64, 0.28]]) {
    addBox(shrineGroup, 0.07, 0.78, 0.07, lx, 0.39, lz, mats.wood, { uvTile: 0 });
  }
  addBox(shrineGroup, 1.32, 0.04, 0.56, 0, 0.24, 0, mats.wood, { uvTile: 1.2 }); // lower shelf
  addBox(shrineGroup, 1.36, 0.86, 0.05, 0, 1.21, -0.32, mats.wood, { castShadow: true, uvTile: 1.4 }); // backboard

  // Faded wooden ancestral-style tablet bearing ONLY "404" (no real deity name)
  const tabletBase = addBox(shrineGroup, 0.22, 0.05, 0.14, 0, 0.835, -0.14, mats.wood, { uvTile: 0 });
  tabletBase.castShadow = true;
  const tabletMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0.05 });
  const shrineTabletMesh = addBox(shrineGroup, 0.14, 0.36, 0.036, 0, 1.04, -0.14, tabletMat, { uvTile: 0 });

  // Brass incense censer with grey ash & burnt incense stubs
  const censer = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.11, 14), mats.brass);
  censer.position.set(0, 0.865, 0.05);
  censer.castShadow = true;
  shrineGroup.add(censer);
  const ashMat = new THREE.MeshStandardMaterial({ color: 0x7a766d, roughness: 0.98 });
  const ashDisc = new THREE.Mesh(new THREE.CircleGeometry(0.076, 12), ashMat);
  ashDisc.rotation.x = -Math.PI / 2;
  ashDisc.position.set(0, 0.922, 0.05);
  shrineGroup.add(ashDisc);
  for (const [ix, iz, rz] of [[-0.02, 0.04, 0.08], [0.01, 0.06, -0.05], [0.028, 0.03, 0.14]]) {
    const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.12, 5), ashMat);
    stub.position.set(ix, 0.97, iz);
    stub.rotation.z = rz;
    shrineGroup.add(stub);
  }

  // Offerings & EXTRA unclaimed bowl/chopsticks
  const bowlMat = new THREE.MeshStandardMaterial({ color: 0xd8d0bd, roughness: 0.38, metalness: 0.04 });
  const stickMat = new THREE.MeshStandardMaterial({ color: 0x6c4f31, roughness: 0.72 });
  for (const bx of [-0.36, -0.19, 0.34]) {
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.036, 0.056, 12), bowlMat);
    bowl.position.set(bx, 0.838, 0.12);
    shrineGroup.add(bowl);
    if (bx === 0.34) {
      // Unclaimed extra pair of chopsticks laid across the lone bowl
      for (const off of [-0.014, 0.014]) {
        const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.003, 0.21, 5), stickMat);
        ch.rotation.z = Math.PI / 2;
        ch.rotation.y = 0.22;
        ch.position.set(bx, 0.87, 0.12 + off);
        shrineGroup.add(ch);
      }
    }
  }

  // Folded paper boat (echoing 王爺／送王船 imagery) resting beside the extra bowl
  const paperBoat = new THREE.Group();
  paperBoat.position.set(0.46, 0.815, -0.04);
  paperBoat.rotation.y = -0.35;
  const boatPaperMat = new THREE.MeshStandardMaterial({ color: 0xd6c79c, roughness: 0.92, side: THREE.DoubleSide });
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.065, 0.048, 4), boatPaperMat);
  hull.scale.set(1.5, 1, 0.65);
  hull.rotation.y = Math.PI / 4;
  hull.position.y = 0.024;
  paperBoat.add(hull);
  const sail = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.095, 3), boatPaperMat);
  sail.position.y = 0.072;
  paperBoat.add(sail);
  shrineGroup.add(paperBoat);

  // Resident-name paper slips placed on lower shelf
  for (let i = 0; i < 3; i++) {
    const slip = createCluePaper(mats, 0.13, 0.22);
    slip.position.set(-0.26 + i * 0.24, 0.265, 0.02);
    slip.rotation.y = (i - 1) * 0.14;
    shrineGroup.add(slip);
  }

  // Yellowed talismans on backboard — center-right one is interactable (reverse bears 林佑安)
  const talismanMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide });
  const talismanDeco = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.34), talismanMat);
  talismanDeco.position.set(-0.42, 1.18, -0.29);
  talismanDeco.rotation.z = -0.04;
  shrineGroup.add(talismanDeco);

  const talismanMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.36), talismanMat);
  talismanMesh.position.set(0.42, 1.19, -0.285);
  talismanMesh.rotation.z = 0.05;
  shrineGroup.add(talismanMesh);
  tagInteract(talismanMesh, 'doc_talisman');

  // 1998 中元普渡 photo on left corner of altar
  const puduPhotoMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0.04 });
  const puduPhotoMesh = addBox(shrineGroup, 0.26, 0.012, 0.2, -0.45, 0.816, -0.08, puduPhotoMat, { uvTile: 0 });
  puduPhotoMesh.rotation.y = 0.22;
  tagInteract(puduPhotoMesh, 'doc_pudu_photo');

  // Rooftop cassette tape placed in front of the censer
  const rooftopTapeMesh = createCassetteTapeMesh(mats);
  rooftopTapeMesh.position.set(0.08, 0.812, 0.22);
  rooftopTapeMesh.rotation.y = -0.24;
  shrineGroup.add(rooftopTapeMesh);
  tagInteract(rooftopTapeMesh, 'doc_rooftop_tape');

  // Subtle warm dim ember/candle light so shrine reads clearly right after Loop 4 fade-in
  const shrineLight = new THREE.PointLight(0xd99b52, 2.2, 5.8, 1.6);
  shrineLight.position.set(0, 1.38, 0.28);
  shrineGroup.add(shrineLight);

  const roofPuddle = new THREE.Mesh(new THREE.CircleGeometry(2.1, 24), mats.wetConcrete);
  roofPuddle.rotation.x = -Math.PI / 2;
  roofPuddle.position.set(-0.5, 7.222, -2.5);
  roofPuddle.renderOrder = 1;
  roofGroup.add(roofPuddle);
  const roofStool = createRedStool(mats);
  roofStool.position.set(2.8, 7.2, -2.2);
  roofGroup.add(roofStool);
  redStools.push(roofStool);

  const fixRoof = createFluorescentFixture(mats, {
    x: 1.5,
    y: 9.7,
    z: 2.2,
    rotY: Math.PI / 2,
    color: 0x99def5,
    anomalyColor: 0xcc4038,
    intensity: 11.4,
    distance: 20,
    zone: 'rooftop',
    flickerBias: 0.72,
    castShadow: true,
  });
  roofGroup.add(fixRoof.group);
  fixtures.push(fixRoof);

  const roofMoon = new THREE.DirectionalLight(0x6fa6cc, 1.15);
  roofMoon.position.set(-14, 24, -18);
  roofGroup.add(roofMoon);

  const skylineGroup = new THREE.Group();
  skylineGroup.name = 'Taipei_Night_Skyline';
  const buildingDefs = [
    { x: -24, z: -28, w: 12, h: 36, d: 10 },
    { x: -8, z: -36, w: 14, h: 48, d: 12 },
    { x: 14, z: -32, w: 11, h: 32, d: 10 },
    { x: 30, z: -22, w: 12, h: 42, d: 14 },
    { x: -32, z: -4, w: 10, h: 28, d: 12 },
    { x: 28, z: 6, w: 12, h: 30, d: 12 },
    { x: -16, z: 28, w: 14, h: 26, d: 10 },
    { x: 12, z: 32, w: 16, h: 34, d: 12 },
  ];
  const winGlowMat = new THREE.MeshBasicMaterial({ color: 0x333528 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xcf382e });
  for (const b of buildingDefs) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), mats.skylineWall);
    tower.position.set(b.x, b.h / 2 - 12, b.z);
    skylineGroup.add(tower);
    for (let i = 0; i < 6; i++) {
      const ws = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), winGlowMat);
      ws.position.set(
        b.x + (Math.random() - 0.5) * (b.w * 0.65),
        4 + Math.random() * 14,
        b.z + b.d / 2 + 0.05,
      );
      if (b.z > 0) ws.position.z = b.z - b.d / 2 - 0.05;
      skylineGroup.add(ws);
    }
    if (b.h >= 34) {
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), beaconMat.clone());
      beacon.position.set(b.x, b.h - 11.6, b.z);
      skylineGroup.add(beacon);
      beaconMeshes.push(beacon);
    }
  }
  root.add(skylineGroup);

  const rainCount = 320;
  const rainPos = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPos[i * 3] = (Math.random() - 0.5) * 18 - 1;
    rainPos[i * 3 + 1] = 7.5 + Math.random() * 10;
    rainPos[i * 3 + 2] = (Math.random() - 0.5) * 18 - 2;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.PointsMaterial({
    color: 0x99b2bd,
    size: 0.08,
    transparent: true,
    opacity: 0.48,
  });
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  roofGroup.add(rainPoints);

  // =========================================================================
  // ZONE 5: NONEXISTENT FLOOR 404 LOOP & INNER 404 ROOM (Y = 14.0)
  // =========================================================================
  const f404 = new THREE.Group();
  f404.name = 'Zone5_Floor404';
  root.add(f404);

  // Floor 404 corridor ends cleanly at z = -21.2 (zero overlap with sanctum starting at z = -21.2!)
  addBox(f404, 4.8, 0.2, 25.0, 0, 13.9, -8.7, mats.concrete, { uvTile: 2.0 });
  addBox(f404, 4.8, 0.2, 25.0, 0, 17.5, -8.7, mats.ceiling, { uvTile: 2.0 });
  const f404Water = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 24.0), mats.wetConcrete);
  f404Water.rotation.x = -Math.PI / 2;
  f404Water.position.set(0, 14.022, -8.8);
  f404Water.renderOrder = 1;
  f404.add(f404Water);

  addDadoWall(f404, 0.22, 3.5, 25.5, -2.25, 14.0, -9.15, mats, 0.36);
  addDadoWall(f404, 0.22, 3.5, 25.5, 2.25, 14.0, -9.15, mats, 0.36);
  addDadoWall(f404, 4.7, 3.5, 0.22, 0, 14.0, 3.55, mats, 0.36);

  const door404Return = createApartmentDoor(mats, '404', { anomalousPlate: true });
  door404Return.group.rotation.y = Math.PI / 2;
  door404Return.group.position.set(0, 14.0, 3.38);
  f404.add(door404Return.group);
  tagInteract(door404Return.group, 'door_404_return');
  doors.push({ door: door404Return, interactId: 'door_404_return' });

  for (let i = 0; i < 4; i++) {
    const zPos = -2.2 - i * 4.9;
    const dL = createApartmentDoor(mats, '404', { anomalousPlate: true });
    dL.group.position.set(-2.12, 14.0 + (i % 2 === 0 ? 0 : 0.14), zPos);
    dL.group.rotation.z = i % 2 === 1 ? 0.035 : -0.02;
    f404.add(dL.group);
    doors.push({ door: dL });

    const dR = createApartmentDoor(mats, '404', { anomalousPlate: true });
    dR.group.rotation.y = Math.PI;
    dR.group.position.set(2.12, 14.0, zPos - 1.2);
    dR.group.rotation.z = i % 2 === 0 ? -0.03 : 0.025;
    if (i === 1 || i === 3) dR.hinge.rotation.y = 0.38;
    f404.add(dR.group);
    doors.push({ door: dR });
  }

  const stool404a = createRedStool(mats);
  stool404a.position.set(-1.1, 14.0, -6.2);
  stool404a.rotation.z = Math.PI * 0.48;
  f404.add(stool404a);
  redStools.push(stool404a);
  const stool404b = createRedStool(mats);
  stool404b.position.set(1.25, 14.0, -14.8);
  f404.add(stool404b);
  redStools.push(stool404b);

  const curtainMat = new THREE.MeshStandardMaterial({
    color: 0xb7b4a4,
    roughness: 0.96,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
  });
  for (const cz of [-7.8, -15.4]) {
    const curtain = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.5), curtainMat);
    curtain.position.set(cz === -7.8 ? -0.9 : 0.9, 15.6, cz);
    f404.add(curtain);
    hangingCurtains.push(curtain);
  }

  for (const fz of [-1.0, -9.0, -17.0]) {
    const fix = createFluorescentFixture(mats, {
      x: 0,
      y: 17.36,
      z: fz,
      color: 0xb6d6c6,
      anomalyColor: 0xd93832,
      intensity: 9.4,
      distance: 15,
      zone: 'floor_404',
      flickerBias: 0.85,
    });
    f404.add(fix.group);
    fixtures.push(fix);
  }
  addBox(f404, 0.65, 0.28, 0.08, 0, 16.9, -21.2, mats.exitSign, { uvTile: 0 });

  addBox(f404, 11.2, 0.2, 9.6, 0, 13.9, -26.0, mats.concrete, { uvTile: 2.0 });
  addBox(f404, 11.2, 0.2, 9.6, 0, 17.5, -26.0, mats.ceiling, { uvTile: 2.0 });
  addDadoWall(f404, 0.22, 3.5, 9.6, -5.5, 14.0, -26.0, mats, 0.35);
  addDadoWall(f404, 0.22, 3.5, 9.6, 5.5, 14.0, -26.0, mats, 0.35);
  addDadoWall(f404, 11.2, 3.5, 0.22, 0, 14.0, -30.7, mats, 0.35);
  addDadoWall(f404, 3.4, 3.5, 0.22, -3.9, 14.0, -21.35, mats, 0.35);
  addDadoWall(f404, 3.4, 3.5, 0.22, 3.9, 14.0, -21.35, mats, 0.35);

  addBox(f404, 1.9, 0.88, 0.92, 0, 14.44, -27.9, mats.wood, { castShadow: true, uvTile: 1.4 });
  const xiulanLetterMesh = createCluePaper(mats, 0.32, 0.38);
  xiulanLetterMesh.position.set(-0.46, 14.89, -27.85);
  xiulanLetterMesh.rotation.y = -0.14;
  f404.add(xiulanLetterMesh);
  tagInteract(xiulanLetterMesh, 'doc_xiulan_letter');

  // Ch.5: Special 陰籍-style Resident Roster listing 101..404 with 404 — 林佑安
  const yinRosterMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0.02 });
  const yinRosterMesh = addBox(f404, 0.26, 0.032, 0.34, 0.02, 14.896, -27.72, yinRosterMat, { uvTile: 0 });
  yinRosterMesh.rotation.y = 0.08;
  tagInteract(yinRosterMesh, 'doc_yin_roster');

  const phone404Group = createRotaryPhone(mats, 0x4e1916);
  phone404Group.position.set(0.46, 14.88, -27.88);
  f404.add(phone404Group);
  tagInteract(phone404Group, 'phone_404_final');

  const fixSanctum = createFluorescentFixture(mats, {
    x: 0,
    y: 17.36,
    z: -27.4,
    color: 0xe8d0bc,
    anomalyColor: 0xcc3e35,
    intensity: 12.2,
    distance: 16,
    zone: 'floor_404',
    flickerBias: 0.4,
    castShadow: true,
  });
  f404.add(fixSanctum.group);
  fixtures.push(fixSanctum);

  // =========================================================================
  // WATER TOWER INFINITE LOOP STAIRWELL (East of 4F Stair Hall, via WT door)
  // Entry at Y=3.6 splits into continuous UP (3.6->5.0->6.4) & DOWN (3.6->2.2->0.8)
  // =========================================================================
  const wtGroup = new THREE.Group();
  wtGroup.name = 'WaterTower_InfiniteStairwell';
  root.add(wtGroup);

  const wtFixtures: FluorescentFixture[] = [];
  const wtAnomalyPropsUp: THREE.Group[] = [];
  const wtAnomalyPropsDown: THREE.Group[] = [];
  const wtNoticeMeshes: THREE.Mesh[] = [];

  // Entry hall (x: 4.15..6.58, z: 1.95..4.55, y=3.6, ceiling at 6.55 clear of rooftop)
  addBox(wtGroup, 2.65, 0.14, 2.75, 5.38, 3.53, 3.25, mats.concrete, { uvTile: 1.9 });
  addBox(wtGroup, 2.65, 0.14, 2.75, 5.38, 6.55, 3.25, mats.ceiling, { uvTile: 1.9 });
  // Entry dividing spine walls (east wall separates entry from UP/DOWN exit landings)
  addDadoWall(wtGroup, 0.2, 8.6, 2.8, 6.59, 0.6, 3.25, mats, 0.24);
  // Outer walls framing UP branch (south, z: 4.5..11.2)
  addDadoWall(wtGroup, 0.2, 5.6, 6.8, 4.42, 3.6, 7.9, mats, 0.26);
  addDadoWall(wtGroup, 0.2, 9.0, 6.8, 8.95, 0.4, 7.9, mats, 0.24);
  addDadoWall(wtGroup, 4.65, 5.6, 0.2, 6.7, 3.6, 11.28, mats, 0.26);
  addBox(wtGroup, 0.16, 5.0, 4.6, 6.59, 5.8, 6.75, mats.plaster, { uvTile: 1.9 }); // UP spine divider
  // Ceiling above UP mid-landing & upper run (x>=6.65 clear of Rooftop)
  addBox(wtGroup, 4.75, 0.18, 2.4, 6.7, 8.65, 10.1, mats.ceiling, { uvTile: 2.0 });
  addBox(wtGroup, 2.45, 0.18, 7.0, 7.82, 9.15, 5.5, mats.ceiling, { uvTile: 2.0 });
  addBox(wtGroup, 2.35, 0.18, 4.6, 5.45, 7.0, 6.75, mats.ceiling, { uvTile: 2.0 });

  // Outer walls framing DOWN branch (north, z: -4.7..2.0)
  addDadoWall(wtGroup, 0.2, 5.8, 6.8, 4.42, 0.6, -1.35, mats, 0.26);
  addDadoWall(wtGroup, 0.2, 9.0, 6.8, 8.95, 0.4, -1.35, mats, 0.24);
  addDadoWall(wtGroup, 4.65, 5.8, 0.2, 6.7, 0.6, -4.72, mats, 0.26);
  addBox(wtGroup, 0.16, 4.8, 4.6, 6.59, 2.8, -0.25, mats.plaster, { uvTile: 1.9 }); // DOWN spine divider
  // Ceiling above DOWN mid-landing, lower run (y=5.2 for full headroom!), and exit landing (y=3.65 above fixture)
  addBox(wtGroup, 4.75, 0.18, 2.4, 6.7, 5.2, -3.55, mats.ceiling, { uvTile: 2.0 });
  addBox(wtGroup, 2.45, 0.18, 4.8, 7.82, 5.2, -0.1, mats.ceiling, { uvTile: 2.0 });
  addBox(wtGroup, 2.45, 0.18, 2.65, 7.82, 3.65, 3.28, mats.ceiling, { uvTile: 2.0 });
  addBox(wtGroup, 2.35, 0.18, 4.6, 5.45, 6.5, -0.25, mats.ceiling, { uvTile: 2.0 });

  // UP stair flights (3.6 -> 5.0 -> 6.4)
  addStairRun(wtGroup, 5.5, 1.92, 4.5, 9.0, 3.6, 5.0, 10, mats);
  addBox(wtGroup, 4.5, 0.18, 2.3, 6.7, 4.91, 10.1, mats.concrete, { uvTile: 1.9 });
  addStairRun(wtGroup, 7.75, 1.92, 9.0, 4.5, 5.0, 6.4, 10, mats);
  // Top Exit Landing U (y=6.4) + framed dark threshold recess behind exit door
  const wtDarkMat = new THREE.MeshBasicMaterial({ color: 0x05080a });
  addBox(wtGroup, 2.4, 0.18, 2.75, 7.8, 6.31, 3.25, mats.concrete, { uvTile: 1.9 });
  addDadoWall(wtGroup, 0.62, 2.85, 0.2, 6.91, 6.4, 1.95, mats);
  addDadoWall(wtGroup, 0.62, 2.85, 0.2, 8.69, 6.4, 1.95, mats);
  addBox(wtGroup, 1.24, 0.72, 0.2, 7.8, 8.89, 1.95, mats.plaster, { uvTile: 1.8 });
  addBox(wtGroup, 1.38, 2.45, 0.08, 7.8, 7.62, 1.84, wtDarkMat, { uvTile: 0 });
  const doorWtExitUp = createApartmentDoor(mats, '4F', { maxWidth: 1.22 });
  doorWtExitUp.group.rotation.y = -Math.PI / 2; // faces +Z toward ascending player
  doorWtExitUp.group.position.set(7.8, 6.4, 2.08);
  wtGroup.add(doorWtExitUp.group);
  tagInteract(doorWtExitUp.group, 'wt_exit_up');
  doors.push({ door: doorWtExitUp, interactId: 'wt_exit_up' });

  // DOWN stair flights (3.6 -> 2.2 -> 0.8)
  addStairRun(wtGroup, 5.5, 1.92, 2.0, -2.5, 3.6, 2.2, 10, mats);
  addBox(wtGroup, 4.5, 0.18, 2.3, 6.7, 2.11, -3.55, mats.concrete, { uvTile: 1.9 });
  addStairRun(wtGroup, 7.75, 1.92, -2.5, 2.0, 2.2, 0.8, 10, mats);
  // Bottom Exit Landing D (y=0.8) + framed dark threshold recess behind exit door
  addBox(wtGroup, 2.4, 0.18, 2.75, 7.8, 0.71, 3.25, mats.concrete, { uvTile: 1.9 });
  addDadoWall(wtGroup, 0.62, 2.85, 0.2, 6.91, 0.8, 4.55, mats);
  addDadoWall(wtGroup, 0.62, 2.85, 0.2, 8.69, 0.8, 4.55, mats);
  addBox(wtGroup, 1.24, 0.72, 0.2, 7.8, 3.29, 4.55, mats.plaster, { uvTile: 1.8 });
  addBox(wtGroup, 1.38, 2.45, 0.08, 7.8, 2.02, 4.66, wtDarkMat, { uvTile: 0 });
  const doorWtExitDown = createApartmentDoor(mats, '4F', { maxWidth: 1.22 });
  doorWtExitDown.group.rotation.y = Math.PI / 2; // faces -Z toward descending player
  doorWtExitDown.group.position.set(7.8, 0.8, 4.42);
  wtGroup.add(doorWtExitDown.group);
  tagInteract(doorWtExitDown.group, 'wt_exit_down');
  doors.push({ door: doorWtExitDown, interactId: 'wt_exit_down' });

  // Dynamic Notice Boards on UP and DOWN mid-landings (updated with detailTextures.wtNoticeMap!)
  const wtNoticeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c8c1ad'),
    roughness: 0.96,
    metalness: 0.0,
  });
  const wtNoticeUp = addBox(wtGroup, 1.15, 0.8, 0.05, 6.6, 6.65, 11.12, wtNoticeMat, { uvTile: 0 });
  wtNoticeMeshes.push(wtNoticeUp);
  const wtNoticeDown = addBox(wtGroup, 1.15, 0.8, 0.05, 6.6, 3.85, -4.56, wtNoticeMat, { uvTile: 0 });
  wtNoticeMeshes.push(wtNoticeDown);

  // Barred dark iron windows on UP & DOWN mid-landings
  const wtWinUp = createIronWindowGrille(mats, 1.35, 1.0);
  wtWinUp.position.set(8.82, 6.55, 10.1);
  wtWinUp.rotation.y = -Math.PI / 2;
  wtGroup.add(wtWinUp);
  windowGrilles.push(wtWinUp);
  const wtWinDown = createIronWindowGrille(mats, 1.35, 1.0);
  wtWinDown.position.set(8.82, 3.75, -3.55);
  wtWinDown.rotation.y = -Math.PI / 2;
  wtGroup.add(wtWinDown);
  windowGrilles.push(wtWinDown);

  // Fluorescent fixtures inside Water Tower stairwell (flicker intensifies per loop!)
  for (const [fx, fy, fz, fi, fb] of [
    [5.4, 6.46, 3.25, 7.6, 0.72],
    [6.7, 8.5, 10.1, 7.2, 0.82],
    [7.8, 9.0, 3.25, 6.6, 0.85],
    [6.7, 5.05, -3.55, 6.8, 0.82],
    [7.8, 3.5, 3.25, 6.4, 0.85],
  ]) {
    const wf = createFluorescentFixture(mats, {
      x: fx,
      y: fy,
      z: fz,
      rotY: Math.PI / 2,
      color: 0x99d2d8,
      anomalyColor: 0xc8433b,
      intensity: fi,
      distance: 13,
      zone: 'stair',
      flickerBias: fb,
    });
    wtGroup.add(wf.group);
    fixtures.push(wf);
    wtFixtures.push(wf);
  }

  // Strange unfamiliar objects that subtly manifest on mid-landings across infinite loops
  const makeWtProps = (py: number, pz: number, targetArr: THREE.Group[]) => {
    const pStool = createRedStool(mats);
    pStool.position.set(5.1, py, pz);
    pStool.rotation.z = Math.PI * 0.46;
    pStool.visible = false;
    wtGroup.add(pStool);
    redStools.push(pStool);
    targetArr.push(pStool);

    const pPhone = createRotaryPhone(mats, 0x3b1816);
    pPhone.position.set(7.9, py, pz + (pz > 0 ? 0.45 : -0.45));
    pPhone.visible = false;
    wtGroup.add(pPhone);
    targetArr.push(pPhone);

    const pCandleGroup = new THREE.Group();
    pCandleGroup.position.set(6.7, py, pz);
    const candleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.24, 10), mats.paperClue);
    candleBody.position.y = 0.12;
    pCandleGroup.add(candleBody);
    const cGlow = new THREE.PointLight(0xd99242, 1.4, 3.6, 2);
    cGlow.position.y = 0.34;
    pCandleGroup.add(cGlow);
    pCandleGroup.visible = false;
    wtGroup.add(pCandleGroup);
    targetArr.push(pCandleGroup);
  };
  makeWtProps(5.0, 10.2, wtAnomalyPropsUp);
  makeWtProps(2.2, -3.55, wtAnomalyPropsDown);

  const resident = new MysteriousResident(mats);
  root.add(resident.group);

  // Rich grounded 1980s-1990s Taiwanese apartment environmental dressing
  const envRefs: EnvDressingRefs = {
    meterBoxes: [],
    hydrantGroup: new THREE.Group(),
    shoeCabinets: [],
    wallSwitches: [],
  };
  const detailTextures = populateApartmentDressing(
    root,
    mats,
    hangingCurtains,
    maxAnisotropy,
    deskLamps,
    envRefs,
  );

  // Bind dynamic notice board & new story/shrine canvas textures
  for (const nm of wtNoticeMeshes) {
    (nm.material as THREE.MeshStandardMaterial).map = detailTextures.wtNoticeMap;
    (nm.material as THREE.MeshStandardMaterial).needsUpdate = true;
  }
  (puduNoticeMesh.material as THREE.MeshStandardMaterial).map = detailTextures.puduNoticeMap;
  (puduNoticeMesh.material as THREE.MeshStandardMaterial).needsUpdate = true;
  (shrineTabletMesh.material as THREE.MeshStandardMaterial).map = detailTextures.tablet404Map;
  (shrineTabletMesh.material as THREE.MeshStandardMaterial).needsUpdate = true;
  (puduPhotoMesh.material as THREE.MeshStandardMaterial).map = detailTextures.puduPhotoMap;
  (puduPhotoMesh.material as THREE.MeshStandardMaterial).needsUpdate = true;
  (talismanDeco.material as THREE.MeshStandardMaterial).map = detailTextures.talismanMap;
  (talismanDeco.material as THREE.MeshStandardMaterial).needsUpdate = true;
  (talismanMesh.material as THREE.MeshStandardMaterial).map = detailTextures.talismanBackMap;
  (talismanMesh.material as THREE.MeshStandardMaterial).needsUpdate = true;
  (yinRosterMesh.material as THREE.MeshStandardMaterial).map = detailTextures.yinRosterMap;
  (yinRosterMesh.material as THREE.MeshStandardMaterial).needsUpdate = true;

  return {
    root,
    detailTextures,
    fixtures,
    interactMeshes,
    resident,
    caretakerGroup,
    rosterBoardMesh,
    mailbox402Pivot: mb.door402Pivot,
    mailbox404Pivot: mb.door404Pivot,
    letter404Mesh: mb.letter404Mesh,
    key402Mesh: mb.key402Mesh,
    door401,
    door402,
    door403,
    door404WallBlank,
    door404Manifest,
    doorRooftop,
    door1FHall,
    door2FHall,
    door3FHall,
    door4FHall,
    doorWaterTower,
    wtPadlockMesh,
    doorWtExitUp,
    doorWtExitDown,
    waterTowerKeyMesh,
    wtFixtures,
    wtAnomalyPropsUp,
    wtAnomalyPropsDown,
    wtNoticeMeshes,
    wardrobeDoorPivot,
    anomalyChair,
    fanHeadPivot: fan.headPivot,
    fanBladePivot: fan.bladePivot,
    tvGlowLight: tv.glowLight,
    clockMesh,
    diaryMesh,
    oldPhotoMesh,
    cassetteMesh,
    oldRosterGrandmaMesh,
    tornRecordMesh,
    warningLetterMesh,
    puduNoticeMesh,
    dijizhuGroup,
    rooftopKeyMesh,
    phone402Group,
    breakerLeverPivot: breaker.leverPivot,
    breakerIndicatorMat: breaker.indicatorMat,
    caretakerNoteMesh,
    key404Mesh,
    shrineTabletMesh,
    puduPhotoMesh,
    rooftopTapeMesh,
    talismanMesh,
    yinRosterMesh,
    xiulanLetterMesh,
    phone404Group,
    shutterMesh,
    beaconMeshes,
    rainPoints,
    hangingCurtains,
    redStools,
    waterTowers,
    tvGroup: tv.group,
    tvScreenMesh: tv.screen,
    fanGroup: fan.group,
    bicycleGroup: bike,
    deskLamps,
    doors,
    mailboxGroup: mb.group,
    windowGrilles,
    meterBoxes: envRefs.meterBoxes,
    hydrantGroup: envRefs.hydrantGroup,
    shoeCabinets: envRefs.shoeCabinets,
    wallSwitches: envRefs.wallSwitches,
  };
}
