import * as THREE from 'three';

interface FootprintEntry {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  age: number;
  targetOpacity: number;
}

/**
 * Generates high-resolution wet blood footprint PBR textures (color, alpha,
 * normal, roughness) on HTML5 Canvas so every print reads cleanly with glossy
 * wet specular sheen when swept by the player's flashlight — zero external assets.
 */
function createBloodFootprintTextures(
  isRight: boolean,
  maxAnisotropy: number,
): {
  map: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const W = 256;
  const H = 512;

  const mk = () => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    return { c, ctx: c.getContext('2d')! };
  };

  const colorC = mk();
  const alphaC = mk();
  const roughC = mk();
  const heightC = mk();

  // Base fill
  colorC.ctx.fillStyle = '#380706';
  colorC.ctx.fillRect(0, 0, W, H);
  alphaC.ctx.fillStyle = '#000';
  alphaC.ctx.fillRect(0, 0, W, H);
  roughC.ctx.fillStyle = '#d4d4d4';
  roughC.ctx.fillRect(0, 0, W, H);
  heightC.ctx.fillStyle = '#000';
  heightC.ctx.fillRect(0, 0, W, H);

  const drawPrint = (
    ctx: CanvasRenderingContext2D,
    fillPrimary: string,
    fillEdge: string,
    smearAlpha: number,
  ) => {
    ctx.save();
    if (isRight) {
      ctx.translate(W, 0);
      ctx.scale(-1, 1);
    }

    // Soft outer smudge halo
    const drawBlob = (x: number, y: number, rx: number, ry: number, rot: number, f: string) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = f;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    // Heel (bottom of texture -> rear of foot)
    drawBlob(126, 408, 52, 68, -0.05, fillEdge);
    drawBlob(126, 406, 42, 56, -0.04, fillPrimary);

    // Outer lateral bridge along sole arch (authentic barefoot/sock shape)
    drawBlob(92, 304, 24, 72, 0.14, fillEdge);
    drawBlob(95, 302, 16, 62, 0.14, fillPrimary);

    // Ball of foot
    drawBlob(132, 206, 72, 68, -0.08, fillEdge);
    drawBlob(132, 208, 58, 54, -0.08, fillPrimary);

    // Five realistic toe impressions (big toe on medial right side for left foot)
    const toes: [number, number, number, number, number][] = [
      [172, 102, 26, 36, -0.06], // Big toe
      [126, 94, 17, 26, -0.02],
      [96, 104, 15, 22, 0.08],
      [70, 122, 13, 19, 0.16],
      [48, 146, 11, 16, 0.24], // Pinky toe
    ];
    for (const [tx, ty, rx, ry, rot] of toes) {
      drawBlob(tx, ty, rx + 3, ry + 3, rot, fillEdge);
      drawBlob(tx, ty, rx, ry, rot, fillPrimary);
    }

    // Subtle organic blood droplets & micro-smears
    ctx.globalAlpha = smearAlpha;
    const specks: [number, number, number][] = [
      [182, 162, 7],
      [56, 245, 5],
      [176, 326, 6],
      [158, 456, 4],
      [78, 378, 5],
      [148, 148, 8],
    ];
    for (const [sx, sy, sr] of specks) {
      drawBlob(sx, sy, sr, sr * 1.4, 0.1, fillEdge);
    }
    ctx.restore();
  };

  drawPrint(colorC.ctx, '#2f0504', '#580d0b', 0.85);
  // Dark arterial streaks across wet sole
  colorC.ctx.fillStyle = 'rgba(24, 2, 2, 0.42)';
  colorC.ctx.fillRect(40, 180, 180, 26);
  colorC.ctx.fillRect(60, 385, 130, 18);

  drawPrint(alphaC.ctx, 'rgba(255,255,255,0.94)', 'rgba(205,205,205,0.56)', 0.52);
  drawPrint(roughC.ctx, '#2a2a2a', '#7c7c7c', 0.5); // Wet center glints, outer rim matte
  drawPrint(heightC.ctx, '#d6d6d6', '#7a7a7a', 0.35);

  // Derive subtle tangent-space normal map from height canvas
  const hData = heightC.ctx.getImageData(0, 0, W, H).data;
  const nC = mk();
  const nImg = nC.ctx.createImageData(W, H);
  const strength = 2.4;
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const idx = (y * W + x) * 4;
      const hL = hData[(y * W + (x - 1)) * 4] / 255;
      const hR = hData[(y * W + (x + 1)) * 4] / 255;
      const hU = hData[((y - 1) * W + x) * 4] / 255;
      const hD = hData[((y + 1) * W + x) * 4] / 255;
      const nx = (hL - hR) * strength;
      const ny = (hU - hD) * strength;
      const nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nImg.data[idx] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  nC.ctx.putImageData(nImg, 0, 0);

  const aniso = Math.min(8, Math.max(1, maxAnisotropy));
  const finish = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = aniso;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: finish(colorC.c, true),
    alphaMap: finish(alphaC.c, false),
    roughnessMap: finish(roughC.c, false),
    normalMap: finish(nC.c, false),
  };
}

