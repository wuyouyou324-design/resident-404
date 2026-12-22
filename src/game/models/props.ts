import * as THREE from 'three';
import type { MaterialLibrary } from '../materials';

export interface FluorescentFixture {
  group: THREE.Group;
  tubeMat: THREE.MeshStandardMaterial;
  light: THREE.PointLight;
  baseIntensity: number;
  zone: 'lobby' | 'stair' | 'corridor' | 'room_402' | 'rooftop' | 'floor_404';
  flickerBias: number; // 0 calm, 1 nervous
  currentFactor: number;
  targetColor: THREE.Color;
  anomalyColor: THREE.Color;
  phaseOffset: number;
}

/** Composite T8 dual fluorescent ceiling fixture (real 3D housing, end caps, glass tubes) */
export function createFluorescentFixture(
  mats: MaterialLibrary,
  opts: {
    x: number;
    y: number;
    z: number;
    rotY?: number;
    color?: number;
    anomalyColor?: number;
    intensity?: number;
    distance?: number;
    zone: FluorescentFixture['zone'];
    flickerBias?: number;
    phaseOffset?: number;
    castShadow?: boolean;
  },
): FluorescentFixture {
  const group = new THREE.Group();
  group.position.set(opts.x, opts.y, opts.z);
  group.rotation.y = opts.rotY ?? 0;

  // Metal reflector channel
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 1.32), mats.rustIronDark);
  housing.position.y = -0.025;
  group.add(housing);

  // End caps
  for (const sz of [-0.64, 0.64]) {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.085, 0.04), mats.blackPlastic);
    cap.position.set(0, -0.06, sz);
    group.add(cap);
  }

  // Emissive twin tubes
  const col = new THREE.Color(opts.color ?? 0xd8ead9);
  const anomCol = new THREE.Color(opts.anomalyColor ?? 0xd86258);
  const tubeMat = new THREE.MeshStandardMaterial({
    color: 0xe6ece4,
    emissive: col.clone(),
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.05,
  });

  const tubeGeo = new THREE.CylinderGeometry(0.019, 0.019, 1.24, 10);
  tubeGeo.rotateX(Math.PI / 2);
  for (const tx of [-0.048, 0.048]) {
    const tube = new THREE.Mesh(tubeGeo, tubeMat);
    tube.position.set(tx, -0.082, 0);
    group.add(tube);
  }

  const baseIntensity = opts.intensity ?? 4.2;
  const light = new THREE.PointLight(col, baseIntensity, opts.distance ?? 11, 2);
  light.position.set(0, -0.26, 0);
  if (opts.castShadow) {
    light.castShadow = true;
    light.shadow.mapSize.set(512, 512);
    light.shadow.bias = -0.002;
  }
  group.add(light);

  return {
    group,
    tubeMat,
    light,
    baseIntensity,
    zone: opts.zone,
    flickerBias: opts.flickerBias ?? 0.25,
    currentFactor: 1,
    targetColor: col,
    anomalyColor: anomCol,
    phaseOffset: opts.phaseOffset ?? Math.random() * 100,
  };
}

/** Composite 1980s Taiwanese aluminum mailbox bank (12 slots + slightly ajar 404 door) */
export function createMailboxBank(mats: MaterialLibrary): {
  group: THREE.Group;
  door404Pivot: THREE.Group;
  door402Pivot: THREE.Group;
  letter404Mesh: THREE.Mesh;
  key402Mesh: THREE.Group;
} {
  const group = new THREE.Group();

  // Outer steel frame
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.28, 2.48), mats.rustIronDark);
  cabinet.position.set(0.16, 1.38, 0);
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  group.add(cabinet);

  // Numbered aluminum front plate
  const front = new THREE.Mesh(new THREE.PlaneGeometry(2.38, 1.18), mats.mailboxFront);
  front.rotation.y = Math.PI / 2;
  front.position.set(0.325, 1.38, 0);
  group.add(front);

  // Mounting legs down to terrazzo floor
  for (const lz of [-1.06, 1.06]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.08), mats.rustIron);
    leg.position.set(0.16, 0.37, lz);
    group.add(leg);
  }

  // Metal trim ledge
  const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 2.54), mats.chrome);
  ledge.position.set(0.19, 0.74, 0);
  group.add(ledge);

  // Interactive Mailbox 402 hinged flap (with spare key inside)
  const door402Pivot = new THREE.Group();
  door402Pivot.position.set(0.33, 1.0, 0.02);
  const door402 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.32, 0.54), mats.chrome);
  door402.position.set(0, 0, 0.27);
  door402Pivot.add(door402);
  group.add(door402Pivot);

  const key402Mesh = createBrassKeyMesh(mats);
  key402Mesh.position.set(0.29, 0.92, 0.28);
  group.add(key402Mesh);

  // Interactive Mailbox 404 hinged rusted flap (with faded envelope)
  const door404Pivot = new THREE.Group();
  door404Pivot.position.set(0.33, 1.0, -1.16);
  const door404 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.32, 0.54), mats.rustIron);
  door404.position.set(0, 0, 0.27);
  door404Pivot.add(door404);
  group.add(door404Pivot);

  const letter404Mesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.015, 0.26), mats.paperClue);
  letter404Mesh.position.set(0.28, 0.91, -0.88);
  letter404Mesh.rotation.y = 0.22;
  group.add(letter404Mesh);

  return { group, door404Pivot, door402Pivot, letter404Mesh, key402Mesh };
}

