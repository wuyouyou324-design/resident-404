import * as THREE from 'three';
import { createDoorplateTexture, type ProceduralTextureSet } from './textures';

export interface MaterialLibrary {
  greenTile: THREE.MeshStandardMaterial;
  beigeTile: THREE.MeshStandardMaterial;
  plaster: THREE.MeshStandardMaterial;
  plasterAnomaly: THREE.MeshStandardMaterial;
  ceiling: THREE.MeshStandardMaterial;
  terrazzo: THREE.MeshStandardMaterial;
  stairTread: THREE.MeshStandardMaterial;
  stairRiser: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  wetConcrete: THREE.MeshStandardMaterial;
  rustIron: THREE.MeshStandardMaterial;
  rustIronDark: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  woodLight: THREE.MeshStandardMaterial;
  woodFloor: THREE.MeshStandardMaterial;
  corrugated: THREE.MeshStandardMaterial;
  waterTower: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  redPlastic: THREE.MeshStandardMaterial;
  pvcPipe: THREE.MeshStandardMaterial;
  blackPlastic: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  fabricBed: THREE.MeshStandardMaterial;
  fabricBlanket: THREE.MeshStandardMaterial;
  caretakerUniform: THREE.MeshStandardMaterial;
  skinTone: THREE.MeshStandardMaterial;
  mailboxFront: THREE.MeshStandardMaterial;
  noticeBoard: THREE.MeshStandardMaterial;
  rosterBoard: THREE.MeshStandardMaterial;
  oldPhoto1998: THREE.MeshStandardMaterial;
  exitSign: THREE.MeshStandardMaterial;
  couplet: THREE.MeshStandardMaterial;
  calendar: THREE.MeshStandardMaterial;
  clockMat: THREE.MeshStandardMaterial;
  crtScreenMat: THREE.MeshStandardMaterial;
  paperClue: THREE.MeshStandardMaterial;
  cassetteMat: THREE.MeshStandardMaterial;
  shutterSteel: THREE.MeshStandardMaterial;
  glassBarred: THREE.MeshStandardMaterial;
  skylineWall: THREE.MeshStandardMaterial;
  residentBody: THREE.MeshStandardMaterial;
  residentMask: THREE.MeshStandardMaterial;
  createDoorplateMat: (num: string, anomalous: boolean) => THREE.MeshStandardMaterial;
  dispose: () => void;
}

const PBR_CACHE_VER = 'v=2';

