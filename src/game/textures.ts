import * as THREE from 'three';

export interface ProceduralTextureSet {
  greenTileMap: THREE.CanvasTexture;
  greenTileNormal: THREE.CanvasTexture;
  greenTileRough: THREE.CanvasTexture;
  plasterMap: THREE.CanvasTexture;
  plasterNormal: THREE.CanvasTexture;
  plasterRough: THREE.CanvasTexture;
  terrazzoMap: THREE.CanvasTexture;
  terrazzoNormal: THREE.CanvasTexture;
  terrazzoRough: THREE.CanvasTexture;
  stairTreadMap: THREE.CanvasTexture;
  stairTreadNormal: THREE.CanvasTexture;
  stairTreadRough: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  concreteNormal: THREE.CanvasTexture;
  concreteRough: THREE.CanvasTexture;
  rustIronMap: THREE.CanvasTexture;
  rustIronNormal: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  woodNormal: THREE.CanvasTexture;
  corrugatedMap: THREE.CanvasTexture;
  corrugatedNormal: THREE.CanvasTexture;
  waterTowerMap: THREE.CanvasTexture;
  mailboxMap: THREE.CanvasTexture;
  noticeBoardMap: THREE.CanvasTexture;
  rosterNormalMap: THREE.CanvasTexture;
  rosterAnomalyMap: THREE.CanvasTexture;
  rosterNgPlusMap: THREE.CanvasTexture;
  oldPhoto1998Map: THREE.CanvasTexture;
  exitSignMap: THREE.CanvasTexture;
  coupletMap: THREE.CanvasTexture;
  calendarMap: THREE.CanvasTexture;
  clockNormalMap: THREE.CanvasTexture;
  clockAnomalyMap: THREE.CanvasTexture;
  crtCanvas: HTMLCanvasElement;
  crtTexture: THREE.CanvasTexture;
  dispose: () => void;
}