/** Small detailed brass key prop */
export function createBrassKeyMesh(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 8, 16), mats.brass);
  bow.rotation.x = Math.PI / 2;
  bow.position.x = -0.04;
  g.add(bow);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.007, 0.014), mats.brass);
  blade.position.x = 0.015;
  g.add(blade);
  const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.007, 0.022), mats.brass);
  tooth.position.set(0.042, 0, 0.012);
  g.add(tooth);
  return g;
}

/** Classic Taiwanese red plastic stool (紅塑膠圓凳) */
export function createRedStool(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.175, 0.036, 18), mats.redPlastic);
  seat.position.y = 0.45;
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);

  // Center hole ring detail
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.04, 10), mats.blackPlastic);
  hole.position.y = 0.452;
  g.add(hole);

  // 4 splayed legs + stretcher ring
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.013, 0.46, 8), mats.redPlastic);
    leg.position.set(Math.cos(a) * 0.125, 0.225, Math.sin(a) * 0.125);
    leg.rotation.z = Math.cos(a) * 0.14;
    leg.rotation.x = -Math.sin(a) * 0.14;
    leg.castShadow = true;
    g.add(leg);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.012, 8, 16), mats.redPlastic);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.16;
  g.add(ring);

  return g;
}

/** Vintage Taiwanese apartment door assembly (iron frame, leaf, lockset, doorplate) */
export function createApartmentDoor(
  mats: MaterialLibrary,
  unitNumber: string,
  opts?: {
    hasCouplet?: boolean;
    anomalousPlate?: boolean;
    isIron?: boolean;
    maxWidth?: number;
  },
): {
  group: THREE.Group;
  hinge: THREE.Group;
  plateMat: THREE.MeshStandardMaterial;
  plateMesh: THREE.Mesh;
  coupletMesh: THREE.Mesh | null;
  width: number;
  setDoorplate: (num: string, anomalous: boolean) => void;
} {
  const width = opts?.maxWidth ?? 1.05;
  const height = 2.15;
  const group = new THREE.Group();

  // Outer doorframe jambs
  const jambLeft = new THREE.Mesh(new THREE.BoxGeometry(0.14, height + 0.08, 0.11), mats.rustIronDark);
  jambLeft.position.set(0, (height + 0.08) / 2, -width / 2 - 0.03);
  group.add(jambLeft);
  const jambRight = jambLeft.clone();
  jambRight.position.z = width / 2 + 0.03;
  group.add(jambRight);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, width + 0.18), mats.rustIronDark);
  lintel.position.set(0, height + 0.06, 0);
  group.add(lintel);

  // Hinged door leaf
  const hinge = new THREE.Group();
  hinge.position.set(0, 0, -width / 2);

  const leafMat = opts?.isIron === false ? mats.wood : mats.rustIron;
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.065, height, width), leafMat);
  leaf.position.set(0, height / 2, width / 2);
  leaf.castShadow = true;
  leaf.receiveShadow = true;
  hinge.add(leaf);

  // Raised iron grille bars on top half (classic double-door feel)
  for (let i = -2; i <= 2; i++) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.56, 6), mats.rustIronDark);
    bar.position.set(0.04, 1.56, width / 2 + i * 0.13);
    hinge.add(bar);
  }
  const peephole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.085, 8), mats.brass);
  peephole.rotation.z = Math.PI / 2;
  peephole.position.set(0.01, 1.52, width / 2);
  hinge.add(peephole);

  // Brass doorknob & deadbolt lockset
  const handle = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), mats.brass);
  handle.position.set(0.075, 0.98, width - 0.14);
  hinge.add(handle);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 8), mats.brass);
  neck.rotation.z = Math.PI / 2;
  neck.position.set(0.035, 0.98, width - 0.14);
  hinge.add(neck);

  // Optional red spring couplet diamond (春聯 福) mounted on lower stamped panel center
  let coupletMesh: THREE.Mesh | null = null;
  if (opts?.hasCouplet) {
    coupletMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), mats.couplet);
    coupletMesh.rotation.set(Math.PI / 4, Math.PI / 2, 0);
    coupletMesh.position.set(0.052, 0.92, width / 2);
    hinge.add(coupletMesh);
  }

  group.add(hinge);

  // Enamel doorplate mounted above door
  const plateMat = mats.createDoorplateMat(unitNumber, !!opts?.anomalousPlate);
  const plateMesh = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.15, 0.3), plateMat);
  plateMesh.position.set(0.082, height + 0.22, 0);
  group.add(plateMesh);

  const setDoorplate = (num: string, anomalous: boolean) => {
    const newMat = mats.createDoorplateMat(num, anomalous);
    plateMat.map = newMat.map;
    plateMat.emissive.copy(newMat.emissive);
    plateMat.emissiveIntensity = newMat.emissiveIntensity;
    plateMat.needsUpdate = true;
  };

  return { group, hinge, plateMat, plateMesh, coupletMesh, width, setDoorplate };
}