/**
 * Slow-developing 4F blood footprint horror event.
 * - Starts ONLY after the player opens the 4F door (`door_4f_hall`).
 * - Begins with a calm delay so the corridor initially appears completely normal.
 * - Spawns strictly 2–3 floor-grounded PBR blood footprints per batch at irregular intervals.
 * - Every footprint's toes orient directly TOWARD the player, creating the sensation of an
 *   unseen presence slowly approaching through the corridor.
 * - Continues indefinitely (including while turning, moving, using flashlight, or looping
 *   in the Water Tower stairwell). No jump scares, no monster spawn.
 */
export class BloodFootprintSystem {
  public readonly group = new THREE.Group();
  private readonly floorY = 3.6;
  private readonly maxPrints = 72;
  private readonly entries: FootprintEntry[] = [];
  private readonly geo: THREE.PlaneGeometry;
  private readonly leftTex: ReturnType<typeof createBloodFootprintTextures>;
  private readonly rightTex: ReturnType<typeof createBloodFootprintTextures>;

  private active = false;
  private nextBatchTimer = 0;
  private totalSpawned = 0;
  private batchCount = 0;
  private lastBatchSize = 0;
  private loop4Chase = false;
  private loop4Batches = 0;

  // Approaching trail cursor inside walkable 4F corridor
  private cursorX = -0.5;
  private cursorZ = -9.4;
  private stepIsLeft = true;

  constructor(maxAnisotropy: number) {
    this.group.name = 'Floor4F_BloodFootprints';
    // Realistic adult foot size: 0.125m wide x 0.285m long
    this.geo = new THREE.PlaneGeometry(0.125, 0.285);
    this.geo.rotateX(-Math.PI / 2); // Lie perfectly flat on XZ floor, toes toward -Z in local space
    this.leftTex = createBloodFootprintTextures(false, maxAnisotropy);
    this.rightTex = createBloodFootprintTextures(true, maxAnisotropy);
  }

  public start() {
    if (this.active) return;
    this.active = true;
    // Initial calm delay so opening the 4F door looks completely normal at first
    this.nextBatchTimer = 7.5 + Math.random() * 4.5;
    this.cursorX = -0.52;
    this.cursorZ = -9.4;
    this.stepIsLeft = true;
  }

  public setLoop4Chase(enabled: boolean) {
    this.loop4Chase = enabled;
    if (enabled) {
      this.loop4Batches = 0;
      this.active = true;
      // Place cursor near far corridor end or stair-hall entrance so player watches 2-3 prints appear & approach
      this.cursorX = -0.48;
      this.cursorZ = -7.6;
      this.nextBatchTimer = 2.0;
    }
  }

  public getLoop4Batches(): number {
    return this.loop4Batches;
  }

  /** Place a few subtle blood footprints on Loop 3 without starting continuous approach yet */
  public seedSparsePrints(count: number, playerX: number, playerZ: number) {
    const startZ = -6.8;
    this.cursorX = -0.5;
    this.cursorZ = startZ;
    this.spawnBatch(Math.max(2, Math.min(3, count)), playerX, playerZ, 0, 1);
  }

