import * as THREE from 'three';
import { createDetailTextures, type DetailTextureSet } from '../detailTextures';
import type { MaterialLibrary } from '../materials';

function addBox(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = false,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addDecal(
  parent: THREE.Group,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
  mat: THREE.Material,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** Multi-part vintage Taiwanese green banker's desk lamp */
function createDeskLamp(mats: MaterialLibrary, greenMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.035, 14), mats.brass);
  base.position.y = 0.017;
  g.add(base);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.34, 8), mats.brass);
  stem.position.y = 0.18;
  g.add(stem);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.135, 0.14, 14, 1, true), greenMat);
  shade.position.set(0.05, 0.34, 0);
  shade.rotation.z = -0.35;
  g.add(shade);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.032, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe4ad }),
  );
  bulb.position.set(0.06, 0.29, 0);
  g.add(bulb);
  return g;
}

/** Classic Taiwanese red/silver floral thermos flask (老式保溫熱水瓶) */
function createThermos(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.28, 12), mats.redPlastic);
  body.position.y = 0.14;
  body.castShadow = true;
  g.add(body);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.04, 12), mats.chrome);
  collar.position.y = 0.295;
  g.add(collar);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.05, 12), mats.redPlastic);
  cap.position.y = 0.335;
  g.add(cap);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 6, 12, Math.PI), mats.blackPlastic);
  handle.position.set(0.075, 0.17, 0);
  handle.rotation.z = -Math.PI / 2;
  g.add(handle);
  return g;
}

/** Vintage twin-cassette boombox / tape deck (雙卡匣錄音機) */
function createTapeDeck(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  addBox(g, 0.42, 0.17, 0.14, 0, 0.085, 0, mats.blackPlastic, true);
  // Twin speaker grilles
  for (const sx of [-0.145, 0.145]) {
    const spk = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.012, 16), mats.rustIronDark);
    spk.rotation.x = Math.PI / 2;
    spk.position.set(sx, 0.082, 0.072);
    g.add(spk);
  }
  // Center cassette bay
  addBox(g, 0.11, 0.075, 0.012, 0, 0.08, 0.07, mats.chrome);
  addBox(g, 0.075, 0.036, 0.016, 0, 0.08, 0.074, mats.paperClue);
  // Top control keys & carry handle
  for (let i = 0; i < 4; i++) {
    addBox(g, 0.018, 0.014, 0.025, -0.04 + i * 0.026, 0.175, 0.02, mats.chrome);
  }
  addBox(g, 0.26, 0.016, 0.018, 0, 0.205, -0.02, mats.rustIronDark);
  addBox(g, 0.016, 0.036, 0.018, -0.125, 0.188, -0.02, mats.rustIronDark);
  addBox(g, 0.016, 0.036, 0.018, 0.125, 0.188, -0.02, mats.rustIronDark);
  return g;
}

/** Cardboard moving box with folded flaps & packing tape */
function createCardboardBox(w: number, h: number, d: number, mat: THREE.Material, tapeMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  addBox(g, w, h, d, 0, h / 2, 0, mat, true);
  addBox(g, w + 0.008, 0.006, 0.055, 0, h + 0.002, 0, tapeMat);
  addBox(g, 0.055, h * 0.35, 0.055, 0, h * 0.82, d / 2 + 0.003, tapeMat);
  return g;
}

/** Stacked old newspaper bundle tied with twine */
function createNewspaperStack(mats: MaterialLibrary, npMat: THREE.Material, layers = 4): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < layers; i++) {
    const slab = addBox(g, 0.32, 0.042, 0.42, (i % 2) * 0.015, 0.021 + i * 0.044, 0, mats.paperClue, true);
    slab.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.06;
  }
  const top = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.4), npMat);
  top.rotation.x = -Math.PI / 2;
  top.position.set(0, layers * 0.044 + 0.004, 0);
  g.add(top);
  // Twine cross strap
  addBox(g, 0.335, layers * 0.045, 0.012, 0, (layers * 0.044) / 2, 0, mats.wood);
  return g;
}

/** Pair of iconic Taiwanese blue-white slippers (藍白拖) */
function createSlippers(blueMat: THREE.Material, whiteMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  for (const sx of [-0.08, 0.08]) {
    const shoe = new THREE.Group();
    shoe.position.set(sx, 0, sx > 0 ? 0.03 : -0.02);
    shoe.rotation.y = sx > 0 ? -0.14 : 0.1;
    addBox(shoe, 0.095, 0.018, 0.24, 0, 0.009, 0, whiteMat);
    addBox(shoe, 0.092, 0.014, 0.09, 0, 0.024, 0.02, blueMat);
    g.add(shoe);
  }
  return g;
}

/** Terracotta potted plant (with dried/aged leaves) */
function createPottedPlant(mats: MaterialLibrary, potMat: THREE.Material, leafMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.105, 0.24, 12), potMat);
  pot.position.y = 0.12;
  pot.castShadow = true;
  g.add(pot);
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.02, 10), mats.rustIronDark);
  soil.position.y = 0.235;
  g.add(soil);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.36 + (i % 2) * 0.12, 4), leafMat);
    blade.position.set(Math.cos(a) * 0.045, 0.38, Math.sin(a) * 0.045);
    blade.rotation.set(Math.sin(a) * 0.28, a, -Math.cos(a) * 0.28);
    g.add(blade);
  }
  return g;
}

/** Metal electric meter box mounted on corridor/lobby wall */
function createElectricMeterBox(mats: MaterialLibrary, meterMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  addBox(g, 0.26, 0.32, 0.12, 0, 0, 0, mats.rustIronDark, true);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.26), meterMat);
  face.position.set(0, 0, 0.064);
  g.add(face);
  // Conduit pipe going up
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.4, 8), mats.pvcPipe);
  pipe.position.set(0, 0.85, -0.02);
  g.add(pipe);
  return g;
}