/** Vintage Taiwanese Rotary Telephone (轉盤電話) */
export function createRotaryPhone(mats: MaterialLibrary, colorHex = 0x2a241f): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.34,
    metalness: 0.16,
  });

  // Base body
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.085, 0.24), bodyMat);
  base.position.y = 0.042;
  base.castShadow = true;
  g.add(base);

  const slope = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.085, 0.18), bodyMat);
  slope.position.set(0, 0.105, -0.02);
  slope.rotation.x = 0.28;
  g.add(slope);

  // Rotary dial ring
  const dialBack = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.058, 0.014, 18), mats.paperClue);
  dialBack.position.set(0, 0.115, 0.075);
  dialBack.rotation.x = 0.65;
  g.add(dialBack);

  const dialPlate = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.008, 6, 18), mats.chrome);
  dialPlate.position.set(0, 0.125, 0.082);
  dialPlate.rotation.x = -Math.PI / 2 + 0.65;
  g.add(dialPlate);

  // Cradle forks + handset
  for (const sx of [-0.06, 0.06]) {
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.05, 0.03), mats.brass);
    fork.position.set(sx, 0.155, -0.06);
    g.add(fork);
  }
  const handsetBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.23, 10), bodyMat);
  handsetBar.rotation.z = Math.PI / 2;
  handsetBar.position.set(0, 0.18, -0.06);
  g.add(handsetBar);
  for (const ex of [-0.11, 0.11]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.028, 0.042, 12), bodyMat);
    cup.position.set(ex, 0.165, -0.06);
    g.add(cup);
  }

  return g;
}

/** 1980s CRT Television on wooden cabinet stand */
export function createCrtTv(mats: MaterialLibrary): {
  group: THREE.Group;
  screen: THREE.Mesh;
  glowLight: THREE.PointLight;
} {
  const group = new THREE.Group();

  // Low wooden stand
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.56, 0.48), mats.wood);
  stand.position.y = 0.28;
  stand.castShadow = true;
  stand.receiveShadow = true;
  group.add(stand);

  // TV wooden shell
  const shell = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.58, 0.46), mats.woodLight);
  shell.position.set(0, 0.85, 0);
  shell.castShadow = true;
  group.add(shell);

  // Dark bezel
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.48, 0.06), mats.blackPlastic);
  bezel.position.set(-0.04, 0.85, 0.22);
  group.add(bezel);

  // Curved glass CRT screen
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.41), mats.crtScreenMat);
  screen.position.set(-0.04, 0.85, 0.255);
  group.add(screen);

  // Tuning knobs & speaker grill
  for (const ky of [0.95, 0.82]) {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.035, 10), mats.chrome);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(0.28, ky, 0.245);
    group.add(knob);
  }

  // Rabbit-ear V antenna
  for (const dir of [-1, 1]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.52, 6), mats.chrome);
    rod.position.set(dir * 0.14, 1.35, -0.05);
    rod.rotation.z = dir * -0.45;
    group.add(rod);
  }

  const glowLight = new THREE.PointLight(0xaad5c8, 0, 5.5, 2);
  glowLight.position.set(0, 0.85, 0.65);
  group.add(glowLight);

  return { group, screen, glowLight };
}

