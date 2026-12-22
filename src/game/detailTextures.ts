import * as THREE from 'three';

export interface DetailTextureSet {
  flyersMap: THREE.CanvasTexture;
  warningNoteMap: THREE.CanvasTexture;
  scrollArtMap: THREE.CanvasTexture;
  rugPatternMap: THREE.CanvasTexture;
  hydrantMap: THREE.CanvasTexture;
  electricMeterMap: THREE.CanvasTexture;
  talismanMap: THREE.CanvasTexture;
  newspaperMap: THREE.CanvasTexture;
  keyBoardMap: THREE.CanvasTexture;
  grimeDecalMap: THREE.CanvasTexture;
  cobwebMap: THREE.CanvasTexture;
  acVentMap: THREE.CanvasTexture;
  sealCircleMap: THREE.CanvasTexture;
  floor1FMap: THREE.CanvasTexture;
  floor2FMap: THREE.CanvasTexture;
  floor3FMap: THREE.CanvasTexture;
  floor4FMap: THREE.CanvasTexture;
  floorRFMap: THREE.CanvasTexture;
  floorWTMap: THREE.CanvasTexture;
  floor404Map: THREE.CanvasTexture;
  floorClosed23Map: THREE.CanvasTexture;
  corridorGuideMap: THREE.CanvasTexture;
  matWelcomeMap: THREE.CanvasTexture;
  fireSignMap: THREE.CanvasTexture;
  noSmokingMap: THREE.CanvasTexture;
  wtNoticeCanvas: HTMLCanvasElement;
  wtNoticeMap: THREE.CanvasTexture;
  tablet404Map: THREE.CanvasTexture;
  puduPhotoMap: THREE.CanvasTexture;
  puduNoticeMap: THREE.CanvasTexture;
  talismanBackMap: THREE.CanvasTexture;
  yinRosterMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function drawWtNoticeCanvas(canvas: HTMLCanvasElement, tex: THREE.CanvasTexture, loopCount: number) {
  const ctx = canvas.getContext('2d')!;
  const anomalous = loopCount >= 1;
  ctx.fillStyle = anomalous ? '#d3c5ad' : '#dfd6be';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = loopCount >= 3 ? '#7c1c17' : '#323a36';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);

  const linesByLoop: Array<{ header: string; body: string[]; foot: string; red: boolean }> = [
    {
      header: '水塔維護公告',
      body: ['本梯間通往頂樓水塔設備區。', '進出請隨手關門，並留意腳步。', '如遇停水請聯絡一樓管理室。'],
      foot: '安和公寓管理委員會',
      red: false,
    },
    {
      header: '水塔維護公告',
      body: ['剛剛好像走錯方向了。', '這裡依然是四樓的轉角。', '再往上或往下試一次看看。'],
      foot: '安和公寓管理委員會',
      red: false,
    },
    {
      header: '注意事項',
      body: ['牆上舊公告的字好像變了。', '向上走會回到四樓。', '向下走也會回到四樓。'],
      foot: '02:17',
      red: true,
    },
    {
      header: '樓梯間公告',
      body: ['燈光接觸不良，請留意腳邊。', '門外走廊出現了新的痕跡。', '不要停在平台太久。'],
      foot: '1998.11.04',
      red: true,
    },
    {
      header: '請勿回頭',
      body: ['腳印正一步一步朝門內靠近。', '它們不是從樓下走上來的。', '水塔就在上面……'],
      foot: '02:17',
      red: true,
    },
  ];
  const cfg = linesByLoop[Math.min(loopCount, linesByLoop.length - 1)];

  ctx.fillStyle = cfg.red ? '#7d1e19' : '#1f2825';
  ctx.fillRect(28, 28, canvas.width - 56, 62);
  ctx.fillStyle = '#f2ebda';
  ctx.font = 'bold 34px "Noto Serif TC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(cfg.header, canvas.width / 2, 60);

  ctx.fillStyle = cfg.red ? '#5b1612' : '#252620';
  ctx.font = 'bold 22px "Noto Sans TC", sans-serif';
  cfg.body.forEach((line, i) => {
    ctx.fillText(line, canvas.width / 2, 136 + i * 44);
  });

  ctx.strokeStyle = cfg.red ? 'rgba(130,30,24,0.45)' : 'rgba(50,55,50,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(42, 272);
  ctx.lineTo(canvas.width - 42, 272);
  ctx.stroke();

  ctx.fillStyle = cfg.red ? '#8a211b' : '#4a473b';
  ctx.font = 'bold 20px "Noto Sans TC", sans-serif';
  ctx.fillText(cfg.foot, canvas.width / 2, 304);

  tex.needsUpdate = true;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function toTex(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  isColor = true,
  repeat = false,
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = Math.min(8, maxAnisotropy);
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  t.needsUpdate = true;
  return t;
}

function makeFloorSignCanvas(label: string, sub: string, anomalous = false): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = anomalous ? '#2c1917' : '#d2cab2';
  ctx.fillRect(0, 0, 256, 256);