export function createMaterialLibrary(
  tex: ProceduralTextureSet,
  maxAnisotropy: number,
): MaterialLibrary {
  const created: THREE.Material[] = [];
  const createdTex: THREE.Texture[] = [];
  const loader = new THREE.TextureLoader();
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  const track = <T extends THREE.Material>(m: T): T => {
    created.push(m);
    return m;
  };

  const loadPbrTex = (name: string, suffix: 'albedo' | 'rough' | 'normal' | 'ao', isSrgb: boolean) => {
    const t = loader.load(`/textures/pbr/${name}_${suffix}.png?${PBR_CACHE_VER}`);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = isSrgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = aniso;
    createdTex.push(t);
    return t;
  };

  const loadPbrSet = (name: string) => ({
    map: loadPbrTex(name, 'albedo', true),
    roughnessMap: loadPbrTex(name, 'rough', false),
    normalMap: loadPbrTex(name, 'normal', false),
    aoMap: loadPbrTex(name, 'ao', false),
  });

  const pbrGreenTile = loadPbrSet('green_tile');
  const pbrBeigeTile = loadPbrSet('beige_tile');
  const pbrPlaster = loadPbrSet('plaster');
  const pbrTerrazzo = loadPbrSet('terrazzo');
  const pbrStairTread = loadPbrSet('stair_tread');
  const pbrConcrete = loadPbrSet('concrete');
  const pbrWoodFloor = loadPbrSet('wood_floor');
  const pbrWoodDark = loadPbrSet('wood_dark');
  const pbrRustIron = loadPbrSet('rust_iron');
  const pbrCorrugated = loadPbrSet('corrugated_tin');

  const lib: MaterialLibrary = {
    greenTile: track(
      new THREE.MeshStandardMaterial({
        ...pbrGreenTile,
        normalScale: new THREE.Vector2(1.1, 1.1),
        aoMapIntensity: 0.78,
        roughness: 1.0, // map drives glazed ceramic tile (0.22..0.34) vs gritty grout (0.95)
        metalness: 0.04,
      }),
    ),
    beigeTile: track(
      new THREE.MeshStandardMaterial({
        ...pbrBeigeTile,
        normalScale: new THREE.Vector2(1.05, 1.05),
        aoMapIntensity: 0.75,
        roughness: 1.0,
        metalness: 0.03,
      }),
    ),
    plaster: track(
      new THREE.MeshStandardMaterial({
        ...pbrPlaster,
        normalScale: new THREE.Vector2(0.85, 0.85),
        aoMapIntensity: 0.72,
        roughness: 1.0, // matte emulsion paint (0.78..0.95), zero plastic gloss
        metalness: 0.0,
      }),
    ),
    plasterAnomaly: track(
      new THREE.MeshStandardMaterial({
        ...pbrPlaster,
        color: new THREE.Color('#a48d85'),
        normalScale: new THREE.Vector2(1.05, 1.05),
        aoMapIntensity: 0.78,
        roughness: 1.0,
        metalness: 0.0,
      }),
    ),
    ceiling: track(
      new THREE.MeshStandardMaterial({
        ...pbrConcrete,
        color: new THREE.Color('#c0bcb0'),
        normalScale: new THREE.Vector2(0.38, 0.38),
        aoMapIntensity: 0.62,
        roughness: 1.0,
        metalness: 0.0,
      }),
    ),
    terrazzo: track(
      new THREE.MeshStandardMaterial({
        ...pbrTerrazzo,
        normalScale: new THREE.Vector2(0.75, 0.75),
        aoMapIntensity: 0.75,
        roughness: 1.0, // satin stone aggregate + worn sheen (0.26..0.55)
        metalness: 0.08,
      }),
    ),
    stairTread: track(
      new THREE.MeshStandardMaterial({
        ...pbrStairTread,
        normalScale: new THREE.Vector2(1.15, 1.15),
        aoMapIntensity: 0.82,
        roughness: 1.0,
        metalness: 0.04,
      }),
    ),
    stairRiser: track(
      new THREE.MeshStandardMaterial({
        ...pbrConcrete,
        color: new THREE.Color('#747770'),
        normalScale: new THREE.Vector2(0.9, 0.9),
        aoMapIntensity: 0.76,
        roughness: 1.0,
        metalness: 0.0,
      }),
    ),
    concrete: track(
      new THREE.MeshStandardMaterial({
        ...pbrConcrete,
        normalScale: new THREE.Vector2(0.75, 0.75),
        aoMapIntensity: 0.72,
        roughness: 1.0,
        metalness: 0.0,
      }),
    ),
    wetConcrete: (() => {
      // Organic feathered water puddle alpha map so puddles never read as hard geometric circles
      const cv = document.createElement('canvas');
      cv.width = 256;
      cv.height = 256;
      const ctx = cv.getContext('2d')!;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, 256, 256);
      const blobs = [
        [124, 128, 86, 0.72],
        [90, 108, 52, 0.56],
        [162, 146, 56, 0.58],
        [142, 92, 42, 0.44],
        [96, 162, 38, 0.42],
      ];
      for (const [bx, by, br, ba] of blobs) {
        const g = ctx.createRadialGradient(bx, by, br * 0.12, bx, by, br);
        g.addColorStop(0, `rgba(255,255,255,${ba})`);
        g.addColorStop(0.65, `rgba(220,220,220,${ba * 0.55})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
      }
      const alphaTex = new THREE.CanvasTexture(cv);
      alphaTex.colorSpace = THREE.NoColorSpace;
      createdTex.push(alphaTex);
      return track(
        new THREE.MeshStandardMaterial({
          color: new THREE.Color('#1d2724'),
          alphaMap: alphaTex,
          roughness: 0.10,
          metalness: 0.24,
          transparent: true,
          opacity: 0.62,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
      );
    })(),
    rustIron: track(
      new THREE.MeshStandardMaterial({
        ...pbrRustIron,
        normalScale: new THREE.Vector2(0.95, 0.95),
        aoMapIntensity: 0.72,
        roughness: 1.0, // map separates painted iron (0.38) from matte rust (0.90)
        metalness: 0.42,
      }),
    ),
    rustIronDark: track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#2c2e2c'),
        roughness: 0.58,
        metalness: 0.62,
      }),
    ),
    wood: track(
      new THREE.MeshStandardMaterial({
        ...pbrWoodDark,
        normalScale: new THREE.Vector2(0.82, 0.82),
        aoMapIntensity: 0.74,
        roughness: 1.0,
        metalness: 0.0,
      }),
    ),
    woodLight: track(
      new THREE.MeshStandardMaterial({
        ...pbrWoodFloor,
        color: new THREE.Color('#b69775'),
        normalScale: new THREE.Vector2(0.75, 0.75),
        aoMapIntensity: 0.7,
        roughness: 1.0,
        metalness: 0.0,
      }),
    ),
    woodFloor: track(
      new THREE.MeshStandardMaterial({
        ...pbrWoodFloor,
        normalScale: new THREE.Vector2(0.85, 0.85),
        aoMapIntensity: 0.76,
        roughness: 1.0,
        metalness: 0.0,
      }),
    ),
    corrugated: track(
      new THREE.MeshStandardMaterial({
        ...pbrCorrugated,
        normalScale: new THREE.Vector2(1.2, 1.2),
        aoMapIntensity: 0.7,
        roughness: 1.0,
        metalness: 0.58,
      }),
    ),
    waterTower: track(
      new THREE.MeshStandardMaterial({
        map: tex.waterTowerMap,
        roughness: 0.34,
        metalness: 0.85,
      }),
    ),
    chrome: track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#bcc2c0'),
        roughness: 0.28,
        metalness: 0.88,
      }),
    ),
    redPlastic: track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#8e2621'),
        roughness: 0.54,
        metalness: 0.04,
      }),
    ),
    pvcPipe: track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#777c7a'),
        roughness: 0.62,
        metalness: 0.06,
      }),
    ),
    blackPlastic: track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#1d1f1e'),
        roughness: 0.64,
        metalness: 0.1,
      }),
    ),
    brass: track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#a48547'),
        roughness: 0.42,
        metalness: 0.84,
      }),
    ),
    fabricBed: track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#8d897c'),
        roughness: 0.98,
        metalness: 0.0,
      }),
    ),
    fabricBlanket: track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#475753'),
        roughness: 0.98,
        metalness: 0.0,
      }),
    ),
    caretakerUniform: track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#32414a'),
        roughness: 0.92,
        metalness: 0.0,
      }),
    ),
    skinTone: track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#a88d76'),
        roughness: 0.85,
        metalness: 0.0,
      }),
    ),
    mailboxFront: track(
      new THREE.MeshStandardMaterial({
        map: tex.mailboxMap,
        roughness: 0.52,
        metalness: 0.65,
      }),
    ),
    noticeBoard: track(
      new THREE.MeshStandardMaterial({
        map: tex.noticeBoardMap,
        color: new THREE.Color('#c2bca9'),
        roughness: 1.0,
        metalness: 0.0,
      }),
    ),
    rosterBoard: track(
      new THREE.MeshStandardMaterial({
        map: tex.rosterNormalMap,
        color: new THREE.Color('#c2bca9'),
        roughness: 1.0,
        metalness: 0.0,
      }),
    ),
    oldPhoto1998: track(
      new THREE.MeshStandardMaterial({
        map: tex.oldPhoto1998Map,
        color: new THREE.Color('#c6beab'),
        roughness: 0.94,
        metalness: 0.0,
      }),
    ),
    exitSign: track(
      new THREE.MeshStandardMaterial({
        map: tex.exitSignMap,
        emissiveMap: tex.exitSignMap,
        emissive: new THREE.Color('#46d687'),
        emissiveIntensity: 1.4,
        roughness: 0.4,
      }),
    ),
    couplet: track(
      new THREE.MeshStandardMaterial({
        map: tex.coupletMap,
        color: new THREE.Color('#d2cab8'),
        roughness: 1.0,
        metalness: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    ),
    calendar: track(
      new THREE.MeshStandardMaterial({
        map: tex.calendarMap,
        color: new THREE.Color('#c2bca9'),
        roughness: 1.0,
        metalness: 0.0,
      }),
    ),
    clockMat: track(
      new THREE.MeshStandardMaterial({
        map: tex.clockNormalMap,
        roughness: 0.58,
        metalness: 0.0,
      }),
    ),
    crtScreenMat: track(
      new THREE.MeshStandardMaterial({
        map: tex.crtTexture,
        emissiveMap: tex.crtTexture,
        emissive: new THREE.Color('#c2e5da'),
        emissiveIntensity: 0.08,
        roughness: 0.18,
        metalness: 0.12,
      }),
    ),
    paperClue: track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#9f957c'),
        roughness: 1.0,
        metalness: 0.0,
      }),
    ),
    cassetteMat: track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#2e3330'),
        roughness: 0.68,
        metalness: 0.16,
        emissive: new THREE.Color('#201c16'),
        emissiveIntensity: 0.04,
      }),
    ),
    shutterSteel: track(
      new THREE.MeshStandardMaterial({
        map: tex.corrugatedMap,
        normalMap: tex.corrugatedNormal,
        normalScale: new THREE.Vector2(1.2, 1.2),
        color: new THREE.Color('#6f7470'),
        roughness: 0.72,
        metalness: 0.58,
      }),
    ),
    glassBarred: track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#273536'),
        roughness: 0.24,
        metalness: 0.12,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
      }),
    ),
    skylineWall: track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#05080a'),
        roughness: 0.96,
        metalness: 0.02,
      }),
    ),
    residentBody: track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#151716'),
        roughness: 0.94,
        metalness: 0.04,
      }),
    ),
    residentMask: track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#8f8b81'),
        roughness: 0.85,
        metalness: 0.0,
      }),
    ),
    createDoorplateMat: (num: string, anomalous: boolean) => {
      const dt = createDoorplateTexture(num, anomalous, maxAnisotropy);
      createdTex.push(dt);
      const m = new THREE.MeshStandardMaterial({
        map: dt,
        roughness: 0.52,
        metalness: 0.26,
        emissive: anomalous ? new THREE.Color('#360b09') : new THREE.Color('#000000'),
        emissiveIntensity: anomalous ? 0.5 : 0,
      });
      created.push(m);
      return m;
    },
    dispose: () => {
      created.forEach((m) => m.dispose());
      createdTex.forEach((t) => t.dispose());
    },
  };

  return lib;
}
