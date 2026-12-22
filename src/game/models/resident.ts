import * as THREE from 'three';
import type { MaterialLibrary } from '../materials';

export type ResidentPose =
  | 'hidden'
  | 'lobby_peek'
  | 'stair_watch'
  | 'corridor_far'
  | 'corridor_mid'
  | 'rooftop_edge'
  | 'floor404_far'
  | 'floor404_near'
  | 'ending_close';

/**
 * The Mysterious Resident (神秘住戶 / 林秀蘭之影)
 * Composite slender humanoid silhouette (~2.02m tall), dark raincoat coat,
 * bowed head, pale shadowed face with hollow eyes, gently swaying idle breathing.
 */
export class MysteriousResident {
  public readonly group: THREE.Group;
  private readonly headGroup: THREE.Group;
  private readonly armLeft: THREE.Group;
  private readonly armRight: THREE.Group;
  private pose: ResidentPose = 'hidden';
  private basePos = new THREE.Vector3();

  constructor(mats: MaterialLibrary) {
    this.group = new THREE.Group();
    this.group.visible = false;

    // Long weathered dark raincoat skirt / lower silhouette
    const coatLower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.28, 1.05, 14),
      mats.residentBody,
    );
    coatLower.position.y = 0.56;
    coatLower.castShadow = true;
    this.group.add(coatLower);

    // Subtle feet
    for (const sx of [-0.09, 0.09]) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.22), mats.blackPlastic);
      foot.position.set(sx, 0.04, 0.04);
      this.group.add(foot);
    }

    // Elongated torso / narrow shoulders
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.17, 0.68, 12),
      mats.residentBody,
    );
    torso.position.y = 1.38;
    torso.castShadow = true;
    this.group.add(torso);

    // Coat collar fold
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.13, 0.04, 8, 14),
      mats.residentBody,
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.7;
    this.group.add(collar);

    // Hanging arms
    this.armLeft = new THREE.Group();
    this.armLeft.position.set(-0.24, 1.62, 0);
    const armMeshL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.036, 0.72, 8),
      mats.residentBody,
    );
    armMeshL.position.y = -0.35;
    this.armLeft.add(armMeshL);
    const handL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), mats.residentMask);
    handL.position.y = -0.73;
    this.armLeft.add(handL);
    this.group.add(this.armLeft);

    this.armRight = new THREE.Group();
    this.armRight.position.set(0.24, 1.62, 0);
    const armMeshR = armMeshL.clone();
    this.armRight.add(armMeshR);
    const handR = handL.clone();
    this.armRight.add(handR);
    this.group.add(this.armRight);

    // Neck + tilted head with shadowed vintage pale face
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 1.72, 0.02);

    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.065, 0.14, 8),
      mats.residentMask,
    );
    neck.position.y = 0.04;
    this.headGroup.add(neck);

    const skull = new THREE.Mesh(
      new THREE.SphereGeometry(0.125, 14, 14),
      mats.residentBody,
    );
    skull.scale.set(0.92, 1.15, 0.96);
    skull.position.y = 0.18;
    this.headGroup.add(skull);

    // Subtle pale face plane oriented forward (+Z)
    const face = new THREE.Mesh(
      new THREE.SphereGeometry(0.108, 12, 12),
      mats.residentMask,
    );
    face.scale.set(0.84, 1.05, 0.42);
    face.position.set(0, 0.165, 0.088);
    this.headGroup.add(face);

    // Dark hollow eyes (no glow, purely uncanny shadowed sockets)
    const socketMat = new THREE.MeshBasicMaterial({ color: 0x050505 });
    for (const ex of [-0.036, 0.036]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 8), socketMat);
      eye.scale.set(1, 1.35, 0.6);
      eye.position.set(ex, 0.185, 0.124);
      this.headGroup.add(eye);
    }

    // Long dark hair draping around shoulders
    const hairBack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.125, 0.14, 0.42, 10, 1, false, Math.PI * 0.55, Math.PI * 0.9),
      mats.blackPlastic,
    );
    hairBack.position.set(0, 0.08, -0.02);
    this.headGroup.add(hairBack);

    this.group.add(this.headGroup);
  }

  public getPose(): ResidentPose {
    return this.pose;
  }

  public setPose(pose: ResidentPose) {
    this.pose = pose;
    if (pose === 'hidden') {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;
    switch (pose) {
      case 'lobby_peek':
        this.basePos.set(2.9, 0.0, 5.2);
        this.group.rotation.y = Math.PI;
        break;
      case 'stair_watch':
        this.basePos.set(-0.6, 1.8, 10.6);
        this.group.rotation.y = Math.PI * 0.85;
        break;
      case 'corridor_far':
        this.basePos.set(-0.5, 3.6, -9.8);
        this.group.rotation.y = 0;
        break;
      case 'corridor_mid':
        this.basePos.set(-0.4, 3.6, -6.5);
        this.group.rotation.y = 0;
        break;
      case 'rooftop_edge':
        this.basePos.set(-5.8, 7.2, -8.5);
        this.group.rotation.y = 0.6;
        break;
      case 'floor404_far':
        this.basePos.set(0.0, 14.0, -18.5);
        this.group.rotation.y = 0;
        break;
      case 'floor404_near':
        this.basePos.set(0.0, 14.0, -10.5);
        this.group.rotation.y = 0;
        break;
      case 'ending_close':
        this.basePos.set(0.0, 14.0, -25.4);
        this.group.rotation.y = 0;
        break;
    }
    this.group.position.copy(this.basePos);
  }

  public update(elapsed: number, playerPos: THREE.Vector3) {
    if (this.pose === 'hidden' || !this.group.visible) return;
    // Uncanny slow head tilt & breathing sway (works for both procedural & Blender GLB mesh)
    this.headGroup.rotation.z = Math.sin(elapsed * 0.7) * 0.09 + 0.14;
    this.headGroup.rotation.x = 0.12 + Math.sin(elapsed * 1.1) * 0.04;
    this.armLeft.rotation.z = 0.04 + Math.sin(elapsed * 0.9) * 0.025;
    this.armRight.rotation.z = -0.04 - Math.sin(elapsed * 0.9 + 1.0) * 0.025;
    this.group.position.y = this.basePos.y + Math.sin(elapsed * 1.4) * 0.015;
    this.group.rotation.z = Math.sin(elapsed * 0.65) * 0.022;

    // Gently track player horizontally when close enough
    const dx = playerPos.x - this.group.position.x;
    const dz = playerPos.z - this.group.position.z;
    if (Math.hypot(dx, dz) < 24 && Math.abs(playerPos.y - this.group.position.y) < 3.5) {
      this.group.rotation.y = Math.atan2(dx, dz);
    }
  }
}