function seededNoise(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Convert a grayscale height canvas into a crisp tangent-space RGB normal map
 * using a Sobel kernel. Gives walls, stairs, plaster, grout, and rust genuine micro-relief.
 */
function createNormalCanvas(heightCanvas: HTMLCanvasElement, strength: number): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const [outCanvas, outCtx] = makeCanvas(w, h);
  const dstImg = outCtx.createImageData(w, h);
  const dst = dstImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dZ = 1.0;

      const invLen = 1 / Math.hypot(dX, dY, dZ);
      const idx = (y * w + x) * 4;
      dst[idx] = Math.round(((-dX * invLen) * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round(((-dY * invLen) * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round(((dZ * invLen) * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(dstImg, 0, 0);
  return outCanvas;
}

/** Generate dynamic Taiwanese enamel doorplate texture for 安和公寓 */
export function createDoorplateTexture(
  numberText: string,
  anomalous: boolean,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  const rand = seededNoise(numberText.charCodeAt(Math.min(2, numberText.length - 1)) * 97 + (anomalous ? 31 : 7));

  ctx.fillStyle = anomalous ? '#3c1414' : '#1b3f31';
  ctx.fillRect(0, 0, 256, 128);

  ctx.strokeStyle = anomalous ? '#943028' : '#d6d4c8';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 112);

  for (let i = 0; i < 45; i++) {
    const x = rand() * 256;
    const y = rand() * 128;
    const r = 4 + rand() * 18;
    ctx.fillStyle = anomalous
      ? `rgba(20,4,4,${0.1 + rand() * 0.16})`
      : `rgba(38,32,20,${0.06 + rand() * 0.14})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = anomalous ? '#e0a79e' : '#d8ded6';
  ctx.font = 'bold 20px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(anomalous ? '安和公寓 · 封閉層' : '安和公寓 · 四樓', 128, 36);

  ctx.fillStyle = anomalous ? '#ffe1d8' : '#f2efe6';
  ctx.font = 'bold 64px "IBM Plex Mono", monospace';
  ctx.fillText(numberText, 128, 98);

  ctx.fillStyle = '#5c4b39';
  for (const [sx, sy] of [
    [18, 18],
    [238, 18],
    [18, 110],
    [238, 110],
  ]) {
    ctx.beginPath();
    ctx.arc(sx, sy, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/** Generate wall clock face (normal ~23:45 or anomalous 02:17) */
export function createClockTexture(anomalous: boolean, maxAnisotropy: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = anomalous ? '#cfc1b6' : '#dfd9c7';
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = anomalous ? '#641a18' : '#2e2b24';
  ctx.lineWidth = 10;
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
    ctx.lineTo(128 + Math.cos(a) * 104, 128 + Math.sin(a) * 104);
    ctx.lineWidth = i % 3 === 0 ? 5 : 2.5;
    ctx.strokeStyle = '#22201b';
    ctx.stroke();
  }

  ctx.fillStyle = anomalous ? '#751b18' : '#2a261f';
  ctx.font = 'bold 19px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(anomalous ? '02:17' : 'ANHE', 128, 86);

  const hAngle = anomalous
    ? ((2 + 17 / 60) / 12) * Math.PI * 2 - Math.PI / 2
    : ((11 + 42 / 60) / 12) * Math.PI * 2 - Math.PI / 2;
  const mAngle = anomalous
    ? (17 / 60) * Math.PI * 2 - Math.PI / 2
    : (42 / 60) * Math.PI * 2 - Math.PI / 2;

  ctx.strokeStyle = '#181614';
  ctx.lineCap = 'round';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128 + Math.cos(hAngle) * 58, 128 + Math.sin(hAngle) * 58);
  ctx.stroke();

  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128 + Math.cos(mAngle) * 84, 128 + Math.sin(mAngle) * 84);
  ctx.stroke();

  ctx.fillStyle = '#7c201d';
  ctx.beginPath();
  ctx.arc(128, 128, 6, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

/** Generate dynamic 1F 住戶名單 wooden board texture */
function createResidentRosterCanvas(mode: 'normal' | 'anomaly_404' | 'ng_plus'): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(512, 640);
  ctx.fillStyle = '#241e18';
  ctx.fillRect(0, 0, 512, 640);

  // Brass border trim
  ctx.strokeStyle = '#9f8652';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 484, 612);

  // Aged parchment sheet
  ctx.fillStyle = mode === 'anomaly_404' ? '#d4c3b6' : '#ddd5be';
  ctx.fillRect(36, 36, 440, 568);

  // Header
  ctx.fillStyle = '#231f19';
  ctx.font = 'bold 34px "Noto Serif TC", serif';
  ctx.textAlign = 'center';
  ctx.fillText('安和公寓 住戶名單', 256, 94);

  ctx.fillStyle = '#6c5c46';
  ctx.font = '16px "IBM Plex Mono", monospace';
  ctx.fillText('RESIDENT DIRECTORY', 256, 124);

  ctx.strokeStyle = '#7c6d54';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(64, 144);
  ctx.lineTo(448, 144);
  ctx.stroke();

  const rows = [
    ['101', '陳建宏（管理員）'],
    ['201', '張志明'],
    ['202', '空屋'],
    ['301', '黃淑芬'],
    ['302', '空屋'],
    ['401', '李明德'],
    ['402', '林秀琴（已故）'],
    ['403', '王小姐'],
  ];

  ctx.textAlign = 'left';
  let y = 192;
  for (const [unit, name] of rows) {
    ctx.fillStyle = '#2c261f';
    ctx.font = 'bold 24px "IBM Plex Mono", monospace';
    ctx.fillText(unit, 74, y);
    ctx.font = '24px "Noto Serif TC", serif';
    ctx.fillText(name, 152, y);
    ctx.strokeStyle = 'rgba(110,98,78,0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(68, y + 14);
    ctx.lineTo(444, y + 14);
    ctx.stroke();
    y += 46;
  }

  // Row 404 (appears in Ch.2 anomaly OR immediately in NG+ with 林佑安!)
  if (mode === 'anomaly_404' || mode === 'ng_plus') {
    ctx.fillStyle = mode === 'ng_plus' ? 'rgba(128,28,24,0.16)' : 'rgba(138,34,26,0.12)';
    ctx.fillRect(62, y - 30, 388, 48);
    ctx.fillStyle = '#8b241d';
    ctx.font = 'bold 26px "IBM Plex Mono", monospace';
    ctx.fillText('404', 74, y + 2);
    ctx.font = 'bold 26px "Noto Serif TC", serif';
    ctx.fillText(mode === 'ng_plus' ? '林佑安' : '？？？（請勿敲門）', 152, y + 2);
  }

  // Subtle grime
  const rand = seededNoise(991 + (mode === 'ng_plus' ? 17 : mode === 'anomaly_404' ? 9 : 1));
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(54,42,28,${0.03 + rand() * 0.08})`;
    ctx.beginPath();
    ctx.arc(rand() * 512, rand() * 640, 8 + rand() * 26, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

/** Generate grainy sepia 1998 corridor photograph with blurred 404 figure behind Lin Xiu-qin */
function createOldPhoto1998Canvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(384, 288);
  const bg = ctx.createLinearGradient(0, 0, 0, 288);
  bg.addColorStop(0, '#4f4638');
  bg.addColorStop(1, '#262119');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 384, 288);

  // Perspective corridor lines
  ctx.strokeStyle = 'rgba(195,180,150,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 288);
  ctx.lineTo(148, 124);
  ctx.moveTo(384, 288);
  ctx.lineTo(236, 124);
  ctx.moveTo(0, 0);
  ctx.lineTo(148, 96);
  ctx.moveTo(384, 0);
  ctx.lineTo(236, 96);
  ctx.stroke();

  // Dim fluorescent bar at ceiling
  ctx.fillStyle = 'rgba(235,222,190,0.68)';
  ctx.fillRect(160, 62, 64, 8);

  // Grandmother silhouette standing foreground right
  ctx.fillStyle = '#332c22';
  ctx.beginPath();
  ctx.ellipse(250, 200, 30, 58, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c8baa0';
  ctx.beginPath();
  ctx.arc(250, 134, 18, 0, Math.PI * 2);
  ctx.fill();

  // Blurred ominous 404 figure in deep hallway background
  ctx.fillStyle = 'rgba(22,18,16,0.9)';
  ctx.beginPath();
  ctx.ellipse(188, 152, 16, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(190,178,158,0.45)';
  ctx.beginPath();
  ctx.arc(188, 108, 9, 0, Math.PI * 2);
  ctx.fill();

  // White Polaroid/photo border + handwritten date
  ctx.strokeStyle = '#e0d6be';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, 366, 270);
  ctx.fillStyle = '#2d261c';
  ctx.font = 'bold 14px "IBM Plex Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('1998.11.04  02:17', 356, 276);

  return c;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const all: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(t: T): T => {
    all.push(t);
    return t;
  };

  // =========================================================================
  // 1. Old Taiwanese Green Ceramic Tiles (老式墨綠磁磚 — realistic matte glaze + deep rough grout)
  // =========================================================================
  const [tileC, tileCtx] = makeCanvas(512, 512);
  const [tileH, tileHCtx] = makeCanvas(512, 512);
  const [tileR, tileRCtx] = makeCanvas(512, 512);
  {
    const rand = seededNoise(101);
    // Dry sandy cement grout lines (very rough)
    tileCtx.fillStyle = '#383a34';
    tileCtx.fillRect(0, 0, 512, 512);
    tileHCtx.fillStyle = '#222222';
    tileHCtx.fillRect(0, 0, 512, 512);
    tileRCtx.fillStyle = '#f8f8f8';
    tileRCtx.fillRect(0, 0, 512, 512);

    const cols = 4;
    const rows = 8;
    const tw = 512 / cols;
    const th = 512 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * tw + 5;
        const y = r * th + 5;
        const w = tw - 10;
        const h = th - 10;
        const gShift = Math.floor((rand() - 0.5) * 20);
        const cr = 46 + Math.floor(gShift * 0.45);
        const cg = 82 + gShift;
        const cb = 66 + Math.floor(gShift * 0.65);
        tileCtx.fillStyle = `rgb(${cr},${cg},${cb})`;
        tileCtx.fillRect(x, y, w, h);

        // Beveled tile edge gradient
        const grad = tileCtx.createLinearGradient(x, y, x, y + h);
        grad.addColorStop(0, 'rgba(220,235,215,0.06)');
        grad.addColorStop(1, 'rgba(10,16,12,0.22)');
        tileCtx.fillStyle = grad;
        tileCtx.fillRect(x, y, w, h);

        // Tile height with slightly rounded inner bevel
        tileHCtx.fillStyle = '#9e9e9e';
        tileHCtx.fillRect(x, y, w, h);
        tileHCtx.fillStyle = '#d8d8d8';
        tileHCtx.fillRect(x + 3, y + 3, w - 6, h - 6);

        // Aged satin-matte glaze (NO plastic mirror shine!)
        const roughVal = 152 + Math.floor(rand() * 48); // 0.60 .. 0.78
        tileRCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
        tileRCtx.fillRect(x, y, w, h);

        // Subtle crazing micro-scratches & dust specks
        for (let s = 0; s < 14; s++) {
          tileCtx.fillStyle = rand() > 0.5 ? 'rgba(24,20,14,0.16)' : 'rgba(182,190,174,0.08)';
          tileCtx.fillRect(x + rand() * w, y + rand() * h, 1 + rand() * 3, 1 + rand() * 3);
        }
        // Occasional chipped corner
        if (rand() < 0.22) {
          const cx = rand() < 0.5 ? x : x + w - 8;
          const cy = rand() < 0.5 ? y : y + h - 8;
          tileCtx.fillStyle = '#6c685c';
          tileCtx.fillRect(cx, cy, 7 + rand() * 6, 5 + rand() * 5);
          tileHCtx.fillStyle = '#404040';
          tileHCtx.fillRect(cx, cy, 7, 6);
          tileRCtx.fillStyle = '#f0f0f0';
          tileRCtx.fillRect(cx, cy, 8, 8);
        }
      }
    }
    // Mineral grime & water streaks down wall
    for (let i = 0; i < 85; i++) {
      const sx = rand() * 512;
      const sy = rand() * 512;
      const sh = 24 + rand() * 160;
      tileCtx.fillStyle = `rgba(34,29,18,${0.08 + rand() * 0.16})`;
      tileCtx.fillRect(sx, sy, 2 + rand() * 7, sh);
      tileRCtx.fillStyle = 'rgba(235,235,235,0.45)';
      tileRCtx.fillRect(sx, sy, 3 + rand() * 6, sh);
    }
    const damp = tileCtx.createLinearGradient(0, 340, 0, 512);
    damp.addColorStop(0, 'rgba(18,22,16,0)');
    damp.addColorStop(1, 'rgba(18,20,15,0.52)');
    tileCtx.fillStyle = damp;
    tileCtx.fillRect(0, 340, 512, 172);
  }
  const tileN = createNormalCanvas(tileH, 3.8);

  // =========================================================================
  // 2. Yellowed Stucco Plaster Wall with Sand Grain, Cracks & Wall Cancer (泛黃水泥壁癌牆)
  // =========================================================================
  const [plasterC, pCtx] = makeCanvas(512, 512);
  const [plasterH, pHCtx] = makeCanvas(512, 512);
  const [plasterR, pRCtx] = makeCanvas(512, 512);
  {
    const rand = seededNoise(202);
    pCtx.fillStyle = '#b4aa90';
    pCtx.fillRect(0, 0, 512, 512);
    pHCtx.fillStyle = '#828282';
    pHCtx.fillRect(0, 0, 512, 512);
    pRCtx.fillStyle = '#f2f2f2'; // Ultra-matte stucco
    pRCtx.fillRect(0, 0, 512, 512);

    // Fine sand-grain noise across entire plaster canvas (eliminates plastic smoothness!)
    const imgC = pCtx.getImageData(0, 0, 512, 512);
    const imgH = pHCtx.getImageData(0, 0, 512, 512);
    for (let i = 0; i < imgC.data.length; i += 4) {
      const n = (rand() - 0.5) * 26;
      imgC.data[i] = Math.max(0, Math.min(255, imgC.data[i] + n));
      imgC.data[i + 1] = Math.max(0, Math.min(255, imgC.data[i + 1] + n * 0.96));
      imgC.data[i + 2] = Math.max(0, Math.min(255, imgC.data[i + 2] + n * 0.88));
      const hn = Math.max(0, Math.min(255, 132 + n * 2.2));
      imgH.data[i] = hn;
      imgH.data[i + 1] = hn;
      imgH.data[i + 2] = hn;
    }
    pCtx.putImageData(imgC, 0, 0);
    pHCtx.putImageData(imgH, 0, 0);

    // Mottled age blotches
    for (let i = 0; i < 240; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const rad = 12 + rand() * 54;
      const dark = rand() > 0.45;
      pCtx.fillStyle = dark
        ? `rgba(82,74,56,${0.04 + rand() * 0.09})`
        : `rgba(198,190,164,${0.04 + rand() * 0.07})`;
      pCtx.beginPath();
      pCtx.arc(x, y, rad, 0, Math.PI * 2);
      pCtx.fill();

      pHCtx.fillStyle = dark ? 'rgba(92,92,92,0.12)' : 'rgba(165,165,165,0.1)';
      pHCtx.beginPath();
      pHCtx.arc(x, y, rad * 0.65, 0, Math.PI * 2);
      pHCtx.fill();
    }

    // Damp ceiling leak streaks
    for (let i = 0; i < 32; i++) {
      const x = rand() * 512;
      const len = 45 + rand() * 230;
      const g = pCtx.createLinearGradient(x, 0, x, len);
      g.addColorStop(0, `rgba(62,56,38,${0.24 + rand() * 0.25})`);
      g.addColorStop(1, 'rgba(62,56,38,0)');
      pCtx.fillStyle = g;
      pCtx.fillRect(x, 0, 3 + rand() * 14, len);
    }

    // Hairline plaster cracks
    pCtx.strokeStyle = 'rgba(42,36,28,0.48)';
    pHCtx.strokeStyle = 'rgba(18,18,18,0.85)';
    for (let i = 0; i < 7; i++) {
      let px = rand() * 512;
      let py = rand() * 512;
      pCtx.beginPath();
      pHCtx.beginPath();
      pCtx.moveTo(px, py);
      pHCtx.moveTo(px, py);
      for (let s = 0; s < 12; s++) {
        px += (rand() - 0.5) * 42;
        py += (rand() - 0.5) * 42;
        pCtx.lineTo(px, py);
        pHCtx.lineTo(px, py);
      }
      pCtx.lineWidth = 1.2;
      pHCtx.lineWidth = 2.0;
      pCtx.stroke();
      pHCtx.stroke();
    }

    // Chalky flaking wall cancer (壁癌) spots
    for (let i = 0; i < 20; i++) {
      const x = rand() * 512;
      const y = 200 + rand() * 300;
      const r = 8 + rand() * 26;
      pCtx.fillStyle = 'rgba(218,212,196,0.52)';
      pCtx.beginPath();
      pCtx.arc(x, y, r, 0, Math.PI * 2);
      pCtx.fill();
      pHCtx.fillStyle = 'rgba(30,30,30,0.6)';
      pHCtx.beginPath();
      pHCtx.arc(x, y, r * 0.85, 0, Math.PI * 2);
      pHCtx.fill();
      pRCtx.fillStyle = 'rgba(255,255,255,0.9)';
      pRCtx.beginPath();
      pRCtx.arc(x, y, r, 0, Math.PI * 2);
      pRCtx.fill();
    }
  }
  const plasterN = createNormalCanvas(plasterH, 3.2);

  // =========================================================================
  // 3. Weathered Taiwanese Terrazzo Floor (磨石子地板 — matte mineral grit, brass strips)
  // =========================================================================
  const [terrC, tCtx] = makeCanvas(512, 512);
  const [terrH, tHCtx] = makeCanvas(512, 512);
  const [terrR, tRCtx] = makeCanvas(512, 512);
  {
    const rand = seededNoise(303);
    tCtx.fillStyle = '#5c5f58';
    tCtx.fillRect(0, 0, 512, 512);
    tHCtx.fillStyle = '#848484';
    tHCtx.fillRect(0, 0, 512, 512);
    tRCtx.fillStyle = '#c8c8c8'; // Matte worn stone (NO glossy floor!)
    tRCtx.fillRect(0, 0, 512, 512);

    // Subtle aggregate grit base noise
    const tImg = tCtx.getImageData(0, 0, 512, 512);
    const thImg = tHCtx.getImageData(0, 0, 512, 512);
    for (let i = 0; i < tImg.data.length; i += 4) {
      const n = (rand() - 0.5) * 20;
      tImg.data[i] = Math.max(0, Math.min(255, tImg.data[i] + n));
      tImg.data[i + 1] = Math.max(0, Math.min(255, tImg.data[i + 1] + n));
      tImg.data[i + 2] = Math.max(0, Math.min(255, tImg.data[i + 2] + n));
      const hn = Math.max(0, Math.min(255, 130 + n * 1.9));
      thImg.data[i] = hn;
      thImg.data[i + 1] = hn;
      thImg.data[i + 2] = hn;
    }
    tCtx.putImageData(tImg, 0, 0);
    tHCtx.putImageData(thImg, 0, 0);

    // Mineral marble chips
    const palette = ['#8f9185', '#3e423c', '#b9b4a0', '#2b2f2a', '#756f5c', '#52564f'];
    for (let i = 0; i < 6200; i++) {
      const cx = rand() * 512;
      const cy = rand() * 512;
      const s = 1 + rand() * 4.2;
      tCtx.fillStyle = palette[Math.floor(rand() * palette.length)];
      tCtx.fillRect(cx, cy, s, s * (0.55 + rand() * 0.9));
      const bv = rand() > 0.5 ? 168 : 96;
      tHCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      tHCtx.fillRect(cx, cy, s * 0.85, s * 0.85);
    }

    // Brass dividing grid strips (classic 1980s Taiwanese terrazzo)
    tCtx.strokeStyle = 'rgba(138,122,78,0.62)';
    tCtx.lineWidth = 4;
    tCtx.strokeRect(2, 2, 252, 252);
    tCtx.strokeRect(256, 2, 252, 252);
    tCtx.strokeRect(2, 256, 252, 252);
    tCtx.strokeRect(256, 256, 252, 252);
    tHCtx.strokeStyle = '#525252';
    tHCtx.lineWidth = 4;
    tHCtx.strokeRect(2, 2, 252, 252);
    tHCtx.strokeRect(256, 2, 252, 252);
    tHCtx.strokeRect(2, 256, 252, 252);
    tHCtx.strokeRect(256, 256, 252, 252);

    // Scuffed foot-traffic grime patches (raise roughness, never glossy!)
    for (let i = 0; i < 65; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const r = 16 + rand() * 56;
      tCtx.fillStyle = `rgba(30,31,26,${0.06 + rand() * 0.1})`;
      tCtx.beginPath();
      tCtx.arc(x, y, r, 0, Math.PI * 2);
      tCtx.fill();
      const rv = 188 + Math.floor(rand() * 52); // 0.74 .. 0.94
      tRCtx.fillStyle = `rgba(${rv},${rv},${rv},0.35)`;
      tRCtx.beginPath();
      tRCtx.arc(x, y, r, 0, Math.PI * 2);
      tRCtx.fill();
    }
  }
  const terrN = createNormalCanvas(tHCtx.canvas, 2.6);

  // =========================================================================
  // 3b. Stair Tread Gritty Non-Slip Terrazzo (樓梯踏階 — extra dusty grit & anti-slip grooves)
  // =========================================================================
  const [stC, stCtx] = makeCanvas(512, 256);
  const [stH, stHCtx] = makeCanvas(512, 256);
  const [stR, stRCtx] = makeCanvas(512, 256);
  {
    const rand = seededNoise(319);
    stCtx.drawImage(terrC, 0, 0, 512, 256);
    stHCtx.drawImage(terrH, 0, 0, 512, 256);
    stRCtx.fillStyle = '#e0e0e0';
    stRCtx.fillRect(0, 0, 512, 256);

    // Heavy dust buildup in corners & front step wear
    const grad = stCtx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, 'rgba(30,28,22,0.42)');
    grad.addColorStop(0.5, 'rgba(42,40,34,0.1)');
    grad.addColorStop(1, 'rgba(24,22,18,0.46)');
    stCtx.fillStyle = grad;
    stCtx.fillRect(0, 0, 512, 256);

    // 3 classic Taiwanese carved anti-slip grooves along stair tread edge
    for (const gy of [28, 42, 56]) {
      stCtx.fillStyle = 'rgba(24,24,20,0.68)';
      stCtx.fillRect(0, gy, 512, 5);
      stHCtx.fillStyle = '#181818';
      stHCtx.fillRect(0, gy, 512, 6);
      stRCtx.fillStyle = '#ffffff';
      stRCtx.fillRect(0, gy, 512, 6);
    }

    // Coarse scuff grit
    for (let i = 0; i < 1600; i++) {
      stCtx.fillStyle = rand() > 0.5 ? 'rgba(28,26,22,0.22)' : 'rgba(148,144,132,0.15)';
      stCtx.fillRect(rand() * 512, rand() * 256, 2, 2);
    }
  }
  const stN = createNormalCanvas(stH, 4.0);

  // =========================================================================
  // 4. Weathered Rough Concrete (老舊粗糙水泥 — matte pitted cement, cracks, seams)
  // =========================================================================
  const [concC, cCtx] = makeCanvas(512, 512);
  const [concH, cHCtx] = makeCanvas(512, 512);
  const [concR, cRCtx] = makeCanvas(512, 512);
  {
    const rand = seededNoise(404);
    cCtx.fillStyle = '#535652';
    cCtx.fillRect(0, 0, 512, 512);
    cHCtx.fillStyle = '#848484';
    cHCtx.fillRect(0, 0, 512, 512);
    cRCtx.fillStyle = '#efefef'; // Strictly matte cement!
    cRCtx.fillRect(0, 0, 512, 512);

    // Coarse cement grain pixel pass
    const cImg = cCtx.getImageData(0, 0, 512, 512);
    const chImg = cHCtx.getImageData(0, 0, 512, 512);
    for (let i = 0; i < cImg.data.length; i += 4) {
      const n = (rand() - 0.5) * 34;
      cImg.data[i] = Math.max(0, Math.min(255, cImg.data[i] + n));
      cImg.data[i + 1] = Math.max(0, Math.min(255, cImg.data[i + 1] + n));
      cImg.data[i + 2] = Math.max(0, Math.min(255, cImg.data[i + 2] + n));
      const hn = Math.max(0, Math.min(255, 130 + n * 2.4));
      chImg.data[i] = hn;
      chImg.data[i + 1] = hn;
      chImg.data[i + 2] = hn;
    }
    cCtx.putImageData(cImg, 0, 0);
    cHCtx.putImageData(chImg, 0, 0);

    // Pitted aggregate blotches & moisture staining (still rough!)
    for (let i = 0; i < 650; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const r = 4 + rand() * 26;
      const v = 46 + Math.floor(rand() * 48);
      cCtx.fillStyle = `rgba(${v},${v + 2},${v - 2},0.14)`;
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();

      const bv = 55 + Math.floor(rand() * 110);
      cHCtx.fillStyle = `rgba(${bv},${bv},${bv},0.18)`;
      cHCtx.beginPath();
      cHCtx.arc(x, y, r * 0.55, 0, Math.PI * 2);
      cHCtx.fill();
    }

    // Subtle expansion joint seams
    cCtx.strokeStyle = 'rgba(26,28,26,0.45)';
    cCtx.lineWidth = 3;
    cCtx.beginPath();
    cCtx.moveTo(0, 256);
    cCtx.lineTo(512, 256);
    cCtx.moveTo(256, 0);
    cCtx.lineTo(256, 512);
    cCtx.stroke();

    // Hairline concrete cracks
    cCtx.strokeStyle = 'rgba(18,18,16,0.58)';
    cHCtx.strokeStyle = 'rgba(12,12,12,0.85)';
    for (let i = 0; i < 8; i++) {
      let px = rand() * 512;
      let py = rand() * 512;
      cCtx.beginPath();
      cHCtx.beginPath();
      cCtx.moveTo(px, py);
      cHCtx.moveTo(px, py);
      for (let s = 0; s < 12; s++) {
        px += (rand() - 0.5) * 44;
        py += (rand() - 0.5) * 44;
        cCtx.lineTo(px, py);
        cHCtx.lineTo(px, py);
      }
      cCtx.lineWidth = 1.4;
      cHCtx.lineWidth = 2.4;
      cCtx.stroke();
      cHCtx.stroke();
    }
  }
  const concN = createNormalCanvas(concH, 3.8);

  // =========================================================================
  // 5. Rusted Iron Door (生鏽墨綠老鐵門)
  // =========================================================================
  const [ironC, iCtx] = makeCanvas(512, 512);
  const [ironH, iHCtx] = makeCanvas(512, 512);
  {
    const rand = seededNoise(505);
    iCtx.fillStyle = '#33413c';
    iCtx.fillRect(0, 0, 512, 512);
    iHCtx.fillStyle = '#929292';
    iHCtx.fillRect(0, 0, 512, 512);

    for (let x = 0; x < 512; x += 2) {
      iCtx.fillStyle = `rgba(0,0,0,${rand() * 0.1})`;
      iCtx.fillRect(x, 0, 1, 512);
      const hv = 136 + Math.floor((rand() - 0.5) * 18);
      iHCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      iHCtx.fillRect(x, 0, 2, 512);
    }

    for (let i = 0; i < 220; i++) {
      const edgeBias = rand() < 0.58;
      const x = edgeBias ? (rand() < 0.5 ? rand() * 96 : 416 + rand() * 96) : rand() * 512;
      const y = rand() * 512;
      const r = 6 + rand() * 34;
      iCtx.fillStyle = `rgba(${98 + Math.floor(rand() * 44)},${46 + Math.floor(rand() * 20)},${24 + Math.floor(rand() * 14)},${0.22 + rand() * 0.36})`;
      iCtx.beginPath();
      iCtx.arc(x, y, r, 0, Math.PI * 2);
      iCtx.fill();

      iHCtx.fillStyle = 'rgba(38,38,38,0.45)';
      iHCtx.beginPath();
      iHCtx.arc(x, y, r * 0.72, 0, Math.PI * 2);
      iHCtx.fill();
    }

    iCtx.strokeStyle = 'rgba(18,22,20,0.68)';
    iCtx.lineWidth = 8;
    iCtx.strokeRect(42, 42, 428, 190);
    iCtx.strokeRect(42, 278, 428, 192);
    iHCtx.strokeStyle = '#303030';
    iHCtx.lineWidth = 10;
    iHCtx.strokeRect(42, 42, 428, 190);
    iHCtx.strokeRect(42, 278, 428, 192);
  }
  const ironN = createNormalCanvas(ironH, 3.6);

  // =========================================================================
  // 6. Aged Dark Teak Wood (老柚木家具與門片)
  // =========================================================================
  const [woodC, wCtx] = makeCanvas(512, 512);
  const [woodH, wHCtx] = makeCanvas(512, 512);
  {
    const rand = seededNoise(606);
    wCtx.fillStyle = '#4e3725';
    wCtx.fillRect(0, 0, 512, 512);
    wHCtx.fillStyle = '#808080';
    wHCtx.fillRect(0, 0, 512, 512);

    for (let y = 0; y < 512; y += 2) {
      const shade = Math.sin(y * 0.09 + rand() * 0.6) * 16;
      wCtx.fillStyle = `rgb(${76 + shade},${52 + shade * 0.7},${34 + shade * 0.5})`;
      wCtx.fillRect(0, y, 512, 2);
      const b = 128 + shade * 2.4;
      wHCtx.fillStyle = `rgb(${b},${b},${b})`;
      wHCtx.fillRect(0, y, 512, 2);
    }
    for (let i = 0; i < 60; i++) {
      wCtx.fillStyle = `rgba(22,12,6,${0.1 + rand() * 0.16})`;
      wCtx.fillRect(rand() * 512, rand() * 512, 80 + rand() * 220, 1 + rand() * 3);
    }
  }
  const woodN = createNormalCanvas(woodH, 3.0);

  // =========================================================================
  // 7. Corrugated Tin Roof (頂樓加蓋浪板)
  // =========================================================================
  const [corrC, corrCtx] = makeCanvas(256, 256);
  const [corrH, corrHCtx] = makeCanvas(256, 256);
  {
    const rand = seededNoise(707);
    for (let x = 0; x < 256; x++) {
      const wave = Math.sin((x / 256) * Math.PI * 16);
      const v = Math.floor(82 + wave * 28);
      corrCtx.fillStyle = `rgb(${v - 4},${v + 2},${v + 5})`;
      corrCtx.fillRect(x, 0, 1, 256);
      const bv = Math.floor(128 + wave * 96);
      corrHCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      corrHCtx.fillRect(x, 0, 1, 256);
    }
    for (let i = 0; i < 95; i++) {
      corrCtx.fillStyle = `rgba(116,58,32,${0.09 + rand() * 0.22})`;
      corrCtx.fillRect(rand() * 256, rand() * 256, 6 + rand() * 24, 10 + rand() * 40);
    }
  }
  const corrN = createNormalCanvas(corrH, 4.2);

  // =========================================================================
  // 8. Brushed Stainless Steel Water Tower
  // =========================================================================
  const [wtC, wtCtx] = makeCanvas(512, 256);
  {
    const rand = seededNoise(808);
    wtCtx.fillStyle = '#9aa1a1';
    wtCtx.fillRect(0, 0, 512, 256);
    for (let y = 0; y < 256; y++) {
      const s = 148 + Math.floor((rand() - 0.5) * 18);
      wtCtx.fillStyle = `rgb(${s},${s + 4},${s + 5})`;
      wtCtx.fillRect(0, y, 512, 1);
    }
    wtCtx.fillStyle = '#5c6161';
    for (const ry of [44, 96, 148, 200]) {
      wtCtx.fillRect(0, ry, 512, 5);
      wtCtx.fillStyle = '#c5cbcb';
      wtCtx.fillRect(0, ry + 5, 512, 2);
      wtCtx.fillStyle = '#5c6161';
    }
    for (let i = 0; i < 55; i++) {
      const g = wtCtx.createLinearGradient(0, 0, 0, 120 + rand() * 130);
      g.addColorStop(0, 'rgba(42,48,38,0.32)');
      g.addColorStop(1, 'rgba(42,48,38,0)');
      wtCtx.fillStyle = g;
      wtCtx.fillRect(rand() * 512, 0, 2 + rand() * 8, 256);
    }
  }

  // =========================================================================
  // 9. Aluminum Mailbox Bank Front Plate
  // =========================================================================
  const [mbC, mbCtx] = makeCanvas(512, 384);
  {
    mbCtx.fillStyle = '#787e7a';
    mbCtx.fillRect(0, 0, 512, 384);
    const cols = 4;
    const rows = 3;
    const labels = ['101', '102', '201', '202', '301', '302', '303', '304', '401', '402', '403', '404'];
    const cw = 512 / cols;
    const rh = 384 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const label = labels[r * cols + c];
        const x = c * cw + 6;
        const y = r * rh + 6;
        const w = cw - 12;
        const h = rh - 12;
        const is404 = label === '404';
        mbCtx.fillStyle = is404 ? '#553f39' : '#969c96';
        mbCtx.fillRect(x, y, w, h);
        mbCtx.strokeStyle = '#383d39';
        mbCtx.lineWidth = 4;
        mbCtx.strokeRect(x, y, w, h);
        mbCtx.fillStyle = '#1b1d1b';
        mbCtx.fillRect(x + 16, y + 20, w - 32, 14);
        mbCtx.fillStyle = is404 ? '#3a1514' : '#263830';
        mbCtx.fillRect(x + 28, y + 52, w - 56, 30);
        mbCtx.fillStyle = is404 ? '#e8b9b2' : '#e6e4db';
        mbCtx.font = 'bold 20px "IBM Plex Mono", monospace';
        mbCtx.textAlign = 'center';
        mbCtx.fillText(label, x + w / 2, y + 74);
        mbCtx.fillStyle = '#242424';
        mbCtx.beginPath();
        mbCtx.arc(x + w - 22, y + h - 22, 6, 0, Math.PI * 2);
        mbCtx.fill();
      }
    }
  }

  // =========================================================================
  // 10. Community Notice Board (安和公寓 · 社區公告)
  // =========================================================================
  const [nbC, nbCtx] = makeCanvas(512, 384);
  {
    nbCtx.fillStyle = '#263e34';
    nbCtx.fillRect(0, 0, 512, 384);
    nbCtx.strokeStyle = '#5a432e';
    nbCtx.lineWidth = 18;
    nbCtx.strokeRect(9, 9, 494, 366);

    nbCtx.fillStyle = '#e5dfcb';
    nbCtx.font = 'bold 28px "Noto Serif TC", serif';
    nbCtx.textAlign = 'center';
    nbCtx.fillText('安和公寓 · 社區公告', 256, 54);

    const papers = [
      { x: 42, y: 80, w: 190, h: 240, rot: -0.03, title: '管理委員會公告', color: '#dcd2b3' },
      { x: 266, y: 92, w: 200, h: 150, rot: 0.04, title: '凌晨停電檢修', color: '#cfc7b0' },
      { x: 278, y: 260, w: 170, h: 92, rot: -0.02, title: '嚴禁進入封閉層', color: '#d4b8b0' },
    ];
    for (const p of papers) {
      nbCtx.save();
      nbCtx.translate(p.x + p.w / 2, p.y + p.h / 2);
      nbCtx.rotate(p.rot);
      nbCtx.fillStyle = p.color;
      nbCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      nbCtx.fillStyle = '#28241d';
      nbCtx.font = 'bold 17px "Noto Serif TC", serif';
      nbCtx.textAlign = 'center';
      nbCtx.fillText(p.title, 0, -p.h / 2 + 28);
      nbCtx.fillStyle = '#4e483c';
      for (let line = 0; line < Math.floor((p.h - 54) / 18); line++) {
        nbCtx.fillRect(-p.w / 2 + 16, -p.h / 2 + 48 + line * 18, p.w - 32 - (line % 3) * 20, 4);
      }
      nbCtx.fillStyle = '#8b2420';
      nbCtx.beginPath();
      nbCtx.arc(0, -p.h / 2 + 10, 6, 0, Math.PI * 2);
      nbCtx.fill();
      nbCtx.restore();
    }
  }

  // 11. Emergency Exit Sign
  const [exC, exCtx] = makeCanvas(256, 128);
  {
    exCtx.fillStyle = '#0c442d';
    exCtx.fillRect(0, 0, 256, 128);
    exCtx.strokeStyle = '#9fe2ba';
    exCtx.lineWidth = 8;
    exCtx.strokeRect(8, 8, 240, 112);
    exCtx.fillStyle = '#d8ffe7';
    exCtx.font = 'bold 46px "Noto Sans TC", sans-serif';
    exCtx.textAlign = 'center';
    exCtx.fillText('逃生出口', 128, 76);
    exCtx.font = 'bold 18px "IBM Plex Mono", monospace';
    exCtx.fillText('EXIT', 128, 106);
  }

  // 12. Red Spring Couplet Diamond
  const [cpC, cpCtx] = makeCanvas(128, 128);
  {
    cpCtx.fillStyle = '#8b231e';
    cpCtx.fillRect(0, 0, 128, 128);
    cpCtx.strokeStyle = '#c49d56';
    cpCtx.lineWidth = 5;
    cpCtx.strokeRect(8, 8, 112, 112);
    cpCtx.fillStyle = '#1d1410';
    cpCtx.font = 'bold 72px "Noto Serif TC", serif';
    cpCtx.textAlign = 'center';
    cpCtx.textBaseline = 'middle';
    cpCtx.fillText('福', 64, 68);
  }

  // 13. Faded Wall Calendar (1998年 11月 · 4日 circled!)
  const [calC, calCtx] = makeCanvas(256, 320);
  {
    calCtx.fillStyle = '#d7cfb6';
    calCtx.fillRect(0, 0, 256, 320);
    calCtx.fillStyle = '#7c2520';
    calCtx.fillRect(0, 0, 256, 84);
    calCtx.fillStyle = '#ece5d4';
    calCtx.font = 'bold 28px "Noto Serif TC", serif';
    calCtx.textAlign = 'center';
    calCtx.fillText('一九九八年', 128, 38);
    calCtx.font = 'bold 34px "Noto Sans TC", sans-serif';
    calCtx.fillText('十一月 · 11', 128, 74);

    calCtx.font = 'bold 14px "IBM Plex Mono", monospace';
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 7; c++) {
        const d = r * 7 + c + 1;
        if (d < 1 || d > 30) continue;
        const x = 22 + c * 34;
        const y = 124 + r * 36;
        if (d === 4) {
          calCtx.strokeStyle = '#99221d';
          calCtx.lineWidth = 3;
          calCtx.beginPath();
          calCtx.arc(x, y - 5, 14, 0, Math.PI * 2);
          calCtx.stroke();
          calCtx.fillStyle = '#99221d';
        } else {
          calCtx.fillStyle = '#2e2922';
        }
        calCtx.fillText(String(d), x, y);
      }
    }
  }

  // 14. Dynamic CRT TV Static Canvas
  const [crtCanvas] = makeCanvas(128, 96);
  const crtTexture = track(new THREE.CanvasTexture(crtCanvas));
  crtTexture.colorSpace = THREE.SRGBColorSpace;
  crtTexture.magFilter = THREE.NearestFilter;

  return {
    greenTileMap: track(finalizeTex(tileC, 1, 1, true, maxAnisotropy)),
    greenTileNormal: track(finalizeTex(tileN, 1, 1, false, maxAnisotropy)),
    greenTileRough: track(finalizeTex(tileR, 1, 1, false, maxAnisotropy)),
    plasterMap: track(finalizeTex(plasterC, 1, 1, true, maxAnisotropy)),
    plasterNormal: track(finalizeTex(plasterN, 1, 1, false, maxAnisotropy)),
    plasterRough: track(finalizeTex(plasterR, 1, 1, false, maxAnisotropy)),
    terrazzoMap: track(finalizeTex(terrC, 1, 1, true, maxAnisotropy)),
    terrazzoNormal: track(finalizeTex(terrN, 1, 1, false, maxAnisotropy)),
    terrazzoRough: track(finalizeTex(terrR, 1, 1, false, maxAnisotropy)),
    stairTreadMap: track(finalizeTex(stC, 1, 1, true, maxAnisotropy)),
    stairTreadNormal: track(finalizeTex(stN, 1, 1, false, maxAnisotropy)),
    stairTreadRough: track(finalizeTex(stR, 1, 1, false, maxAnisotropy)),
    concreteMap: track(finalizeTex(concC, 1, 1, true, maxAnisotropy)),
    concreteNormal: track(finalizeTex(concN, 1, 1, false, maxAnisotropy)),
    concreteRough: track(finalizeTex(concR, 1, 1, false, maxAnisotropy)),
    rustIronMap: track(finalizeTex(ironC, 1, 1, true, maxAnisotropy)),
    rustIronNormal: track(finalizeTex(ironN, 1, 1, false, maxAnisotropy)),
    woodMap: track(finalizeTex(woodC, 1, 1, true, maxAnisotropy)),
    woodNormal: track(finalizeTex(woodN, 1, 1, false, maxAnisotropy)),
    corrugatedMap: track(finalizeTex(corrC, 1, 1, true, maxAnisotropy)),
    corrugatedNormal: track(finalizeTex(corrN, 1, 1, false, maxAnisotropy)),
    waterTowerMap: track(finalizeTex(wtC, 1, 1, true, maxAnisotropy)),
    mailboxMap: track(finalizeTex(mbC, 1, 1, true, maxAnisotropy)),
    noticeBoardMap: track(finalizeTex(nbC, 1, 1, true, maxAnisotropy)),
    rosterNormalMap: track(finalizeTex(createResidentRosterCanvas('normal'), 1, 1, true, maxAnisotropy)),
    rosterAnomalyMap: track(finalizeTex(createResidentRosterCanvas('anomaly_404'), 1, 1, true, maxAnisotropy)),
    rosterNgPlusMap: track(finalizeTex(createResidentRosterCanvas('ng_plus'), 1, 1, true, maxAnisotropy)),
    oldPhoto1998Map: track(finalizeTex(createOldPhoto1998Canvas(), 1, 1, true, maxAnisotropy)),
    exitSignMap: track(finalizeTex(exC, 1, 1, true, maxAnisotropy)),
    coupletMap: track(finalizeTex(cpC, 1, 1, true, maxAnisotropy)),
    calendarMap: track(finalizeTex(calC, 1, 1, true, maxAnisotropy)),
    clockNormalMap: track(createClockTexture(false, maxAnisotropy)),
    clockAnomalyMap: track(createClockTexture(true, maxAnisotropy)),
    crtCanvas,
    crtTexture,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}

/** Update CRT static canvas quickly in render loop when active */
export function updateCrtStaticCanvas(
  canvas: HTMLCanvasElement,
  tex: THREE.CanvasTexture,
  mode: 'off' | 'static' | 'message',
  elapsed: number,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  if (mode === 'off') {
    ctx.fillStyle = '#0c100e';
    ctx.fillRect(0, 0, w, h);
  } else {
    const img = ctx.createImageData(w, h);
    const data = img.data;
    for (let i = 0; i < data.length; i += 4) {
      const n = Math.floor(Math.random() * 195 + 25);
      data[i] = Math.floor(n * 0.85);
      data[i + 1] = n;
      data[i + 2] = Math.floor(n * 0.92);
      data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const bandY = (elapsed * 55) % h;
    ctx.fillStyle = 'rgba(20,30,26,0.35)';
    ctx.fillRect(0, bandY, w, 12);
    if (mode === 'message') {
      ctx.fillStyle = 'rgba(255,235,230,0.92)';
      ctx.font = 'bold 20px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('02:17', w / 2, h / 2 - 4);
      ctx.font = 'bold 22px "IBM Plex Mono", monospace';
      ctx.fillText('404', w / 2, h / 2 + 22);
    }
  }
  tex.needsUpdate = true;
}
