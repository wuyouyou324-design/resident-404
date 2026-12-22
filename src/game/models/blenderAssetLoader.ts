import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { ApartmentWorld } from './apartmentBuilder';

const GLB_CACHE_VER = 'v=2';

function loadGlb(
  loader: GLTFLoader,
  url: string,
  maxAnisotropy: number,
): Promise<THREE.Group | null> {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));
  return new Promise((resolve) => {
    loader.load(
      `${url}?${GLB_CACHE_VER}`,
      (gltf) => {
        gltf.scene.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const m = child as THREE.Mesh;
            const mat = m.material as THREE.MeshStandardMaterial | undefined;
            const isTransparentGlass = !!mat && (mat.transparent || mat.opacity < 0.92);
            m.castShadow = !isTransparentGlass;
            m.receiveShadow = true;

            if (mat) {
              for (const tex of [
                mat.map,
                mat.normalMap,
                mat.roughnessMap,
                mat.metalnessMap,
                mat.aoMap,
              ]) {
                if (tex) {
                  tex.anisotropy = aniso;
                }
              }
              if (mat.aoMap && m.geometry && m.geometry.attributes.uv && !m.geometry.attributes.uv1) {
                m.geometry.setAttribute('uv1', m.geometry.attributes.uv);
              }
            }
          }
        });
        resolve(gltf.scene);
      },
      undefined,
      () => resolve(null),
    );
  });
}

function tagTree(obj: THREE.Object3D, interactId: string) {
  obj.traverse((child) => {
    child.userData.interactId = interactId;
  });
}

function replaceGroupChildren(
  target: THREE.Group,
  template: THREE.Group,
  interactId?: string,
): THREE.Group {
  const clone = template.clone(true);
  if (interactId) {
    tagTree(clone, interactId);
  }
  target.clear();
  target.add(clone);
  return clone;
}

/**
 * Loads all 18 genuine Blender 4.2 exported .glb assets (10 hero props + 8
 * authentic 1980s-1990s Taiwanese apartment environment assets) from /models/*.glb
 * and swaps them into the scene while keeping positions, rotations, colliders,
 * live pivots, fluorescent flicker, dynamic doorplates, and raycast interact IDs intact.
 */