/** Umbrella stand with 3 closed vintage umbrellas */
function createUmbrellaStand(mats: MaterialLibrary, darkClothMat: THREE.Material, navyMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.125, 0.52, 14, 1, true), mats.rustIron);
  drum.position.y = 0.26;
  drum.castShadow = true;
  g.add(drum);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.01, 6, 16), mats.chrome);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.52;
  g.add(rim);
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.02, 12), mats.rustIronDark);
  bot.position.y = 0.01;
  g.add(bot);
  const defs = [
    { x: -0.04, z: 0.02, rx: 0.16, rz: 0.12, m: darkClothMat },
    { x: 0.05, z: -0.02, rx: -0.14, rz: -0.15, m: navyMat },
    { x: 0.01, z: 0.05, rx: 0.08, rz: -0.1, m: mats.redPlastic },
  ];
  for (const d of defs) {
    const u = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.026, 0.82, 8), d.m);
    u.position.set(d.x, 0.42, d.z);
    u.rotation.set(d.rx, 0, d.rz);
    g.add(u);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.12, 6), mats.wood);
    tip.position.set(d.x + d.rz * -0.45, 0.82, d.z + d.rx * 0.45);
    tip.rotation.set(d.rx, 0, d.rz);
    g.add(tip);
  }
  return g;
}

/** Plastic bucket + wooden mop leaning against wall */
function createMopAndBucket(mats: MaterialLibrary, bucketMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.135, 0.3, 14), bucketMat);
  bucket.position.y = 0.15;
  bucket.castShadow = true;
  g.add(bucket);
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.15, 12), mats.wetConcrete);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.25;
  g.add(water);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.38, 8), mats.woodLight);
  stick.position.set(0.06, 0.72, -0.04);
  stick.rotation.set(-0.18, 0, -0.14);
  g.add(stick);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.1), mats.fabricBed);
  head.position.set(-0.02, 0.06, 0.08);
  g.add(head);
  return g;
}

/** Dual-head emergency exit battery light mounted on walls */
function createEmergencyLight(mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  addBox(g, 0.3, 0.14, 0.1, 0, 0, 0, mats.paperClue);
  for (const lx of [-0.11, 0.11]) {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.046, 0.08, 10), mats.blackPlastic);
    lamp.rotation.x = Math.PI / 2 + 0.3;
    lamp.position.set(lx, 0.1, 0.02);
    g.add(lamp);
  }
  const led = new THREE.Mesh(
    new THREE.SphereGeometry(0.01, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xd9382c }),
  );
  led.position.set(0, -0.02, 0.055);
  g.add(led);
  return g;
}

/** Rooftop AC outdoor condenser unit */
function createAcUnit(mats: MaterialLibrary, acMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  addBox(g, 0.86, 0.62, 0.36, 0, 0.31, 0, mats.concrete, true);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.58), acMat);
  face.position.set(0, 0.31, 0.184);
  g.add(face);
  // Dual rubber feet
  for (const fx of [-0.3, 0.3]) {
    addBox(g, 0.08, 0.05, 0.38, fx, 0.025, 0, mats.blackPlastic);
  }
  // Copper insulated pipe trailing to side
  const hose = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.8, 8), mats.pvcPipe);
  hose.position.set(0.46, 0.25, -0.1);
  hose.rotation.z = 0.25;
  g.add(hose);
  return g;
}

/** White prayer candle (melted wax cylinder) */
function createCandle(waxMat: THREE.Material, h = 0.16): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, h, 8), waxMat);
  body.position.y = h / 2;
  g.add(body);
  const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.018, 4), waxMat);
  wick.position.y = h + 0.008;
  g.add(wick);
  return g;
}

export interface EnvDressingRefs {
  meterBoxes: THREE.Group[];
  hydrantGroup: THREE.Group;
  shoeCabinets: THREE.Group[];
  wallSwitches: THREE.Group[];
}