  // Scuffs & damp border
  const rand = seeded(label.charCodeAt(0) * 97 + (anomalous ? 404 : 11));
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = anomalous
      ? `rgba(120,25,20,${0.05 + rand() * 0.14})`
      : `rgba(75,68,55,${0.04 + rand() * 0.12})`;
    ctx.fillRect(rand() * 256, rand() * 256, 6 + rand() * 22, 4 + rand() * 14);
  }

  ctx.strokeStyle = anomalous ? '#8f2923' : '#26312d';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 228, 228);

  ctx.fillStyle = anomalous ? '#c23a31' : '#1f2926';
  const mainFontSize = label.length >= 5 ? 60 : label.length >= 4 ? 72 : label.length >= 3 ? 80 : 92;
  ctx.font = `bold ${mainFontSize}px "IBM Plex Mono", "Noto Sans TC", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 112);

  ctx.fillStyle = anomalous ? '#9e4740' : '#3a3b32';
  const subFontSize = sub.length >= 9 ? 20 : sub.length >= 7 ? 22 : 26;
  ctx.font = `bold ${subFontSize}px "Noto Sans TC", sans-serif`;
  ctx.fillText(sub, 128, 198);

  return c;
}

export function createDetailTextures(maxAnisotropy: number): DetailTextureSet {
  const all: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(t: T): T => {
    all.push(t);
    return t;
  };

  // 1. Flyers collage (泛黃小廣告: 開鎖 / 通水管 / 搬家 / 禁堆雜物)
  const [flC, flCtx] = makeCanvas(512, 384);
  {
    flCtx.clearRect(0, 0, 512, 384);
    const cards = [
      { x: 18, y: 18, w: 148, h: 162, bg: '#d9d0b2', border: '#8a2f29', title: '24H 開鎖', line1: '急開鐵門・換鎖', line2: '02-2314-XXXX' },
      { x: 184, y: 26, w: 144, h: 150, bg: '#cbd6c4', border: '#29483b', title: '包通水管', line1: '馬桶阻塞・抓漏', line2: '隨叫隨到' },
      { x: 344, y: 12, w: 152, h: 170, bg: '#dfd4b6', border: '#5c4a2d', title: '誠徵搬家', line1: '公寓電梯・清運', line2: '價錢公道' },
      { x: 40, y: 204, w: 196, h: 152, bg: '#d6c6ad', border: '#752923', title: '禁止堆放雜物', line1: '逃生通道請保持暢通', line2: '安和公寓管委會' },
      { x: 262, y: 200, w: 222, h: 164, bg: '#cfc7b0', border: '#2c302e', title: '徵收舊冷氣', line1: '故障冰箱・鐵窗拆除', line2: '電：0912-XXX-817' },
    ];
    for (const c of cards) {
      flCtx.save();
      flCtx.translate(c.x + c.w / 2, c.y + c.h / 2);
      flCtx.rotate(((c.x % 7) - 3) * 0.02);
      flCtx.fillStyle = c.bg;
      flCtx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      flCtx.strokeStyle = c.border;
      flCtx.lineWidth = 4;
      flCtx.strokeRect(-c.w / 2 + 6, -c.h / 2 + 6, c.w - 12, c.h - 12);
      flCtx.fillStyle = c.border;
      flCtx.font = 'bold 22px "Noto Sans TC", sans-serif';
      flCtx.textAlign = 'center';
      flCtx.fillText(c.title, 0, -24);
      flCtx.fillStyle = '#2d2821';
      flCtx.font = '15px "Noto Sans TC", sans-serif';
      flCtx.fillText(c.line1, 0, 12);
      flCtx.font = 'bold 14px "IBM Plex Mono", monospace';
      flCtx.fillText(c.line2, 0, 44);
      // Tape pieces at top
      flCtx.fillStyle = 'rgba(218,200,152,0.72)';
      flCtx.fillRect(-24, -c.h / 2 - 6, 48, 14);
      flCtx.restore();
    }
  }

  // 2. Handwritten warning note (凌晨兩點後請勿應門)
  const [wnC, wnCtx] = makeCanvas(256, 320);
  {
    wnCtx.fillStyle = '#d9cfa8';
    wnCtx.fillRect(0, 0, 256, 320);
    wnCtx.fillStyle = '#9c2c24';
    wnCtx.fillRect(92, 0, 72, 22);
    wnCtx.strokeStyle = '#6f221d';
    wnCtx.lineWidth = 3;
    wnCtx.strokeRect(12, 24, 232, 280);
    wnCtx.fillStyle = '#1f1b16';
    wnCtx.font = 'bold 34px "Noto Serif TC", serif';
    wnCtx.textAlign = 'center';
    wnCtx.fillText('警 告', 128, 86);
    wnCtx.fillStyle = '#751c17';
    wnCtx.font = 'bold 26px "Noto Serif TC", serif';
    wnCtx.fillText('凌晨 2:17', 128, 142);
    wnCtx.fillText('無論誰敲門', 128, 188);
    wnCtx.fillText('請勿應門', 128, 234);
    wnCtx.fillStyle = '#332c22';
    wnCtx.font = '18px "Noto Serif TC", serif';
    wnCtx.fillText('本棟沒有 404', 128, 280);
  }

  // 3. Faded Taiwanese landscape scroll painting (老山水掛軸)
  const [scC, scCtx] = makeCanvas(256, 512);
  {
    scCtx.fillStyle = '#5a4e3d';
    scCtx.fillRect(0, 0, 256, 512);
    scCtx.fillStyle = '#c8be9d';
    scCtx.fillRect(22, 54, 212, 396);
    // Mist mountains
    scCtx.fillStyle = '#7e8173';
    scCtx.beginPath();
    scCtx.moveTo(22, 340);
    scCtx.lineTo(74, 210);
    scCtx.lineTo(132, 265);
    scCtx.lineTo(192, 165);
    scCtx.lineTo(234, 280);
    scCtx.lineTo(234, 380);
    scCtx.lineTo(22, 380);
    scCtx.closePath();
    scCtx.fill();
    scCtx.fillStyle = '#4e554d';
    scCtx.beginPath();
    scCtx.moveTo(22, 410);
    scCtx.lineTo(86, 305);
    scCtx.lineTo(164, 358);
    scCtx.lineTo(234, 290);
    scCtx.lineTo(234, 450);
    scCtx.lineTo(22, 450);
    scCtx.closePath();
    scCtx.fill();
    // Red seal stamp
    scCtx.fillStyle = '#8b241f';
    scCtx.fillRect(42, 108, 22, 22);
    // Damp stain on bottom
    const g = scCtx.createLinearGradient(0, 340, 0, 460);
    g.addColorStop(0, 'rgba(70,60,42,0)');
    g.addColorStop(1, 'rgba(65,52,36,0.55)');
    scCtx.fillStyle = g;
    scCtx.fillRect(22, 340, 212, 110);
    // Wooden roller bars
    scCtx.fillStyle = '#2d2219';
    scCtx.fillRect(0, 12, 256, 20);
    scCtx.fillRect(0, 476, 256, 22);
  }

  // 4. Vintage red/olive woven rug (Room 402)
  const [rgC, rgCtx] = makeCanvas(512, 384);
  {
    rgCtx.fillStyle = '#5c2623';
    rgCtx.fillRect(0, 0, 512, 384);
    rgCtx.strokeStyle = '#9c8353';
    rgCtx.lineWidth = 14;
    rgCtx.strokeRect(20, 20, 472, 344);
    rgCtx.strokeStyle = '#2a3c35';
    rgCtx.lineWidth = 8;
    rgCtx.strokeRect(42, 42, 428, 300);
    // Center medallion diamond
    rgCtx.fillStyle = '#38221e';
    rgCtx.beginPath();
    rgCtx.moveTo(256, 86);
    rgCtx.lineTo(392, 192);
    rgCtx.lineTo(256, 298);
    rgCtx.lineTo(120, 192);
    rgCtx.closePath();
    rgCtx.fill();
    rgCtx.strokeStyle = '#9a7e4a';
    rgCtx.lineWidth = 5;
    rgCtx.stroke();
    // Subtle woven noise
    const rand = seeded(40211);
    for (let y = 0; y < 384; y += 3) {
      rgCtx.fillStyle = `rgba(0,0,0,${rand() * 0.14})`;
      rgCtx.fillRect(0, y, 512, 1);
    }
  }

  // 5. Red fire hydrant cabinet door (消防栓)
  const [hyC, hyCtx] = makeCanvas(256, 384);
  {
    hyCtx.fillStyle = '#8b211c';
    hyCtx.fillRect(0, 0, 256, 384);
    hyCtx.strokeStyle = '#541210';
    hyCtx.lineWidth = 10;
    hyCtx.strokeRect(8, 8, 240, 368);
    // Upper inspection glass
    hyCtx.fillStyle = '#27302e';
    hyCtx.fillRect(42, 42, 172, 128);
    hyCtx.strokeStyle = '#c4c7c0';
    hyCtx.lineWidth = 4;
    hyCtx.strokeRect(42, 42, 172, 128);
    // White label
    hyCtx.fillStyle = '#ece6d4';
    hyCtx.font = 'bold 46px "Noto Sans TC", sans-serif';
    hyCtx.textAlign = 'center';
    hyCtx.fillText('消防栓', 128, 256);
    hyCtx.font = 'bold 20px "IBM Plex Mono", monospace';
    hyCtx.fillText('FIRE HOSE', 128, 296);
    hyCtx.fillStyle = '#b9b4a0';
    hyCtx.fillRect(198, 210, 18, 42);
  }

  // 6. Electric meter bank (台電老式圓形電錶)
  const [emC, emCtx] = makeCanvas(256, 256);
  {
    emCtx.fillStyle = '#363b38';
    emCtx.fillRect(0, 0, 256, 256);
    emCtx.strokeStyle = '#1f2321';
    emCtx.lineWidth = 10;
    emCtx.strokeRect(6, 6, 244, 244);
    // Round glass dial
    emCtx.fillStyle = '#d2ceb8';
    emCtx.beginPath();
    emCtx.arc(128, 122, 82, 0, Math.PI * 2);
    emCtx.fill();
    emCtx.strokeStyle = '#1b1f1d';
    emCtx.lineWidth = 6;
    emCtx.stroke();
    // Numeric kWh drum
    emCtx.fillStyle = '#1c1f1d';
    emCtx.fillRect(68, 92, 120, 32);
    emCtx.fillStyle = '#ebe4ce';
    emCtx.font = 'bold 20px "IBM Plex Mono", monospace';
    emCtx.textAlign = 'center';
    emCtx.fillText('040417', 128, 115);
    // Spinning aluminum disc
    emCtx.fillStyle = '#6f746f';
    emCtx.fillRect(76, 146, 104, 10);
    emCtx.fillStyle = '#2a2e2c';
    emCtx.font = 'bold 14px "Noto Sans TC", sans-serif';
    emCtx.fillText('安和電錶 kWh', 128, 182);
    emCtx.fillStyle = '#8b241d';
    emCtx.fillRect(114, 218, 28, 14);
  }

  // 7. Daoist sealing talisman (黃紙朱砂符咒 + 紅封條)
  const [tlC, tlCtx] = makeCanvas(128, 384);
  {
    tlCtx.fillStyle = '#cfb45a';
    tlCtx.fillRect(0, 0, 128, 384);
    tlCtx.strokeStyle = '#991e1a';
    tlCtx.lineWidth = 5;
    tlCtx.strokeRect(10, 10, 108, 364);
    // Stylized vermilion calligraphic strokes
    tlCtx.fillStyle = '#991e1a';
    tlCtx.font = 'bold 46px "Noto Serif TC", serif';
    tlCtx.textAlign = 'center';
    tlCtx.fillText('敕', 64, 72);
    tlCtx.fillText('令', 64, 132);
    tlCtx.fillText('封', 64, 206);
    tlCtx.fillText('門', 64, 272);
    tlCtx.lineWidth = 7;
    tlCtx.beginPath();
    tlCtx.moveTo(32, 300);
    tlCtx.bezierCurveTo(96, 314, 26, 336, 98, 348);
    tlCtx.stroke();
    // Stained edges
    const rand = seeded(40499);
    for (let i = 0; i < 40; i++) {
      tlCtx.fillStyle = `rgba(92,66,24,${rand() * 0.25})`;
      tlCtx.fillRect(rand() * 128, rand() * 384, 10 + rand() * 18, 8 + rand() * 16);
    }
  }

  // 8. 1998.11.04 Old yellowed newspaper sheet
  const [npC, npCtx] = makeCanvas(384, 512);
  {
    npCtx.fillStyle = '#cec4a5';
    npCtx.fillRect(0, 0, 384, 512);
    npCtx.fillStyle = '#25211b';
    npCtx.fillRect(20, 22, 344, 52);
    npCtx.fillStyle = '#e4dbc1';
    npCtx.font = 'bold 28px "Noto Serif TC", serif';
    npCtx.textAlign = 'center';
    npCtx.fillText('社會晚報 · 1998.11.04', 192, 57);
    npCtx.fillStyle = '#1f1a15';
    npCtx.font = 'bold 34px "Noto Serif TC", serif';
    npCtx.fillText('安和公寓男子離奇失蹤', 192, 126);
    npCtx.fillStyle = '#6f221d';
    npCtx.font = 'bold 18px "Noto Sans TC", sans-serif';
    npCtx.fillText('住戶稱凌晨 2:17 曾聽見陌生敲門聲', 192, 166);
    // Fake columns of newsprint lines
    npCtx.fillStyle = 'rgba(42,36,28,0.68)';
    for (let col = 0; col < 3; col++) {
      const x = 26 + col * 116;
      for (let row = 0; row < 20; row++) {
        const len = 84 + ((row * 17 + col * 31) % 16);
        npCtx.fillRect(x, 204 + row * 14, len, 4);
      }
    }
  }

  // 9. Caretaker Key Rack Board (管理室鑰匙板 — 404 slot circled empty!)
  const [kbC, kbCtx] = makeCanvas(384, 256);
  {
    kbCtx.fillStyle = '#3f3023';
    kbCtx.fillRect(0, 0, 384, 256);
    kbCtx.strokeStyle = '#1e160f';
    kbCtx.lineWidth = 10;
    kbCtx.strokeRect(6, 6, 372, 244);
    kbCtx.fillStyle = '#dcd3b7';
    kbCtx.font = 'bold 20px "Noto Sans TC", sans-serif';
    kbCtx.textAlign = 'center';
    kbCtx.fillText('安和公寓 · 住戶備用鑰匙', 192, 36);
    const units = ['101', '102', '201', '202', '301', '302', '401', '402', '403', '404'];
    units.forEach((u, idx) => {
      const col = idx % 5;
      const row = Math.floor(idx / 5);
      const x = 48 + col * 72;
      const y = 84 + row * 94;
      kbCtx.fillStyle = u === '404' ? '#9e2620' : '#d2c8aa';
      kbCtx.fillRect(x - 22, y - 22, 44, 22);
      kbCtx.fillStyle = u === '404' ? '#fff0ec' : '#241e18';
      kbCtx.font = 'bold 14px "IBM Plex Mono", monospace';
      kbCtx.fillText(u, x, y - 6);
      // Peg circle
      kbCtx.fillStyle = '#1c1712';
      kbCtx.beginPath();
      kbCtx.arc(x, y + 18, 5, 0, Math.PI * 2);
      kbCtx.fill();
      if (u === '404') {
        kbCtx.strokeStyle = '#b92b24';
        kbCtx.lineWidth = 3;
        kbCtx.beginPath();
        kbCtx.arc(x, y + 16, 26, 0, Math.PI * 2);
        kbCtx.stroke();
      } else {
        // Painted brass key hanging
        kbCtx.fillStyle = '#b5924a';
        kbCtx.beginPath();
        kbCtx.arc(x, y + 26, 8, 0, Math.PI * 2);
        kbCtx.fill();
        kbCtx.fillRect(x - 3, y + 32, 6, 28);
        kbCtx.fillRect(x + 2, y + 48, 8, 5);
      }
    });
  }

  // 10. Damp wall cancer / rust water-stain decal (transparent PNG-style canvas)
  const [grC, grCtx] = makeCanvas(256, 256);
  {
    grCtx.clearRect(0, 0, 256, 256);
    const rand = seeded(7711);
    for (let i = 0; i < 90; i++) {
      const rx = 128 + (rand() - 0.5) * 180;
      const ry = 128 + (rand() - 0.5) * 180;
      const rad = 8 + rand() * 34;
      const g = grCtx.createRadialGradient(rx, ry, 2, rx, ry, rad);
      g.addColorStop(0, `rgba(46,38,29,${0.08 + rand() * 0.14})`);
      g.addColorStop(1, 'rgba(46,38,29,0)');
      grCtx.fillStyle = g;
      grCtx.beginPath();
      grCtx.arc(rx, ry, rad, 0, Math.PI * 2);
      grCtx.fill();
    }
    // Vertical drip streaks
    for (let d = 0; d < 14; d++) {
      const x = 30 + rand() * 196;
      const len = 45 + rand() * 130;
      const g = grCtx.createLinearGradient(x, 20, x, 20 + len);
      g.addColorStop(0, 'rgba(54,42,30,0.34)');
      g.addColorStop(1, 'rgba(54,42,30,0)');
      grCtx.fillStyle = g;
      grCtx.fillRect(x, 20, 3 + rand() * 4, len);
    }
  }

  // 11. Subtle corner cobweb decal
  const [cwC, cwCtx] = makeCanvas(256, 256);
  {
    cwCtx.clearRect(0, 0, 256, 256);
    cwCtx.strokeStyle = 'rgba(205,204,194,0.38)';
    cwCtx.lineWidth = 1.6;
    for (let a = 0; a <= 6; a++) {
      const ang = (a / 6) * (Math.PI / 2);
      cwCtx.beginPath();
      cwCtx.moveTo(0, 0);
      cwCtx.lineTo(Math.cos(ang) * 245, Math.sin(ang) * 245);
      cwCtx.stroke();
    }
    for (let r = 36; r < 225; r += 30) {
      cwCtx.beginPath();
      for (let a = 0; a <= 6; a++) {
        const ang = (a / 6) * (Math.PI / 2);
        const sag = r * (0.94 + (a % 2) * 0.06);
        const px = Math.cos(ang) * sag;
        const py = Math.sin(ang) * sag;
        if (a === 0) cwCtx.moveTo(px, py);
        else cwCtx.lineTo(px, py);
      }
      cwCtx.stroke();
    }
  }

  // 12. AC outdoor unit metal louver grille
  const [acC, acCtx] = makeCanvas(256, 192);
  {
    acCtx.fillStyle = '#a4a397';
    acCtx.fillRect(0, 0, 256, 192);
    acCtx.strokeStyle = '#4e504b';
    acCtx.lineWidth = 8;
    acCtx.strokeRect(4, 4, 248, 184);
    // Circular fan grille on left
    acCtx.fillStyle = '#1b1d1b';
    acCtx.beginPath();
    acCtx.arc(92, 96, 68, 0, Math.PI * 2);
    acCtx.fill();
    acCtx.strokeStyle = '#6c6e69';
    acCtx.lineWidth = 3;
    for (let r = 18; r <= 68; r += 16) {
      acCtx.beginPath();
      acCtx.arc(92, 96, r, 0, Math.PI * 2);
      acCtx.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      acCtx.beginPath();
      acCtx.moveTo(92, 96);
      acCtx.lineTo(92 + Math.cos(a) * 68, 96 + Math.sin(a) * 68);
      acCtx.stroke();
    }
    // Right louvers & rust streaks
    acCtx.fillStyle = '#6e7069';
    for (let y = 30; y < 164; y += 14) {
      acCtx.fillRect(184, y, 48, 5);
    }
    acCtx.fillStyle = 'rgba(110,65,36,0.38)';
    acCtx.fillRect(18, 132, 220, 48);
  }

  // 13. Floor 404 Sanctum chalk & vermilion sealing circle
  const [slC, slCtx] = makeCanvas(512, 512);
  {
    slCtx.clearRect(0, 0, 512, 512);
    slCtx.strokeStyle = 'rgba(155,34,28,0.8)';
    slCtx.lineWidth = 10;
    slCtx.beginPath();
    slCtx.arc(256, 256, 224, 0, Math.PI * 2);
    slCtx.stroke();

    slCtx.lineWidth = 4;
    slCtx.beginPath();
    slCtx.arc(256, 256, 186, 0, Math.PI * 2);
    slCtx.stroke();

    // Inner octagram bars
    for (let k = 0; k < 2; k++) {
      slCtx.save();
      slCtx.translate(256, 256);
      slCtx.rotate((k * Math.PI) / 4);
      slCtx.strokeStyle = 'rgba(195,180,150,0.58)';
      slCtx.lineWidth = 4;
      slCtx.strokeRect(-124, -124, 248, 248);
      slCtx.restore();
    }
    // Cardinal sealing characters
    slCtx.fillStyle = 'rgba(182,42,34,0.85)';
    slCtx.font = 'bold 42px "Noto Serif TC", serif';
    slCtx.textAlign = 'center';
    slCtx.textBaseline = 'middle';
    slCtx.fillText('鎮', 256, 56);
    slCtx.fillText('封', 256, 456);
    slCtx.fillText('靜', 56, 256);
    slCtx.fillText('斷', 456, 256);
    slCtx.font = 'bold 34px "IBM Plex Mono", monospace';
    slCtx.fillText('1998.11.04 · 02:17', 256, 256);
  }

  // 14. Welcome / Rubber door mat
  const [mtC, mtCtx] = makeCanvas(256, 128);
  {
    mtCtx.fillStyle = '#5f2521';
    mtCtx.fillRect(0, 0, 256, 128);
    mtCtx.strokeStyle = '#998258';
    mtCtx.lineWidth = 8;
    mtCtx.strokeRect(10, 10, 236, 108);
    mtCtx.fillStyle = '#d3c49d';
    mtCtx.font = 'bold 34px "Noto Serif TC", serif';
    mtCtx.textAlign = 'center';
    mtCtx.textBaseline = 'middle';
    mtCtx.fillText('出 入 平 安', 128, 66);
  }

  // 15. Fire extinguisher enamel sign
  const [fsC, fsCtx] = makeCanvas(128, 192);
  {
    fsCtx.fillStyle = '#91221c';
    fsCtx.fillRect(0, 0, 128, 192);
    fsCtx.strokeStyle = '#ece6d4';
    fsCtx.lineWidth = 6;
    fsCtx.strokeRect(8, 8, 112, 176);
    fsCtx.fillStyle = '#f2ebda';
    fsCtx.font = 'bold 34px "Noto Sans TC", sans-serif';
    fsCtx.textAlign = 'center';
    fsCtx.fillText('滅', 64, 62);
    fsCtx.fillText('火', 64, 110);
    fsCtx.fillText('器', 64, 158);
  }

  // 16. Stairwell No Smoking / Lights off sign
  const [nsC, nsCtx] = makeCanvas(256, 128);
  {
    nsCtx.fillStyle = '#d8d0b8';
    nsCtx.fillRect(0, 0, 256, 128);
    nsCtx.strokeStyle = '#7d221c';
    nsCtx.lineWidth = 8;
    nsCtx.strokeRect(6, 6, 244, 116);
    nsCtx.fillStyle = '#7d221c';
    nsCtx.font = 'bold 28px "Noto Sans TC", sans-serif';
    nsCtx.textAlign = 'center';
    nsCtx.fillText('樓梯間請勿吸菸', 128, 52);
    nsCtx.fillStyle = '#252a27';
    nsCtx.font = 'bold 22px "Noto Sans TC", sans-serif';
    nsCtx.fillText('請隨手關燈・保持安靜', 128, 94);
  }

  // 17. Faded wooden shrine tablet reading ONLY "404" (fictional altar centerpiece)
  const [tbC, tbCtx] = makeCanvas(192, 448);
  {
    tbCtx.fillStyle = '#3b2419';
    tbCtx.fillRect(0, 0, 192, 448);
    const rand = seeded(40417);
    for (let i = 0; i < 65; i++) {
      tbCtx.fillStyle = `rgba(22,12,8,${0.12 + rand() * 0.25})`;
      tbCtx.fillRect(rand() * 192, 0, 2 + rand() * 6, 448);
    }
    // Inner dark recessed panel
    tbCtx.fillStyle = '#24150f';
    tbCtx.fillRect(26, 36, 140, 356);
    tbCtx.strokeStyle = '#6f5133';
    tbCtx.lineWidth = 4;
    tbCtx.strokeRect(26, 36, 140, 356);
    // Faint faded gold-ochre ONLY "404" vertically
    tbCtx.fillStyle = 'rgba(196, 168, 108, 0.72)';
    tbCtx.font = 'bold 88px "Noto Serif TC", "IBM Plex Mono", serif';
    tbCtx.textAlign = 'center';
    tbCtx.textBaseline = 'middle';
    tbCtx.fillText('4', 96, 128);
    tbCtx.fillText('0', 96, 224);
    tbCtx.fillText('4', 96, 320);
    // Subtle soot/wear streaks
    const g = tbCtx.createLinearGradient(0, 260, 0, 448);
    g.addColorStop(0, 'rgba(15,10,8,0)');
    g.addColorStop(1, 'rgba(12,8,6,0.52)');
    tbCtx.fillStyle = g;
    tbCtx.fillRect(0, 260, 192, 188);
  }

  // 18. 1998 中元普渡 old photo (offering table, extra bowls/chopsticks, paper boat)
  const [ppC, ppCtx] = makeCanvas(512, 384);
  {
    ppCtx.fillStyle = '#cec3a4';
    ppCtx.fillRect(0, 0, 512, 384);
    // Photo inner frame
    ppCtx.fillStyle = '#2c2720';
    ppCtx.fillRect(18, 18, 476, 314);
    // Arcade dusk sky strip
    ppCtx.fillStyle = '#4f4a3d';
    ppCtx.fillRect(18, 18, 476, 118);
    // Concrete column
    ppCtx.fillStyle = '#6c6655';
    ppCtx.fillRect(42, 18, 56, 314);
    ppCtx.fillRect(416, 18, 52, 314);
    // Offering table with cloth
    ppCtx.fillStyle = '#8b2f27';
    ppCtx.fillRect(114, 194, 286, 112);
    ppCtx.fillStyle = '#a89f82';
    ppCtx.fillRect(110, 182, 294, 18);
    // Bowls & incense burner on table
    ppCtx.fillStyle = '#dfd8c3';
    ppCtx.beginPath(); ppCtx.arc(170, 174, 14, 0, Math.PI * 2); ppCtx.fill();
    ppCtx.beginPath(); ppCtx.arc(216, 174, 14, 0, Math.PI * 2); ppCtx.fill();
    ppCtx.fillStyle = '#b69754';
    ppCtx.fillRect(252, 152, 36, 30);
    // Extra lone bowl & chopsticks circled faintly in red ink at edge
    ppCtx.fillStyle = '#e7dfd0';
    ppCtx.beginPath(); ppCtx.arc(348, 172, 15, 0, Math.PI * 2); ppCtx.fill();
    ppCtx.strokeStyle = '#d1c29f';
    ppCtx.lineWidth = 3;
    ppCtx.beginPath(); ppCtx.moveTo(334, 144); ppCtx.lineTo(364, 162); ppCtx.stroke();
    // Folded paper boat silhouette resting near edge
    ppCtx.fillStyle = '#dcd0ad';
    ppCtx.beginPath();
    ppCtx.moveTo(318, 250);
    ppCtx.lineTo(382, 250);
    ppCtx.lineTo(368, 272);
    ppCtx.lineTo(330, 272);
    ppCtx.closePath();
    ppCtx.fill();
    ppCtx.beginPath();
    ppCtx.moveTo(350, 224);
    ppCtx.lineTo(364, 250);
    ppCtx.lineTo(336, 250);
    ppCtx.closePath();
    ppCtx.fill();
    // Subtle red marker circle on extra bowl + paper boat
    ppCtx.strokeStyle = 'rgba(155,34,26,0.78)';
    ppCtx.lineWidth = 4;
    ppCtx.beginPath(); ppCtx.arc(348, 170, 26, 0, Math.PI * 2); ppCtx.stroke();
    ppCtx.beginPath(); ppCtx.arc(350, 252, 38, 0, Math.PI * 2); ppCtx.stroke();
    // Caption strip
    ppCtx.fillStyle = '#2d261e';
    ppCtx.font = 'bold 20px "Noto Serif TC", serif';
    ppCtx.textAlign = 'center';
    ppCtx.fillText('1998 中元普渡 · 多出的碗筷與紙船', 256, 358);
  }

  // 19. 1998 中元普渡 old red faded notice
  const [pnC, pnCtx] = makeCanvas(384, 512);
  {
    pnCtx.fillStyle = '#b98374';
    pnCtx.fillRect(0, 0, 384, 512);
    const rand = seeded(199807);
    for (let i = 0; i < 80; i++) {
      pnCtx.fillStyle = `rgba(90,62,48,${0.05 + rand() * 0.14})`;
      pnCtx.fillRect(rand() * 384, rand() * 512, 12 + rand() * 34, 10 + rand() * 28);
    }
    pnCtx.strokeStyle = '#4e1f19';
    pnCtx.lineWidth = 8;
    pnCtx.strokeRect(18, 18, 348, 476);
    pnCtx.fillStyle = '#2e120f';
    pnCtx.font = 'bold 34px "Noto Serif TC", serif';
    pnCtx.textAlign = 'center';
    pnCtx.fillText('安和公寓普渡公告', 192, 84);
    pnCtx.font = 'bold 20px "Noto Serif TC", serif';
    pnCtx.fillText('民國 87 年（1998）農曆七月', 192, 134);
    pnCtx.textAlign = 'left';
    pnCtx.font = '19px "Noto Sans TC", sans-serif';
    pnCtx.fillText('一、統一於一樓騎樓朝外設案。', 42, 200);
    pnCtx.fillText('二、備臉盆、毛巾與供品。', 42, 246);
    pnCtx.fillText('三、普渡完畢請各自收齊餐具。', 42, 292);
    // Creepy handwritten ink addition at bottom
    pnCtx.fillStyle = '#1f1512';
    pnCtx.font = 'bold 22px "Noto Serif TC", serif';
    pnCtx.fillText('※ 今年又多出一副碗筷', 46, 392);
    pnCtx.fillText('　 沒有人認領。', 46, 432);
  }

  // 20. Talisman reverse bearing handwritten 林佑安
  const [tbkC, tbkCtx] = makeCanvas(160, 448);
  {
    tbkCtx.fillStyle = '#c8af62';
    tbkCtx.fillRect(0, 0, 160, 448);
    const rand = seeded(40402);
    for (let i = 0; i < 65; i++) {
      tbkCtx.fillStyle = `rgba(98,74,34,${rand() * 0.22})`;
      tbkCtx.fillRect(rand() * 160, rand() * 448, 10 + rand() * 20, 8 + rand() * 18);
    }
    tbkCtx.strokeStyle = 'rgba(130,36,28,0.22)';
    tbkCtx.lineWidth = 4;
    tbkCtx.strokeRect(12, 12, 136, 424);
    // Bleed-through ink calligraphy on reverse: 林佑安
    tbkCtx.fillStyle = 'rgba(42,20,16,0.88)';
    tbkCtx.font = 'bold 54px "Noto Serif TC", serif';
    tbkCtx.textAlign = 'center';
    tbkCtx.textBaseline = 'middle';
    tbkCtx.fillText('林', 80, 140);
    tbkCtx.fillText('佑', 80, 224);
    tbkCtx.fillText('安', 80, 308);
  }

  // 21. Aged dark Yin-style resident ledger cover texture
  const [yrC, yrCtx] = makeCanvas(384, 512);
  {
    yrCtx.fillStyle = '#2c251d';
    yrCtx.fillRect(0, 0, 384, 512);
    // Binding stitch marks on right edge (traditional thread-bound book)
    yrCtx.strokeStyle = '#9c8a66';
    yrCtx.lineWidth = 3;
    for (let y = 54; y < 470; y += 68) {
      yrCtx.beginPath();
      yrCtx.moveTo(352, y);
      yrCtx.lineTo(352, y + 36);
      yrCtx.stroke();
    }
    // Aged title slip on left
    yrCtx.fillStyle = '#c8b893';
    yrCtx.fillRect(46, 54, 88, 286);
    yrCtx.strokeStyle = '#5e1f1a';
    yrCtx.lineWidth = 3;
    yrCtx.strokeRect(52, 60, 76, 274);
    yrCtx.fillStyle = '#241512';
    yrCtx.font = 'bold 42px "Noto Serif TC", serif';
    yrCtx.textAlign = 'center';
    yrCtx.fillText('住', 90, 118);
    yrCtx.fillText('戶', 90, 178);
    yrCtx.fillText('名', 90, 238);
    yrCtx.fillText('冊', 90, 298);
    // Faint dark red stamp at corner
    yrCtx.strokeStyle = 'rgba(138,32,26,0.72)';
    yrCtx.lineWidth = 4;
    yrCtx.strokeRect(212, 388, 86, 86);
    yrCtx.fillStyle = 'rgba(138,32,26,0.75)';
    yrCtx.font = 'bold 28px "IBM Plex Mono", monospace';
    yrCtx.fillText('404', 255, 442);
  }

  // Dynamic Water Tower stairwell notice board canvas/texture
  const [wtNoticeCanvas] = makeCanvas(512, 352);
  const wtNoticeMap = track(toTex(wtNoticeCanvas, maxAnisotropy));
  drawWtNoticeCanvas(wtNoticeCanvas, wtNoticeMap, 0);

  return {
    flyersMap: track(toTex(flC, maxAnisotropy)),
    warningNoteMap: track(toTex(wnC, maxAnisotropy)),
    scrollArtMap: track(toTex(scC, maxAnisotropy)),
    rugPatternMap: track(toTex(rgC, maxAnisotropy)),
    hydrantMap: track(toTex(hyC, maxAnisotropy)),
    electricMeterMap: track(toTex(emC, maxAnisotropy)),
    talismanMap: track(toTex(tlC, maxAnisotropy)),
    newspaperMap: track(toTex(npC, maxAnisotropy)),
    keyBoardMap: track(toTex(kbC, maxAnisotropy)),
    grimeDecalMap: track(toTex(grC, maxAnisotropy)),
    cobwebMap: track(toTex(cwC, maxAnisotropy)),
    acVentMap: track(toTex(acC, maxAnisotropy)),
    sealCircleMap: track(toTex(slC, maxAnisotropy)),
    floor1FMap: track(toTex(makeFloorSignCanvas('1F', '大廳・樓梯往2F'), maxAnisotropy)),
    floor2FMap: track(toTex(makeFloorSignCanvas('2F', '201・202 室（上鎖）'), maxAnisotropy)),
    floor3FMap: track(toTex(makeFloorSignCanvas('3F', '301・302 室（上鎖）'), maxAnisotropy)),
    floor4FMap: track(toTex(makeFloorSignCanvas('4F', '401・402・403'), maxAnisotropy)),
    floorRFMap: track(toTex(makeFloorSignCanvas('RF', '頂樓・白鐵水塔'), maxAnisotropy)),
    floorWTMap: track(toTex(makeFloorSignCanvas('WT', '水塔樓梯間・需鑰匙'), maxAnisotropy)),
    floor404Map: track(toTex(makeFloorSignCanvas('404', '不存在的樓層', true), maxAnisotropy)),
    floorClosed23Map: track(toTex(makeFloorSignCanvas('↑2F', '往二、三、四樓'), maxAnisotropy)),
    corridorGuideMap: track(toTex(makeFloorSignCanvas('← 4F', '401・402・403 室'), maxAnisotropy)),
    matWelcomeMap: track(toTex(mtC, maxAnisotropy)),
    fireSignMap: track(toTex(fsC, maxAnisotropy)),
    noSmokingMap: track(toTex(nsC, maxAnisotropy)),
    wtNoticeCanvas,
    wtNoticeMap,
    tablet404Map: track(toTex(tbC, maxAnisotropy)),
    puduPhotoMap: track(toTex(ppC, maxAnisotropy)),
    puduNoticeMap: track(toTex(pnC, maxAnisotropy)),
    talismanBackMap: track(toTex(tbkC, maxAnisotropy)),
    yinRosterMap: track(toTex(yrC, maxAnisotropy)),
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