export async function applyBlenderAssets(
  world: ApartmentWorld,
  maxAnisotropy = 4,
): Promise<number> {
  const loader = new GLTFLoader();
  const [
    phone402,
    phone404,
    stool,
    waterTower,
    resident,
    crtTv,
    standingFan,
    bicycle,
    caretaker,
    deskLamp,
    // New Taiwanese architectural environment GLBs
    ironDoor,
    mailboxBank,
    meterBox,
    fluorescentFixture,
    windowGrille,
    hydrantCabinet,
    wallSwitch,
    shoeCabinet,
  ] = await Promise.all([
    loadGlb(loader, '/models/rotary_phone.glb', maxAnisotropy),
    loadGlb(loader, '/models/rotary_phone_404.glb', maxAnisotropy),
    loadGlb(loader, '/models/red_stool.glb', maxAnisotropy),
    loadGlb(loader, '/models/water_tower.glb', maxAnisotropy),
    loadGlb(loader, '/models/resident_figure.glb', maxAnisotropy),
    loadGlb(loader, '/models/crt_tv.glb', maxAnisotropy),
    loadGlb(loader, '/models/standing_fan.glb', maxAnisotropy),
    loadGlb(loader, '/models/old_bicycle.glb', maxAnisotropy),
    loadGlb(loader, '/models/caretaker_chen.glb', maxAnisotropy),
    loadGlb(loader, '/models/desk_lamp.glb', maxAnisotropy),
    loadGlb(loader, '/models/taiwan_iron_door.glb', maxAnisotropy),
    loadGlb(loader, '/models/taiwan_mailbox_bank.glb', maxAnisotropy),
    loadGlb(loader, '/models/taiwan_meter_box.glb', maxAnisotropy),
    loadGlb(loader, '/models/taiwan_fluorescent_fixture.glb', maxAnisotropy),
    loadGlb(loader, '/models/taiwan_window_grille.glb', maxAnisotropy),
    loadGlb(loader, '/models/taiwan_hydrant_cabinet.glb', maxAnisotropy),
    loadGlb(loader, '/models/taiwan_wall_switch.glb', maxAnisotropy),
    loadGlb(loader, '/models/taiwan_shoe_cabinet.glb', maxAnisotropy),
  ]);

  let count = 0;

  // --- Existing 10 Hero Props & Characters ---
  if (phone402) {
    replaceGroupChildren(world.phone402Group, phone402, 'phone_402');
    count++;
  }
  if (phone404) {
    replaceGroupChildren(world.phone404Group, phone404, 'phone_404_final');
    count++;
  }
  if (stool) {
    for (const s of world.redStools) {
      replaceGroupChildren(s, stool);
    }
    count++;
  }
  if (waterTower) {
    for (const wt of world.waterTowers) {
      replaceGroupChildren(wt, waterTower);
    }
    count++;
  }
  if (resident) {
    replaceGroupChildren(world.resident.group, resident);
    count++;
  }
  if (crtTv) {
    // Re-attach the live animated CRT screen plane flush inside the Blender bezel opening
    const screen = world.tvScreenMesh;
    const glow = world.tvGlowLight;
    replaceGroupChildren(world.tvGroup, crtTv);
    screen.geometry.dispose();
    screen.geometry = new THREE.PlaneGeometry(0.495, 0.429);
    screen.position.set(-0.06, 0.85, 0.236);
    screen.rotation.set(0, 0, 0);
    world.tvGroup.add(screen);
    world.tvGroup.add(glow);
    count++;
  }
  if (standingFan) {
    const fanClone = replaceGroupChildren(world.fanGroup, standingFan);
    const headNode = fanClone.getObjectByName('Fan_Head');
    const bladeNode = fanClone.getObjectByName('Fan_Blades');
    if (headNode) world.fanHeadPivot = headNode as THREE.Group;
    if (bladeNode) world.fanBladePivot = bladeNode as THREE.Group;
    count++;
  }
  if (bicycle) {
    replaceGroupChildren(world.bicycleGroup, bicycle);
    count++;
  }
  if (caretaker) {
    replaceGroupChildren(world.caretakerGroup, caretaker, 'npc_chen');
    count++;
  }
  if (deskLamp) {
    for (const dl of world.deskLamps) {
      replaceGroupChildren(dl, deskLamp);
    }
    count++;
  }

  // --- New 8 Taiwanese Apartment Environment Assets ---
  if (ironDoor) {
    for (const entry of world.doors) {
      const { door, interactId, extraChildren } = entry;
      const prevHingeRotY = door.hinge.rotation.y;
      const plate = door.plateMesh;
      const couplet = door.coupletMesh;

      const clone = replaceGroupChildren(door.group, ironDoor, interactId);
      if (Math.abs(door.width - 1.05) > 0.01) {
        clone.scale.z = door.width / 1.05;
      }

      // Preserve live hinged Door_Leaf pivot (keep slightly ajar angle if set)
      const leafPivot = clone.getObjectByName('Door_Leaf');
      if (leafPivot) {
        door.hinge = leafPivot as THREE.Group;
        door.hinge.rotation.y = prevHingeRotY;
        if (couplet) {
          // Mount spring couplet cleanly on the lower stamped panel of the Blender iron leaf
          couplet.position.set(0.048, 0.91, 0.525);
          couplet.rotation.set(Math.PI / 4, Math.PI / 2, 0);
          door.hinge.add(couplet);
          if (interactId) tagTree(couplet, interactId);
        }
      }

      // Re-attach dynamic enamel doorplate flush on Blender PlateBracket
      plate.position.set(0.088, 2.37, 0);
      door.group.add(plate);
      if (interactId) tagTree(plate, interactId);

      // Re-attach any extra children (e.g., door404 crimson point light)
      if (extraChildren) {
        for (const extra of extraChildren) {
          door.group.add(extra);
        }
      }
    }
    count++;
  }

  if (mailboxBank) {
    const oldPivots = [
      world.mailbox402Pivot,
      world.mailbox404Pivot,
      world.key402Mesh,
      world.letter404Mesh,
    ];
    const keyMesh = world.key402Mesh;
    const letterMesh = world.letter404Mesh;
    const prev402Rot = world.mailbox402Pivot.rotation.y;
    const prev404Rot = world.mailbox404Pivot.rotation.y;

    const clone = replaceGroupChildren(world.mailboxGroup, mailboxBank);

    const door402 = clone.getObjectByName('Door_402');
    const door404 = clone.getObjectByName('Door_404');

    // Remove old orphaned mailbox pivots from raycast list
    world.interactMeshes = world.interactMeshes.filter((o) => !oldPivots.includes(o as never));

    if (door402) {
      door402.rotation.y = prev402Rot;
      tagTree(door402, 'mailbox_402');
      world.mailbox402Pivot = door402 as THREE.Group;
      world.interactMeshes.push(door402);
    }
    if (door404) {
      door404.rotation.y = prev404Rot;
      tagTree(door404, 'mailbox_404');
      world.mailbox404Pivot = door404 as THREE.Group;
      world.interactMeshes.push(door404);
    }

    // Re-attach interactive key & envelope neatly inside the recessed slots
    keyMesh.position.set(0.28, 0.92, 0.30);
    tagTree(keyMesh, 'mailbox_402');
    world.mailboxGroup.add(keyMesh);
    world.interactMeshes.push(keyMesh);

    letterMesh.position.set(0.28, 0.91, -0.90);
    tagTree(letterMesh, 'mailbox_404');
    world.mailboxGroup.add(letterMesh);
    world.interactMeshes.push(letterMesh);

    count++;
  }

  if (fluorescentFixture) {
    for (const fix of world.fixtures) {
      const liveLight = fix.light;
      const clone = replaceGroupChildren(fix.group, fluorescentFixture);
      // Bind Tube_A & Tube_B glass tubes to the live flickering/anomaly material
      for (const tubeName of ['Tube_A', 'Tube_B']) {
        const tubeObj = clone.getObjectByName(tubeName);
        if (tubeObj) {
          tubeObj.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              const mesh = child as THREE.Mesh;
              mesh.material = fix.tubeMat;
              mesh.castShadow = false;
              mesh.receiveShadow = false;
            }
          });
        }
      }
      fix.group.add(liveLight);
    }
    count++;
  }

  if (meterBox) {
    for (const mb of world.meterBoxes) {
      replaceGroupChildren(mb, meterBox);
    }
    count++;
  }

  if (windowGrille) {
    for (const wg of world.windowGrilles) {
      replaceGroupChildren(wg, windowGrille);
    }
    count++;
  }

  if (hydrantCabinet) {
    replaceGroupChildren(world.hydrantGroup, hydrantCabinet);
    count++;
  }

  if (wallSwitch) {
    for (const sw of world.wallSwitches) {
      replaceGroupChildren(sw, wallSwitch);
    }
    count++;
  }

  if (shoeCabinet) {
    for (const sc of world.shoeCabinets) {
      replaceGroupChildren(sc, shoeCabinet);
    }
    count++;
  }

  return count;
}