/** Populate all 5 zones + stairwells with dense, authentic 1980s Taiwanese apartment details */
export function populateApartmentDressing(
  root: THREE.Group,
  mats: MaterialLibrary,
  hangingCurtains: THREE.Mesh[],
  maxAnisotropy: number,
  deskLamps?: THREE.Group[],
  envRefsOut?: EnvDressingRefs,
): DetailTextureSet {
  const dt = createDetailTextures(maxAnisotropy);
  const dress = new THREE.Group();
  dress.name = 'Anhe_EnvironmentDressing';
  root.add(dress);

  const meterBoxes: THREE.Group[] = [];
  const shoeCabinets: THREE.Group[] = [];
  const wallSwitches: THREE.Group[] = [];
  const hydrantGroup = new THREE.Group();

  const addWallSwitch = (parent: THREE.Group, x: number, y: number, z: number, rotY: number) => {
    const sw = new THREE.Group();
    sw.position.set(x, y, z);
    sw.rotation.y = rotY;
    // Clean minimal placeholder replaced by taiwan_wall_switch.glb
    addBox(sw, 0.085, 0.132, 0.02, 0, 0, 0.01, mats.paperClue);
    parent.add(sw);
    wallSwitches.push(sw);
  };

  // Shared detail materials (fully matte aged tint so paper/signs never glare white under lights)
  const matOpts = (map: THREE.Texture, extra?: THREE.MeshStandardMaterialParameters) =>
    new THREE.MeshStandardMaterial({
      map,
      color: new THREE.Color('#c2bcaa'),
      roughness: 1.0,
      metalness: 0.0,
      ...extra,
    });

  const mCardboard = new THREE.MeshStandardMaterial({ color: 0x8b6f4e, roughness: 0.96, metalness: 0 });
  const mTape = new THREE.MeshStandardMaterial({ color: 0xc2b285, roughness: 0.85, metalness: 0 });
  const mBluePlastic = new THREE.MeshStandardMaterial({ color: 0x2b5a8a, roughness: 0.58, metalness: 0.04 });
  const mYellowPlastic = new THREE.MeshStandardMaterial({ color: 0xb8962e, roughness: 0.62, metalness: 0.02 });
  const mGreenPlastic = new THREE.MeshStandardMaterial({ color: 0x2e5b46, roughness: 0.68, metalness: 0.02 });
  const mTerracotta = new THREE.MeshStandardMaterial({ color: 0x8a4d36, roughness: 0.95, metalness: 0 });
  const mDriedLeaf = new THREE.MeshStandardMaterial({ color: 0x52613b, roughness: 0.92, metalness: 0 });
  const mLampGreen = new THREE.MeshStandardMaterial({ color: 0x265942, roughness: 0.35, metalness: 0.12, side: THREE.DoubleSide });
  const mDarkCloth = new THREE.MeshStandardMaterial({ color: 0x24292b, roughness: 0.96, side: THREE.DoubleSide });
  const mNavyCloth = new THREE.MeshStandardMaterial({ color: 0x2b3648, roughness: 0.95, side: THREE.DoubleSide });
  const mWhiteWax = new THREE.MeshStandardMaterial({ color: 0xaba492, roughness: 0.9, metalness: 0 });
  const mGarbageBag = new THREE.MeshStandardMaterial({ color: 0x1a1c1c, roughness: 0.48, metalness: 0.08 });
  const mRedCord = new THREE.MeshStandardMaterial({ color: 0x8e1f1a, roughness: 0.86, metalness: 0 });

  const mFlyers = matOpts(dt.flyersMap, { transparent: true, polygonOffset: true, polygonOffsetFactor: -1 });
  const mWarning = matOpts(dt.warningNoteMap, { polygonOffset: true, polygonOffsetFactor: -1 });
  const mScroll = matOpts(dt.scrollArtMap, { color: 0xffffff });
  const mRug = matOpts(dt.rugPatternMap, { color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -1 });
  const mHydrant = matOpts(dt.hydrantMap, { color: 0xffffff });
  const mElectric = matOpts(dt.electricMeterMap, { color: 0xffffff });
  const mTalisman = matOpts(dt.talismanMap, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 });
  const mNewspaper = matOpts(dt.newspaperMap, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 });
  const mKeyBoard = matOpts(dt.keyBoardMap, { color: 0xffffff });
  const mGrime = new THREE.MeshStandardMaterial({
    map: dt.grimeDecalMap,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    roughness: 1.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const mCobweb = new THREE.MeshStandardMaterial({
    map: dt.cobwebMap,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    side: THREE.DoubleSide,
    roughness: 1.0,
  });
  const mAcVent = matOpts(dt.acVentMap, { color: 0xffffff, roughness: 0.74, metalness: 0.35 });
  const mSealCircle = new THREE.MeshStandardMaterial({
    map: dt.sealCircleMap,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    roughness: 0.96,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const mMatWelcome = matOpts(dt.matWelcomeMap, { color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -1 });
  const mFireSign = matOpts(dt.fireSignMap, { polygonOffset: true, polygonOffsetFactor: -1 });
  const mNoSmoke = matOpts(dt.noSmokingMap, { polygonOffset: true, polygonOffsetFactor: -1 });

  // =========================================================================
  // ZONE 1: 1F LOBBY DRESSING (Y = -7.2)
  // =========================================================================
  const z1 = new THREE.Group();
  z1.position.y = -7.2;
  dress.add(z1);

  // Welcome mat inside rolling shutter
  addDecal(z1, 1.85, 0.92, 0, 0.022, -4.55, -Math.PI / 2, 0, 0, mMatWelcome);

  // Umbrella stand near west shutter side
  const umbrellas = createUmbrellaStand(mats, mDarkCloth, mNavyCloth);
  umbrellas.position.set(-1.95, 0, -4.85);
  z1.add(umbrellas);

  // Fire extinguisher sign above existing red extinguisher (-3.8, 0.28, -4.4)
  addDecal(z1, 0.34, 0.5, -3.8, 1.38, -5.38, 0, 0, 0, mFireSign);

  // Red fire alarm bell & call box on north wall east of shutter
  addBox(z1, 0.2, 0.32, 0.06, 2.0, 1.5, -5.36, mats.redPlastic);
  const alarmBell = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 16), mats.redPlastic);
  alarmBell.rotation.x = Math.PI / 2;
  alarmBell.position.set(2.0, 1.85, -5.35);
  z1.add(alarmBell);

  // Dual-head emergency light over mailbox wall
  const em1 = createEmergencyLight(mats);
  em1.rotation.y = Math.PI / 2;
  em1.position.set(-4.35, 2.75, -0.25);
  z1.add(em1);

  // Bank of 3 old electric meters on West wall north of mailbox
  for (let i = 0; i < 3; i++) {
    const em = createElectricMeterBox(mats, mElectric);
    em.rotation.y = Math.PI / 2;
    em.position.set(-4.33, 1.8, -2.55 - i * 0.42);
    z1.add(em);
    meterBoxes.push(em);
  }
  // Wall switches near lobby entrance & caretaker desk
  addWallSwitch(z1, -4.39, 1.32, 1.55, Math.PI / 2);
  addWallSwitch(z1, 4.39, 1.32, 3.05, -Math.PI / 2);

  // Flyers collage near entrance & mailbox wall
  addDecal(z1, 1.05, 0.78, -4.38, 1.52, 2.25, 0, Math.PI / 2, 0, mFlyers);
  addDecal(z1, 0.85, 0.64, 4.38, 2.48, -0.95, 0, -Math.PI / 2, 0, mFlyers);

  // Caretaker's key rack board behind desk on East wall
  const keyRack = addBox(z1, 0.04, 0.56, 0.84, 4.37, 1.72, 1.9, mKeyBoard);
  keyRack.castShadow = true;

  // Clutter ON Caretaker Chen's wooden desk (top surface y = 0.82, center x=3.5, z=1.9)
  const chenLamp = createDeskLamp(mats, mLampGreen);
  chenLamp.position.set(3.28, 0.82, 1.48);
  chenLamp.rotation.y = -0.6;
  z1.add(chenLamp);
  deskLamps?.push(chenLamp);
  const chenThermos = createThermos(mats);
  chenThermos.position.set(3.62, 0.82, 1.38);
  z1.add(chenThermos);
  // Open ledger book
  addBox(z1, 0.34, 0.035, 0.44, 3.38, 0.838, 2.02, mats.paperClue);
  addBox(z1, 0.32, 0.015, 0.018, 3.38, 0.858, 2.02, mats.redPlastic);
  // Tea mug & biscuit tin
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.095, 10), mWhiteWax);
  mug.position.set(3.22, 0.868, 2.38);
  z1.add(mug);
  const tin = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.14, 12), mats.brass);
  tin.position.set(3.68, 0.89, 2.42);
  z1.add(tin);

  // Cardboard boxes & newspaper stack hugging West wall south corner
  const b1 = createCardboardBox(0.54, 0.42, 0.46, mCardboard, mTape);
  b1.position.set(-3.95, 0, 3.72);
  b1.rotation.y = 0.12;
  z1.add(b1);
  const b2 = createCardboardBox(0.42, 0.34, 0.38, mCardboard, mTape);
  b2.position.set(-3.92, 0.42, 3.74);
  b2.rotation.y = -0.25;
  z1.add(b2);
  const np1 = createNewspaperStack(mats, mNewspaper, 5);
  np1.position.set(-3.32, 0, 3.88);
  z1.add(np1);

  // Blue recycling bin + garbage bag near East wall south corner behind desk
  const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.58, 12), mBluePlastic);
  bin.position.set(3.98, 0.29, 3.45);
  bin.castShadow = true;
  z1.add(bin);
  const bag = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 1), mGarbageBag);
  bag.scale.set(1.0, 0.85, 1.0);
  bag.position.set(3.48, 0.18, 3.55);
  z1.add(bag);

  // Lobby exposed overhead conduits & drain pipes running across ceiling beams + steel clamps
  for (const px of [-3.6, -3.45, 3.65]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 9.6, 8), mats.pvcPipe);
    p.rotation.x = Math.PI / 2;
    p.position.set(px, 3.22, -0.5);
    z1.add(p);
    for (const cz of [-3.2, 0.2, 3.2]) {
      addBox(z1, 0.09, 0.08, 0.05, px, 3.22, cz, mats.rustIronDark);
    }
  }
  // 1F floor stencil sign mounted cleanly on solid wall beside Stairwell A entrance
  addDecal(z1, 0.56, 0.56, 1.22, 2.05, 4.38, 0, Math.PI, 0, matOpts(dt.floor1FMap));

  // Overhead hanging wayfinding board above Stairwell A entrance (1F -> 4F)
  const addHangingSign = (
    parent: THREE.Group,
    tex: THREE.CanvasTexture,
    x: number,
    y: number,
    z: number,
    ceilingY: number,
    size = 0.68,
  ) => {
    const signGroup = new THREE.Group();
    signGroup.position.set(x, y, z);
    const backing = new THREE.Mesh(
      new THREE.BoxGeometry(size + 0.06, size * 0.78 + 0.06, 0.05),
      mats.rustIronDark,
    );
    signGroup.add(backing);
    const faceMat = new THREE.MeshStandardMaterial({
      map: tex,
      color: new THREE.Color('#bfb8a6'),
      roughness: 0.92,
      metalness: 0.0,
      emissive: new THREE.Color(0xc4bcae),
      emissiveMap: tex,
      emissiveIntensity: 0.05,
    });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 0.78), faceMat);
    front.position.z = -0.028;
    front.rotation.y = Math.PI;
    signGroup.add(front);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 0.78), faceMat);
    back.position.z = 0.028;
    signGroup.add(back);
    const rodH = Math.max(0.12, ceilingY - (y + (size * 0.78 + 0.06) * 0.5));
    for (const rx of [-size * 0.34, size * 0.34]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, rodH, 6), mats.rustIronDark);
      rod.position.set(rx, (size * 0.78 + 0.06) * 0.5 + rodH * 0.5, 0);
      signGroup.add(rod);
    }
    parent.add(signGroup);
  };
  addHangingSign(z1, dt.floor2FMap, 2.95, 2.9, 4.38, 3.4, 0.76);

  // Corner grime & cobwebs in Lobby
  addDecal(z1, 1.5, 1.4, -4.38, 2.6, -4.4, 0, Math.PI / 2, 0, mGrime);
  addDecal(z1, 1.4, 1.2, 4.38, 0.9, -4.2, 0, -Math.PI / 2, 0, mGrime);
  addDecal(z1, 0.72, 0.72, -4.36, 3.1, -5.0, 0, Math.PI / 2, 0, mCobweb);
  addDecal(z1, 0.72, 0.72, 4.36, 3.1, 4.0, 0, -Math.PI / 2, 0, mCobweb);

  // =========================================================================
  // CONTINUOUS 4-STORY STAIRWELLS (1F -> 2F -> 3F -> 4F -> RF) DRESSING
  // =========================================================================
  const st = new THREE.Group();
  dress.add(st);

  // Accurate floor signs on every stairwell landing (1F=-7.2, 2F=-3.6, 3F=0, 4F=3.6, RF=7.2)
  addDecal(st, 0.68, 0.68, 2.95, -3.95, 12.06, 0, Math.PI, 0, matOpts(dt.floor2FMap));
  addDecal(st, 0.68, 0.68, -0.75, -3.95, 12.06, 0, Math.PI, 0, matOpts(dt.floorClosed23Map));
  addDecal(st, 0.64, 0.64, -1.76, -1.85, 3.65, 0, Math.PI / 2, 0, matOpts(dt.floor2FMap));

  addDecal(st, 0.68, 0.68, 2.95, -0.35, 12.06, 0, Math.PI, 0, matOpts(dt.floor3FMap));
  addDecal(st, 0.64, 0.64, -1.76, 1.75, 3.65, 0, Math.PI / 2, 0, matOpts(dt.floor3FMap));

  addDecal(st, 0.68, 0.68, 2.95, 3.25, 12.06, 0, Math.PI, 0, matOpts(dt.floor4FMap));
  addDecal(st, 0.64, 0.64, -1.73, 5.2, 3.65, 0, Math.PI / 2, 0, matOpts(dt.floor4FMap));
  addDecal(st, 0.68, 0.68, 2.95, 6.85, 12.06, 0, Math.PI, 0, matOpts(dt.floorRFMap));

  // 4F Stair Hall directional signs (corridor <- 401-403, RF stairwell overhead, WT door east)
  addDecal(st, 0.72, 0.72, 2.45, 5.35, 2.02, 0, 0, 0, matOpts(dt.corridorGuideMap));
  addDecal(st, 0.56, 0.56, 3.92, 5.95, 2.48, 0, -Math.PI / 2, 0, matOpts(dt.floorWTMap));
  addHangingSign(st, dt.floorRFMap, 2.65, 6.08, 4.38, 6.5, 0.66);

  // No-smoking / Lights-off warning plates across stairwell landings
  addDecal(st, 0.64, 0.32, 4.05, -3.75, 10.6, 0, -Math.PI / 2, 0, mNoSmoke);
  addDecal(st, 0.64, 0.32, 4.05, -0.15, 10.6, 0, -Math.PI / 2, 0, mNoSmoke);
  addDecal(st, 0.64, 0.32, 4.05, 3.45, 10.6, 0, -Math.PI / 2, 0, mNoSmoke);
  addDecal(st, 0.64, 0.32, -1.76, 6.95, 10.6, 0, Math.PI / 2, 0, mNoSmoke);

  // Round convex security safety mirrors at Mid-Landings
  for (const my of [-3.35, 0.25, 3.85]) {
    const mirrorRim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 8, 24), mats.redPlastic);
    mirrorRim.position.set(3.85, my, 11.78);
    mirrorRim.rotation.y = -Math.PI * 0.75;
    st.add(mirrorRim);
    const mirrorGlass = new THREE.Mesh(
      new THREE.SphereGeometry(0.27, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.25),
      new THREE.MeshStandardMaterial({ color: 0x9aa4a0, roughness: 0.14, metalness: 0.9 }),
    );
    mirrorGlass.position.set(3.98, my, 11.9);
    mirrorGlass.rotation.set(Math.PI * 0.5, 0, Math.PI * 0.75);
    st.add(mirrorGlass);
  }

  // Mop & yellow bucket tucked neatly on Mid-Landing 1/2 & 3/4, boxes on 4/RF
  const mop12 = createMopAndBucket(mats, mYellowPlastic);
  mop12.position.set(-1.35, -5.4, 11.45);
  st.add(mop12);
  const mop34 = createMopAndBucket(mats, mYellowPlastic);
  mop34.position.set(-1.35, 1.8, 11.45);
  st.add(mop34);
  const stBox23 = createCardboardBox(0.46, 0.34, 0.4, mCardboard, mTape);
  stBox23.position.set(3.2, -1.8, 11.35);
  stBox23.rotation.y = 0.22;
  st.add(stBox23);
  const stBox = createCardboardBox(0.48, 0.36, 0.42, mCardboard, mTape);
  stBox.position.set(3.25, 5.4, 11.35);
  stBox.rotation.y = -0.3;
  st.add(stBox);

  // Stairwell grime patches & electric junction boxes
  for (const [gx, gy, gz, ry] of [
    [4.04, -5.8, 8.2, -Math.PI / 2],
    [4.04, -2.2, 7.6, -Math.PI / 2],
    [4.04, 1.4, 8.2, -Math.PI / 2],
    [4.04, 5.1, 7.6, -Math.PI / 2],
    [-1.76, -4.0, 8.4, Math.PI / 2],
    [-1.76, -0.4, 8.0, Math.PI / 2],
    [-1.76, 3.2, 8.4, Math.PI / 2],
    [-1.76, 6.8, 8.2, Math.PI / 2],
  ]) {
    addDecal(st, 1.6, 1.5, gx, gy, gz, 0, ry, 0, mGrime);
  }
  for (const ey of [-2.95, 0.65, 4.25]) {
    const emStair = createEmergencyLight(mats);
    emStair.rotation.y = Math.PI;
    emStair.position.set(-0.35, ey, 12.02);
    st.add(emStair);
  }

  // =========================================================================
  // ZONE 2: 4F NARROW CORRIDOR DRESSING (Y = 3.6)
  // =========================================================================
  const z2 = new THREE.Group();
  dress.add(z2);

  // Door mats & shoes in front of 401, 402, 403
  addDecal(z2, 0.48, 0.84, -1.46, 3.622, -1.0, -Math.PI / 2, 0, 0, mMatWelcome);
  const slip401 = createSlippers(mBluePlastic, mWhiteWax);
  slip401.position.set(-1.42, 3.6, -0.35);
  slip401.rotation.y = Math.PI / 2;
  z2.add(slip401);

  // Low wooden louvered shoe cabinet outside 401 (replaced by taiwan_shoe_cabinet.glb)
  const shoeCab401 = new THREE.Group();
  shoeCab401.position.set(-1.58, 3.6, 0.15);
  shoeCab401.rotation.y = Math.PI / 2;
  addBox(shoeCab401, 0.78, 0.72, 0.28, 0, 0.36, 0, mats.wood, true);
  z2.add(shoeCab401);
  shoeCabinets.push(shoeCab401);
  const plant401 = createPottedPlant(mats, mTerracotta, mDriedLeaf);
  plant401.scale.setScalar(0.85);
  plant401.position.set(-1.55, 4.32, 0.15);
  z2.add(plant401);

  // 402 door mat & blue laundry basket neatly by frame
  addDecal(z2, 0.44, 0.82, -1.46, 3.622, -5.2, -Math.PI / 2, 0, 0, mRug);
  const basket402 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.28, 10), mBluePlastic);
  basket402.position.set(-1.5, 3.74, -4.35);
  z2.add(basket402);

  // 403 clutter: garbage bag, newspaper stack, bamboo broom
  const bag403 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 1), mGarbageBag);
  bag403.scale.set(0.95, 0.82, 1.05);
  bag403.position.set(-1.48, 3.76, -9.55);
  z2.add(bag403);
  const np403 = createNewspaperStack(mats, mNewspaper, 3);
  np403.position.set(-1.46, 3.6, -7.65);
  z2.add(np403);
  const broom = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 1.32, 6), mats.woodLight);
  broom.position.set(-1.62, 4.24, -7.95);
  broom.rotation.z = -0.14;
  z2.add(broom);

  // Red Fire Hydrant Cabinet embedded on East corridor wall (replaced by taiwan_hydrant_cabinet.glb)
  hydrantGroup.position.set(0.68, 4.55, -5.85);
  hydrantGroup.rotation.y = -Math.PI / 2;
  const hydrant = addBox(hydrantGroup, 0.62, 0.92, 0.14, 0, 0, 0, mHydrant, true);
  hydrant.castShadow = true;
  z2.add(hydrantGroup);

  // 3 electric meters lined up on East corridor wall
  for (let i = 0; i < 3; i++) {
    const em = createElectricMeterBox(mats, mElectric);
    em.rotation.y = -Math.PI / 2;
    em.position.set(0.7, 5.2, -3.5 - i * 0.42);
    z2.add(em);
    meterBoxes.push(em);
  }

  // Retro bakelite light switches & outlets beside 401/402/403 doorways & corridor east wall
  addWallSwitch(z2, -1.75, 4.86, -1.85, Math.PI / 2);
  addWallSwitch(z2, -1.75, 4.86, -6.05, Math.PI / 2);
  addWallSwitch(z2, -1.75, 4.86, -7.75, Math.PI / 2);
  addWallSwitch(z2, 0.74, 4.86, 1.35, -Math.PI / 2);

  // Creepy handwritten warning note near far end (404 wall!)
  addDecal(z2, 0.42, 0.52, 0.72, 5.15, -9.15, 0, -Math.PI / 2, 0, mWarning);
  addDecal(z2, 0.88, 0.66, 0.72, 5.1, 0.55, 0, -Math.PI / 2, 0, mFlyers);

  // Overhead bundled pipes & dark cables running entire 4F corridor ceiling + saddle clamps
  for (const [px, py, r] of [
    [0.52, 6.32, 0.025],
    [0.42, 6.26, 0.018],
    [-1.58, 6.28, 0.022],
  ]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 14.4, 8), mats.pvcPipe);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(px, py, -3.1);
    z2.add(pipe);
    for (const cz of [0.2, -3.0, -6.5, -9.2]) {
      addBox(z2, 0.06, 0.06, 0.04, px, py + 0.03, cz, mats.rustIronDark);
    }
  }
  const emCorr = createEmergencyLight(mats);
  emCorr.rotation.y = -Math.PI / 2;
  emCorr.position.set(0.72, 6.1, -6.9);
  z2.add(emCorr);

  // Corridor grime & water stains near blank 404 wall
  addDecal(z2, 1.8, 1.7, -0.5, 4.9, -10.38, 0, 0, 0, mGrime);
  addDecal(z2, 1.4, 1.4, -1.72, 6.0, -3.0, 0, Math.PI / 2, 0, mGrime);
  addDecal(z2, 0.65, 0.65, 0.7, 6.25, -10.1, 0, -Math.PI / 2, 0, mCobweb);

  // =========================================================================
  // ZONE 3: GRANDMOTHER'S ROOM 402 DRESSING (Y = 3.6)
  // =========================================================================
  const z3 = new THREE.Group();
  dress.add(z3);

  // Large vintage woven rug on wooden floor to eliminate bare floor feel
  addDecal(z3, 2.75, 2.05, -4.65, 3.624, -5.05, -Math.PI / 2, 0, 0, mRug);

  // Vintage twin-cassette boombox on desk next to Grandmother's cassette clue!
  const deck = createTapeDeck(mats);
  deck.position.set(-7.3, 4.365, -4.82);
  deck.rotation.y = Math.PI / 2 - 0.14;
  z3.add(deck);

  // Teacup & brass pen holder on desk
  const penCup = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.1, 10), mats.brass);
  penCup.position.set(-7.22, 4.415, -4.22);
  z3.add(penCup);
  const deskCup = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.08, 10), mWhiteWax);
  deskCup.position.set(-6.75, 4.405, -3.96);
  z3.add(deskCup);

  // Wooden low desk stool tucked under desk
  addBox(z3, 0.34, 0.04, 0.34, -6.32, 4.04, -4.75, mats.woodLight, true);
  for (const [sx, sz] of [
    [-0.12, -0.12],
    [0.12, -0.12],
    [-0.12, 0.12],
    [0.12, 0.12],
  ]) {
    addBox(z3, 0.04, 0.44, 0.04, -6.32 + sx, 3.82, -4.75 + sz, mats.wood);
  }

  // Landscape scroll painting hanging on South wall above bed
  addDecal(z3, 0.72, 1.42, -5.85, 5.42, -2.28, 0, Math.PI, 0, mScroll);

  // Slippers beside Grandmother's bed & old suitcase peeking out
  const slip402 = createSlippers(mGreenPlastic, mWhiteWax);
  slip402.position.set(-5.78, 3.6, -3.65);
  slip402.rotation.y = 0.4;
  z3.add(slip402);
  addBox(z3, 0.56, 0.18, 0.38, -6.75, 3.69, -3.42, mCardboard, true);

  // Medicine bottle & small bedside thermos on small stool beside bed
  const nightBox = createCardboardBox(0.36, 0.38, 0.34, mats.wood, mats.woodLight);
  nightBox.position.set(-5.25, 3.6, -2.55);
  z3.add(nightBox);
  const bedThermos = createThermos(mats);
  bedThermos.scale.setScalar(0.82);
  bedThermos.position.set(-5.22, 3.98, -2.55);
  z3.add(bedThermos);
  const pillBottle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.08, 10), mWhiteWax);
  pillBottle.position.set(-5.34, 4.02, -2.62);
  z3.add(pillBottle);

  // Window curtains flanking iron grille window on West wall (-7.7, 5.25, -5.2)
  const curtainMat = new THREE.MeshStandardMaterial({
    color: 0xc2baa0,
    roughness: 0.96,
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
  });
  for (const cz of [-6.25, -4.15]) {
    const c = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 1.75), curtainMat);
    c.rotation.y = Math.PI / 2;
    c.position.set(-7.62, 5.18, cz);
    z3.add(c);
    hangingCurtains.push(c);
  }
  const winPlant = createPottedPlant(mats, mTerracotta, mDriedLeaf);
  winPlant.scale.setScalar(0.65);
  winPlant.position.set(-7.58, 4.6, -5.2);
  z3.add(winPlant);

  // Stack of VHS tapes beside CRT TV & green plastic trash can
  for (let i = 0; i < 4; i++) {
    const vhs = addBox(z3, 0.22, 0.036, 0.13, -3.95, 3.62 + i * 0.038, -7.75, mats.blackPlastic);
    vhs.rotation.y = (i % 2) * 0.22;
  }
  const trash = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.115, 0.34, 12), mGreenPlastic);
  trash.position.set(-6.1, 3.77, -7.85);
  z3.add(trash);

  // Stacked cardboard moving boxes (Lin You-an just moved in to sort Grandma's things!)
  const mv1 = createCardboardBox(0.54, 0.42, 0.46, mCardboard, mTape);
  mv1.position.set(-3.15, 3.6, -2.75);
  mv1.rotation.y = -0.18;
  z3.add(mv1);
  const mv2 = createCardboardBox(0.42, 0.32, 0.38, mCardboard, mTape);
  mv2.position.set(-3.18, 4.02, -2.78);
  mv2.rotation.y = 0.26;
  z3.add(mv2);
  const mv3 = createCardboardBox(0.48, 0.38, 0.42, mCardboard, mTape);
  mv3.position.set(-3.72, 3.6, -2.68);
  mv3.rotation.y = 0.08;
  z3.add(mv3);

  // Wall switch inside Room 402 beside the doorway
  addWallSwitch(z3, -1.97, 4.86, -4.35, -Math.PI / 2);

  // Room grime patches
  addDecal(z3, 1.4, 1.3, -7.72, 4.5, -7.0, 0, Math.PI / 2, 0, mGrime);
  addDecal(z3, 0.65, 0.65, -7.72, 6.25, -8.0, 0, Math.PI / 2, 0, mCobweb);

  // =========================================================================
  // ZONE 4: ROOFTOP & WATER TOWERS DRESSING (Y = 7.2)
  // =========================================================================
  const z4 = new THREE.Group();
  dress.add(z4);

  // Connected PVC header piping linking both water towers with red iron gate valves
  const headerPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 4.2, 10), mats.pvcPipe);
  headerPipe.rotation.z = Math.PI / 2;
  headerPipe.position.set(-3.8, 7.62, -6.3);
  z4.add(headerPipe);
  for (const vx of [-4.4, -3.2]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.015, 6, 12), mats.redPlastic);
    wheel.position.set(vx, 7.82, -6.22);
    z4.add(wheel);
  }

  // Row of 3 vintage AC outdoor condenser units along East parapet
  for (let i = 0; i < 3; i++) {
    const ac = createAcUnit(mats, mAcVent);
    ac.rotation.y = -Math.PI / 2;
    ac.position.set(5.45, 7.2, -5.8 + i * 1.45);
    z4.add(ac);
  }

  // Rooftop laundry rack + swaying faded towels/shirts in the rain breeze!
  const poleA = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.05, 8), mats.rustIron);
  poleA.position.set(2.4, 8.22, -7.8);
  z4.add(poleA);
  const poleB = poleA.clone();
  poleB.position.set(5.1, 8.22, -7.8);
  z4.add(poleB);
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 2.75, 6), mats.chrome);
  line.rotation.z = Math.PI / 2;
  line.position.set(3.75, 9.15, -7.8);
  z4.add(line);
  const clothDefs = [
    { x: 2.95, w: 0.45, h: 0.92, m: mDarkCloth },
    { x: 3.68, w: 0.52, h: 0.78, m: mats.fabricBed },
    { x: 4.45, w: 0.42, h: 0.85, m: mNavyCloth },
  ];
  for (const cd of clothDefs) {
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(cd.w, cd.h), cd.m);
    cloth.position.set(cd.x, 9.15 - cd.h / 2, -7.8);
    z4.add(cloth);
    hangingCurtains.push(cloth);
  }

  // Old fishbone TV antenna mast clamped to North parapet
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 3.8, 8), mats.chrome);
  mast.position.set(-7.6, 10.2, -9.4);
  z4.add(mast);
  for (let i = 0; i < 4; i++) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.35 - i * 0.2, 6), mats.chrome);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(-7.6, 11.4 + i * 0.22, -9.4);
    z4.add(bar);
  }

  // Blue water drums, potted plants & loose concrete bricks near West parapet
  for (const [bx, bz] of [
    [-7.1, -1.2],
    [-7.25, -0.45],
    [-6.65, -0.8],
  ]) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.25, 0.82, 12), mBluePlastic);
    drum.position.set(bx, 7.61, bz);
    drum.castShadow = true;
    z4.add(drum);
  }
  for (const [px, pz, s] of [
    [-7.4, 2.2, 1.1],
    [-6.9, 2.9, 0.85],
    [4.4, -0.2, 1.0],
    [5.2, 0.4, 0.9],
  ]) {
    const pl = createPottedPlant(mats, mTerracotta, mDriedLeaf);
    pl.scale.setScalar(s);
    pl.position.set(px, 7.2, pz);
    z4.add(pl);
  }
  // Stacked spare bricks
  for (let i = 0; i < 6; i++) {
    addBox(z4, 0.24, 0.08, 0.12, 1.9 + (i % 2) * 0.26, 7.24 + Math.floor(i / 2) * 0.082, -8.8, mTerracotta);
  }

  // =========================================================================
  // ZONE 5: NONEXISTENT FLOOR 404 CORRIDOR & SEALING SANCTUM (Y = 14.0)
  // =========================================================================
  const z5 = new THREE.Group();
  dress.add(z5);

  // Floor 404 eerie wall sign right beside return door
  addDecal(z5, 0.65, 0.65, -1.2, 15.85, 3.38, 0, Math.PI, 0, matOpts(dt.floor404Map));

  // Dozens of Daoist sealing talismans plastered along walls & hanging across corridor!
  const talPos: [number, number, number, number][] = [
    [-2.11, 15.45, -2.2, Math.PI / 2],
    [-2.11, 15.65, -2.55, Math.PI / 2],
    [-2.11, 15.35, -7.1, Math.PI / 2],
    [2.11, 15.5, -3.4, -Math.PI / 2],
    [2.11, 15.42, -8.3, -Math.PI / 2],
    [2.11, 15.58, -13.2, -Math.PI / 2],
    [-2.11, 15.5, -12.0, Math.PI / 2],
    [-2.11, 15.42, -16.9, Math.PI / 2],
    [2.11, 15.6, -18.1, -Math.PI / 2],
  ];
  for (const [tx, ty, tz, ry] of talPos) {
    addDecal(z5, 0.2, 0.58, tx, ty, tz, 0, ry, ((tx + tz) % 3 - 1) * 0.08, mTalisman);
  }

  // Hanging red strings & swaying talismans from ceiling of Floor 404 corridor
  for (const hz of [-4.4, -10.8, -16.2]) {
    for (const hx of [-0.75, 0.0, 0.72]) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1.35, 4), mRedCord);
      cord.position.set(hx, 16.75, hz);
      z5.add(cord);
      const tal = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.46), mTalisman);
      tal.position.set(hx, 15.9, hz);
      z5.add(tal);
      hangingCurtains.push(tal);
    }
  }

  // Scattered yellowed 1998 newspapers & grime across wet Floor 404 corridor
  for (let i = 0; i < 8; i++) {
    const pz = -1.8 - i * 2.3;
    const px = ((i % 2 === 0 ? -1 : 1) * (0.45 + (i % 3) * 0.3));
    addDecal(z5, 0.34, 0.44, px, 14.034, pz, -Math.PI / 2, (i * 0.9) % Math.PI, 0, mNewspaper);
  }
  addDecal(z5, 2.2, 2.0, -2.11, 15.6, -9.8, 0, Math.PI / 2, 0, mGrime);
  addDecal(z5, 2.2, 2.0, 2.11, 15.6, -14.8, 0, -Math.PI / 2, 0, mGrime);

  // INNER SANCTUM 404 (Z: -21.3..-30.7, X: -5.5..5.5, Y=14.0) — Grandmother's Sealing Altar!
  // Chalk & vermilion sealing circle drawn in front of altar table
  addDecal(z5, 4.6, 4.6, 0, 14.032, -25.2, -Math.PI / 2, 0, 0, mSealCircle);

  // Incense censer & 3 dark red incense sticks on altar table (y=14.88, z=-27.9)
  const censer = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.14, 14), mats.brass);
  censer.position.set(-0.04, 14.95, -27.72);
  z5.add(censer);
  for (const ix of [-0.03, 0, 0.03]) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.24, 5), mRedCord);
    stick.position.set(-0.04 + ix, 15.1, -27.72);
    stick.rotation.z = ix * 2.2;
    z5.add(stick);
  }

  // Ring of 10 melted white candles around the sealing circle and altar
  const candlePts: [number, number, number][] = [
    [-0.82, 14.88, -27.78],
    [0.82, 14.88, -27.78],
    [-1.6, 14.0, -24.1],
    [-2.0, 14.0, -25.8],
    [1.6, 14.0, -24.1],
    [2.0, 14.0, -25.8],
    [-1.2, 14.0, -27.0],
    [1.2, 14.0, -27.0],
    [0, 14.0, -23.1],
    [-0.6, 14.0, -23.3],
  ];
  candlePts.forEach(([cx, cy, cz], idx) => {
    const c = createCandle(mWhiteWax, 0.11 + (idx % 3) * 0.055);
    c.position.set(cx, cy, cz);
    z5.add(c);
  });

  // Back wall investigation collage (old 1998 photos, newspapers, talismans & red threads!)
  addDecal(z5, 1.35, 1.02, -1.8, 16.0, -30.56, 0, 0, 0, mats.oldPhoto1998);
  addDecal(z5, 1.15, 1.5, 0, 16.1, -30.56, 0, 0, 0, mNewspaper);
  addDecal(z5, 1.05, 0.85, 1.75, 15.9, -30.56, 0, 0, 0, mWarning);
  for (let i = -3; i <= 3; i++) {
    addDecal(z5, 0.24, 0.68, i * 0.92, 16.95, -30.54, 0, 0, (i % 2) * 0.09, mTalisman);
  }
  // Diagonal red string connecting evidence wall to ceiling
  for (const sx of [-2.4, 2.4]) {
    const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 4.4, 4), mRedCord);
    thread.position.set(sx * 0.45, 16.6, -28.6);
    thread.rotation.set(0.65, 0, sx > 0 ? 0.55 : -0.55);
    z5.add(thread);
  }

  // Tall rusted metal archive filing cabinets & stacked boxes flanking Sanctum walls
  for (const [fx, fz] of [
    [-4.95, -24.5],
    [-4.95, -25.4],
    [4.95, -24.5],
    [4.95, -25.4],
  ]) {
    addBox(z5, 0.65, 1.75, 0.72, fx, 14.875, fz, mats.rustIronDark, true);
    for (let d = 0; d < 4; d++) {
      addBox(z5, 0.03, 0.34, 0.58, fx + (fx < 0 ? 0.33 : -0.33), 14.28 + d * 0.4, fz, mats.rustIron);
    }
  }
  const sBox1 = createCardboardBox(0.58, 0.46, 0.48, mCardboard, mTape);
  sBox1.position.set(-4.3, 14.0, -29.2);
  sBox1.rotation.y = 0.28;
  z5.add(sBox1);
  const sBox2 = createCardboardBox(0.54, 0.42, 0.44, mCardboard, mTape);
  sBox2.position.set(4.2, 14.0, -29.0);
  sBox2.rotation.y = -0.35;
  z5.add(sBox2);

  // Grime patches in sanctum corners
  addDecal(z5, 2.5, 2.2, -5.36, 15.8, -28.0, 0, Math.PI / 2, 0, mGrime);
  addDecal(z5, 2.5, 2.2, 5.36, 15.8, -28.0, 0, -Math.PI / 2, 0, mGrime);

  if (envRefsOut) {
    envRefsOut.meterBoxes.push(...meterBoxes);
    envRefsOut.hydrantGroup = hydrantGroup;
    envRefsOut.shoeCabinets.push(...shoeCabinets);
    envRefsOut.wallSwitches.push(...wallSwitches);
  }

  return dt;
}