/** Standing electric oscillating fan (老式立扇) */
export function createStandingFan(mats: MaterialLibrary): {
  group: THREE.Group;
  headPivot: THREE.Group;
  bladePivot: THREE.Group;
} {
  const group = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.06, 16), mats.rustIron);
  base.position.y = 0.03;
  base.castShadow = true;
  group.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 1.02, 10), mats.chrome);
  pole.position.y = 0.54;
  group.add(pole);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.06, 0);

  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.16, 12), mats.rustIronDark);
  motor.rotation.x = Math.PI / 2;
  motor.position.z = -0.06;
  headPivot.add(motor);

  const cage = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.012, 8, 22), mats.chrome);
  cage.position.z = 0.08;
  headPivot.add(cage);

  const bladePivot = new THREE.Group();
  bladePivot.position.z = 0.08;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 10), mats.chrome);
  hub.rotation.x = Math.PI / 2;
  bladePivot.add(hub);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x3b6e66, roughness: 0.45, metalness: 0.1 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.18, 0.01), bladeMat);
    b.position.set(Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0);
    b.rotation.z = a - Math.PI / 2;
    b.rotation.y = 0.28;
    bladePivot.add(b);
  }
  headPivot.add(bladePivot);
  group.add(headPivot);

  return { group, headPivot, bladePivot };
}

/** Iconic Taiwanese rooftop stainless steel water tower (白鐵水塔) */
export function createWaterTower(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();

  // Welded angle-iron tripod/quad stand
  const legGeo = new THREE.BoxGeometry(0.075, 1.05, 0.075);
  for (const [lx, lz] of [
    [-0.68, -0.68],
    [0.68, -0.68],
    [-0.68, 0.68],
    [0.68, 0.68],
  ]) {
    const leg = new THREE.Mesh(legGeo, mats.rustIronDark);
    leg.position.set(lx, 0.525, lz);
    leg.castShadow = true;
    g.add(leg);
  }
  // Cross braces
  for (const y of [0.35, 0.96]) {
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.055, 0.055), mats.rustIronDark);
    b1.position.set(0, y, 0.68);
    g.add(b1);
    const b2 = b1.clone();
    b2.position.z = -0.68;
    g.add(b2);
    const b3 = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 1.48), mats.rustIronDark);
    b3.position.set(0.68, y, 0);
    g.add(b3);
    const b4 = b3.clone();
    b4.position.x = -0.68;
    g.add(b4);
  }

  // Stainless steel cylindrical tank
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 2.15, 24), mats.waterTower);
  tank.position.y = 2.08;
  tank.castShadow = true;
  tank.receiveShadow = true;
  g.add(tank);

  // Conical lid
  const lid = new THREE.Mesh(new THREE.ConeGeometry(0.98, 0.36, 24), mats.waterTower);
  lid.position.y = 3.33;
  lid.castShadow = true;
  g.add(lid);

  // PVC overflow / riser pipe running down
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.8, 10), mats.pvcPipe);
  pipe.position.set(0.98, 1.4, 0.1);
  g.add(pipe);
  const elbow = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.42, 10), mats.pvcPipe);
  elbow.rotation.z = Math.PI / 2;
  elbow.position.set(0.84, 2.75, 0.1);
  g.add(elbow);

  // Side ladder rungs
  for (let i = 0; i < 6; i++) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.42, 6), mats.rustIron);
    rung.rotation.z = Math.PI / 2;
    rung.position.set(0, 0.5 + i * 0.42, 0.98);
    g.add(rung);
  }

  return g;
}

/** Old rusted bicycle leaning against lobby wall */
export function createOldBicycle(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const wheelGeo = new THREE.TorusGeometry(0.32, 0.025, 8, 22);
  for (const wz of [-0.52, 0.52]) {
    const w = new THREE.Mesh(wheelGeo, mats.blackPlastic);
    w.rotation.y = Math.PI / 2;
    w.position.set(0, 0.34, wz);
    w.castShadow = true;
    g.add(w);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.01, 6, 18), mats.chrome);
    rim.rotation.y = Math.PI / 2;
    rim.position.set(0, 0.34, wz);
    g.add(rim);
  }
  const frame = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.92, 6), mats.rustIron);
  frame.rotation.x = Math.PI / 2 - 0.15;
  frame.position.set(0, 0.66, 0);
  g.add(frame);
  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.68, 6), mats.rustIron);
  fork.position.set(0, 0.64, 0.46);
  fork.rotation.x = -0.22;
  g.add(fork);
  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.46, 8), mats.chrome);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 0.96, 0.38);
  g.add(handlebar);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.24), mats.blackPlastic);
  seat.position.set(0, 0.88, -0.22);
  g.add(seat);
  const basket = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.24), mats.rustIronDark);
  basket.position.set(0, 0.82, 0.56);
  g.add(basket);
  return g;
}