  public getNearestDistanceTo(x: number, z: number): number {
    let min = Infinity;
    for (const e of this.entries) {
      const d = Math.hypot(e.mesh.position.x - x, e.mesh.position.z - z);
      if (d < min) min = d;
    }
    return min;
  }

  public reset() {
    this.active = false;
    this.loop4Chase = false;
    this.loop4Batches = 0;
    this.nextBatchTimer = 0;
    this.totalSpawned = 0;
    this.batchCount = 0;
    this.lastBatchSize = 0;
    this.cursorX = -0.52;
    this.cursorZ = -9.4;
    this.stepIsLeft = true;
    for (const e of this.entries) {
      this.group.remove(e.mesh);
      e.mat.dispose();
    }
    this.entries.length = 0;
  }

  public getStats(): {
    active: boolean;
    totalSpawned: number;
    batchCount: number;
    lastBatchSize: number;
    cursorX: number;
    cursorZ: number;
  } {
    return {
      active: this.active,
      totalSpawned: this.totalSpawned,
      batchCount: this.batchCount,
      lastBatchSize: this.lastBatchSize,
      cursorX: this.cursorX,
      cursorZ: this.cursorZ,
    };
  }

  /**
   * Advance the event timer. Returns true if a new batch just spawned so the engine
   * can optionally play a very faint wet step sound when the player is on 4F.
   */
  public update(
    dt: number,
    playerX: number,
    playerZ: number,
    playerForwardX: number,
    playerForwardZ: number,
    inLoop: boolean,
  ): boolean {
    // Fade in newly spawned footprints smoothly
    for (const e of this.entries) {
      e.age += dt;
      const t = Math.min(1, e.age / 0.9);
      e.mat.opacity = e.targetOpacity * t;
    }

    if (!this.active) return false;

    this.nextBatchTimer -= dt;
    if (this.nextBatchTimer > 0) return false;

    // Schedule next irregular interval (5.2..11.8s normal; 2.8..4.0s tense pacing during Loop 4 approach)
    if (this.loop4Chase) {
      this.nextBatchTimer = 2.8 + Math.random() * 1.2;
      this.loop4Batches += 1;
    } else {
      const loopSpeedup = inLoop ? 0.8 : 1.0;
      this.nextBatchTimer = (5.2 + Math.random() * 6.6) * loopSpeedup;
    }

    // Strictly spawn 2 or 3 footprints per batch
    const count = Math.random() < 0.52 ? 2 : 3;
    this.spawnBatch(count, playerX, playerZ, playerForwardX, playerForwardZ);
    return true;
  }

  private clampTo4FWalkable(x: number, z: number): { x: number; z: number } {
    // Inside stair hall (z >= 2.15), allow X across [-1.3, 3.35] so trail can turn toward WT doorway!
    const cz = THREE.MathUtils.clamp(z, -9.6, 4.05);
    const maxX = cz >= 2.15 ? 3.35 : 0.35;
    const cx = THREE.MathUtils.clamp(x, -1.32, maxX);
    return { x: cx, z: cz };
  }