/** Electrical Breaker Switch Box (總電源開關箱) */
export function createBreakerBox(mats: MaterialLibrary): {
  group: THREE.Group;
  leverPivot: THREE.Group;
  indicatorMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.16), mats.rustIron);
  box.position.y = 0.31;
  box.castShadow = true;
  group.add(box);

  const leverPivot = new THREE.Group();
  leverPivot.position.set(0.26, 0.36, 0);
  const lever = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.04), mats.redPlastic);
  lever.position.set(0, 0.09, 0.06);
  lever.rotation.x = -0.4;
  leverPivot.add(lever);
  group.add(leverPivot);

  const indicatorMat = new THREE.MeshStandardMaterial({
    color: 0x38d874,
    emissive: 0x26b05c,
    emissiveIntensity: 1.8,
  });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), indicatorMat);
  bulb.position.set(-0.08, 0.5, 0.085);
  group.add(bulb);

  return { group, leverPivot, indicatorMat };
}

/** Classic Taiwanese iron window grille (鐵窗) */
export function createIronWindowGrille(
  mats: MaterialLibrary,
  width: number,
  height: number,
): THREE.Group {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mats.glassBarred);
  g.add(glass);

  const frameThick = 0.055;
  const top = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, frameThick, 0.12), mats.rustIronDark);
  top.position.y = height / 2;
  g.add(top);
  const bot = top.clone();
  bot.position.y = -height / 2;
  g.add(bot);

  const cols = Math.max(3, Math.floor(width / 0.18));
  for (let i = 0; i <= cols; i++) {
    const x = -width / 2 + (i / cols) * width;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.02, height, 0.025), mats.rustIron);
    bar.position.set(x, 0, 0.05);
    g.add(bar);
  }
  const rows = Math.max(2, Math.floor(height / 0.34));
  for (let i = 1; i < rows; i++) {
    const y = -height / 2 + (i / rows) * height;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(width, 0.02, 0.025), mats.rustIron);
    rail.position.set(0, y, 0.05);
    g.add(rail);
  }
  return g;
}

/** Helper to mount a readable interactive paper clue onto a surface */
export function createCluePaper(mats: MaterialLibrary, width = 0.24, depth = 0.32): THREE.Mesh {
  const paper = new THREE.Mesh(new THREE.BoxGeometry(width, 0.012, depth), mats.paperClue);
  paper.castShadow = false;
  paper.receiveShadow = true;
  return paper;
}

/** Vintage 1990s cassette tape prop with twin reels & cream label */
export function createCassetteTapeMesh(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.022, 0.095), mats.cassetteMat);
  body.position.y = 0.011;
  body.castShadow = true;
  g.add(body);
  const label = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.004, 0.055), mats.paperClue);
  label.position.set(0, 0.023, -0.005);
  g.add(label);
  for (const rx of [-0.032, 0.032]) {
    const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.006, 12), mats.brass);
    reel.position.set(rx, 0.024, 0.005);
    g.add(reel);
  }
  return g;
}

/** Old Taiwanese apartment caretaker Chen (陳伯) standing quietly behind 1F desk */
export function createCaretakerChen(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  // Legs / trousers
  for (const lx of [-0.11, 0.11]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.068, 0.78, 10), mats.blackPlastic);
    leg.position.set(lx, 0.39, 0);
    leg.castShadow = true;
    g.add(leg);
  }
  // Uniform shirt torso (slightly hunched aged posture)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.19, 0.68, 12), mats.caretakerUniform);
  torso.position.set(0, 1.08, 0.02);
  torso.rotation.x = 0.06;
  torso.castShadow = true;
  g.add(torso);
  // Arms resting near waist
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.56, 8), mats.caretakerUniform);
    arm.position.set(sx * 0.24, 1.02, 0.06);
    arm.rotation.z = sx * -0.18;
    arm.rotation.x = -0.35;
    g.add(arm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), mats.skinTone);
    hand.position.set(sx * 0.22, 0.78, 0.18);
    g.add(hand);
  }
  // Neck & head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.068, 0.1, 10), mats.skinTone);
  neck.position.set(0, 1.44, 0.04);
  g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 14), mats.skinTone);
  head.scale.set(0.92, 1.08, 0.96);
  head.position.set(0, 1.58, 0.05);
  g.add(head);
  // Graying hair cap
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.128, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
    mats.pvcPipe,
  );
  hair.position.set(0, 1.61, 0.04);
  g.add(hair);
  // Simple glasses bar
  const glasses = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.02), mats.rustIronDark);
  glasses.position.set(0, 1.58, 0.16);
  g.add(glasses);
  return g;
}