  private spawnBatch(
    count: number,
    playerX: number,
    playerZ: number,
    playerForwardX: number,
    playerForwardZ: number,
  ) {
    // Target point on 4F floor (clamp player's position to 4F corridor/hall if player is elsewhere)
    const target = this.clampTo4FWalkable(playerX, playerZ);
    const distToTarget = Math.hypot(target.x - this.cursorX, target.z - this.cursorZ);

    // If previous trail caught up right next to the player, reposition cursor to a fresh
    // ghostly origin behind/far from the player UNLESS in Loop 4 approach (where catching up triggers blackout).
    if (!this.loop4Chase && distToTarget < 1.15) {
      const farZ = target.z > -3.0 ? -9.4 + Math.random() * 1.4 : 3.6 - Math.random() * 0.8;
      // Bias origin away from what player is currently looking at when possible
      const candidateA = this.clampTo4FWalkable(-0.5 + (Math.random() - 0.5) * 0.7, farZ);
      const dirAX = candidateA.x - target.x;
      const dirAZ = candidateA.z - target.z;
      const dotA = dirAX * playerForwardX + dirAZ * playerForwardZ;
      if (dotA > 0 && Math.abs(target.z) < 2.0) {
        this.cursorX = candidateA.x;
        this.cursorZ = target.z > 0 ? -9.3 : 3.4;
      } else {
        this.cursorX = candidateA.x;
        this.cursorZ = candidateA.z;
      }
    }

    for (let i = 0; i < count; i++) {
      // Steer cursor toward target along the corridor/stair hall
      let aimX = target.x;
      let aimZ = target.z;
      // If target is inside East side of stair hall while cursor is deep in corridor, walk north first
      if (target.x > 0.6 && this.cursorZ < 2.2) {
        aimX = -0.35;
        aimZ = 3.15;
      }

      const dx = aimX - this.cursorX;
      const dz = aimZ - this.cursorZ;
      const dist = Math.hypot(dx, dz) || 1;
      const dirX = dx / dist;
      const dirZ = dz / dist;

      // Advance stride (0.58..0.68m)
      const stride = 0.58 + Math.random() * 0.1;
      const nextRawX = this.cursorX + dirX * Math.min(stride, Math.max(0.22, dist * 0.45));
      const nextRawZ = this.cursorZ + dirZ * Math.min(stride, Math.max(0.22, dist * 0.45));
      const nextPos = this.clampTo4FWalkable(nextRawX, nextRawZ);
      this.cursorX = nextPos.x;
      this.cursorZ = nextPos.z;

      // Compute perpendicular left/right offset so left & right prints alternate naturally
      const perpX = -dirZ;
      const perpZ = dirX;
      const sideSign = this.stepIsLeft ? -1 : 1;
      const footX = this.cursorX + perpX * sideSign * 0.105;
      const footZ = this.cursorZ + perpZ * sideSign * 0.105;
      const clampedFoot = this.clampTo4FWalkable(footX, footZ);

      // Compute heading angle toward the player so toes point directly AT the player.
      // Because local PlaneGeometry after rotateX(-PI/2) has toes toward -Z, rotation.y = atan2(-dirX, -dirZ)
      const rotY = Math.atan2(-dirX, -dirZ) + sideSign * -0.075;

      const tset = this.stepIsLeft ? this.leftTex : this.rightTex;
      const mat = new THREE.MeshStandardMaterial({
        map: tset.map,
        alphaMap: tset.alphaMap,
        roughnessMap: tset.roughnessMap,
        normalMap: tset.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        color: new THREE.Color('#8e1e1a'),
        roughness: 1.0,
        metalness: 0.08,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      });

      const mesh = new THREE.Mesh(this.geo, mat);
      // Slight stagger in Y (4mm..6mm) strictly flush on 4F terrazzo slab (top = 3.600)
      const yOffset = 0.004 + (this.entries.length % 5) * 0.0006;
      mesh.position.set(clampedFoot.x, this.floorY + yOffset, clampedFoot.z);
      mesh.rotation.y = rotY;
      mesh.renderOrder = 3;
      mesh.receiveShadow = true;
      // Tag metadata so automated/debug verification can inspect exact orientation & position
      mesh.userData = {
        footprintIndex: this.totalSpawned,
        isLeft: this.stepIsLeft,
        headingX: dirX,
        headingZ: dirZ,
      };
      this.group.add(mesh);

      this.entries.push({
        mesh,
        mat,
        age: 0,
        targetOpacity: 0.78 + Math.random() * 0.14,
      });

      this.stepIsLeft = !this.stepIsLeft;
      this.totalSpawned += 1;
    }

    this.batchCount += 1;
    this.lastBatchSize = count;

    // Gracefully prune oldest dried prints only beyond generous cap to keep memory constant
    while (this.entries.length > this.maxPrints) {
      const oldest = this.entries.shift()!;
      this.group.remove(oldest.mesh);
      oldest.mat.dispose();
    }
  }

  public dispose() {
    this.reset();
    this.geo.dispose();
    for (const s of [this.leftTex, this.rightTex]) {
      s.map.dispose();
      s.alphaMap.dispose();
      s.roughnessMap.dispose();
      s.normalMap.dispose();
    }
  }
}
