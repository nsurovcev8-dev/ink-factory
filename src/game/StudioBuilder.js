import * as THREE from 'three';
import { RECEPTION_POSITION, THEMES, VIP_ZONE_POSITION } from '../config.js';
import {
  createBrickWallTextures,
  createConcreteFloorTextures,
  createContactShadowTexture,
  createFlashPosterTexture,
  createNeonSignTexture,
  createRadialGlowTexture,
  createWindowTexture,
} from './ProceduralTextures.js';

function createPlant(scale = 1.0) {
  const g = new THREE.Group();
  const potMat = new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.8 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x261d17, roughness: 0.95 });
  const leafMatA = new THREE.MeshStandardMaterial({ color: 0x2f855a, roughness: 0.65, side: THREE.DoubleSide });
  const leafMatB = new THREE.MeshStandardMaterial({ color: 0x48bb78, roughness: 0.62, side: THREE.DoubleSide });

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.21, 0.44, 14), potMat);
  pot.position.y = 0.22;
  pot.castShadow = true;
  g.add(pot);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.025, 6, 16), potMat);
  rim.rotation.x = Math.PI * 0.5;
  rim.position.y = 0.43;
  g.add(rim);

  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.25, 12), soilMat);
  soil.rotation.x = -Math.PI * 0.5;
  soil.position.y = 0.41;
  g.add(soil);

  // Radiating elongated leaf blades for a crisp Monstera/dracaena silhouette
  const leafGeo = new THREE.PlaneGeometry(0.22, 0.66, 1, 3);
  leafGeo.translate(0, 0.33, 0);
  const pos = leafGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = y / 0.66;
    pos.setZ(i, -Math.sin(t * Math.PI * 0.85) * 0.14);
    const widthScale = Math.sin(t * Math.PI) * 1.15 + 0.15;
    pos.setX(i, pos.getX(i) * widthScale);
  }
  leafGeo.computeVertexNormals();

  const count = 6;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + (i % 2) * 0.25;
    const tilt = 0.34 + (i % 3) * 0.2;
    const leaf = new THREE.Mesh(leafGeo, i % 2 === 0 ? leafMatA : leafMatB);
    leaf.position.y = 0.42;
    leaf.rotation.order = 'YXZ';
    leaf.rotation.y = angle;
    leaf.rotation.x = tilt;
    leaf.scale.setScalar(0.84 + (i % 3) * 0.15);
    g.add(leaf);
  }

  g.scale.setScalar(scale);
  return g;
}

export class StudioBuilder {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.floorTexSet = createConcreteFloorTextures(THEMES[0].floorA, THEMES[0].floorB);
    this.brickTexSet = createBrickWallTextures('loft');
    this.winTex = createWindowTexture('loft');
    this.signTex = createNeonSignTexture('#38e8ff', '#ff4da6');
    this.aoTex = createContactShadowTexture();
    this.warmGlowTex = createRadialGlowTexture('rgba(255, 198, 120, 0.9)');
    this.cyanGlowTex = createRadialGlowTexture('rgba(56, 224, 255, 0.85)');
    this.pinkGlowTex = createRadialGlowTexture('rgba(255, 77, 166, 0.85)');
    this.vipGlowTex = createRadialGlowTexture('rgba(168, 85, 247, 0.95)');

    this._build();
  }

  _addContactShadow(x, z, w, d, opacity = 0.55) {
    const s = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({ map: this.aoTex, transparent: true, depthWrite: false, opacity })
    );
    s.rotation.x = -Math.PI * 0.5;
    s.position.set(x, 0.01, z);
    this.group.add(s);
  }

  _build() {
    // ---- FLOOR SLAB + CONCRETE BEVELS ----
    this.floorMat = new THREE.MeshStandardMaterial({
      map: this.floorTexSet.map,
      roughness: 0.72,
      metalness: 0.14,
    });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.42, 8.8), this.floorMat);
    floor.position.set(0, -0.21, 0.4);
    floor.receiveShadow = true;
    this.group.add(floor);

    this.metalMat = new THREE.MeshStandardMaterial({ color: 0x1c2028, roughness: 0.5, metalness: 0.45 });
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(11.95, 0.22, 9.15), this.metalMat);
    skirt.position.set(0, -0.44, 0.4);
    this.group.add(skirt);

    // Subtle thin light base rim around diorama slab
    const baseboardMat = new THREE.MeshStandardMaterial({ color: 0x262b35, roughness: 0.7, metalness: 0.15 });
    const baseBack = new THREE.Mesh(new THREE.BoxGeometry(11.55, 0.14, 0.06), baseboardMat);
    baseBack.position.set(0, 0.07, -3.52);
    this.group.add(baseBack);
    const baseLeft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 8.65), baseboardMat);
    baseLeft.position.set(-5.42, 0.07, 0.4);
    this.group.add(baseLeft);

    // ---- EXPOSED BRICK BACK WALL (matching photo-1.jpg!) ----
    this.brickWallMat = new THREE.MeshStandardMaterial({
      map: this.brickTexSet.map,
      roughness: 0.88,
      metalness: 0.04,
    });
    this.wallShadowMat = new THREE.MeshStandardMaterial({ color: 0x3b414e, roughness: 0.82, metalness: 0.08 });
    this.wallCapMat = new THREE.MeshStandardMaterial({ color: 0x626a7b, roughness: 0.65, metalness: 0.12 });

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(11.6, 3.35, 0.36), this.brickWallMat);
    backWall.position.set(0, 1.675, -3.72);
    backWall.receiveShadow = true;
    backWall.castShadow = true;
    this.group.add(backWall);

    const backCap = new THREE.Mesh(new THREE.BoxGeometry(11.82, 0.18, 0.46), this.wallCapMat);
    backCap.position.set(0, 3.42, -3.72);
    this.group.add(backCap);

    // Slate-grey paneled left wall
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.36, 3.35, 8.8), this.wallShadowMat);
    leftWall.position.set(-5.62, 1.675, 0.4);
    leftWall.receiveShadow = true;
    leftWall.castShadow = true;
    this.group.add(leftWall);

    const leftCap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 9.0), this.wallCapMat);
    leftCap.position.set(-5.62, 3.42, 0.4);
    this.group.add(leftCap);

    // Steel pilasters & wainscoting trim
    [-5.4, -1.9, 1.9, 5.4].forEach((x) => {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.35, 0.18), this.metalMat);
      beam.position.set(x, 1.675, -3.48);
      this.group.add(beam);
    });
    [-3.1, -0.4, 2.2, 4.4].forEach((z) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.35, 0.18), this.metalMat);
      col.position.set(-5.38, 1.675, z);
      this.group.add(col);
    });

    // ---- INDUSTRIAL LOFT WINDOWS ON LEFT WALL ----
    this.windowMat = new THREE.MeshBasicMaterial({ map: this.winTex });
    [-1.7, 0.9].forEach((z) => {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.78, 1.48), this.metalMat);
      frame.position.set(-5.42, 1.88, z);
      this.group.add(frame);

      const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 1.62), this.windowMat);
      pane.position.set(-5.37, 1.88, z);
      pane.rotation.y = Math.PI * 0.5;
      this.group.add(pane);
    });

    // Warm wall sconces on left wall
    [-0.4, 2.2].forEach((z) => {
      const mount = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.24, 0.1), this.metalMat);
      mount.position.set(-5.3, 2.1, z);
      this.group.add(mount);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xffe4a8 })
      );
      bulb.position.set(-5.24, 2.14, z);
      this.group.add(bulb);
      const halo = new THREE.Mesh(
        new THREE.PlaneGeometry(1.25, 1.25),
        new THREE.MeshBasicMaterial({
          map: this.warmGlowTex,
          transparent: true,
          opacity: 0.52,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.position.set(-5.26, 2.1, z);
      halo.rotation.y = Math.PI * 0.5;
      this.group.add(halo);
    });

    // Pendant lamps above reception/sofa
    [3.05, 1.65].forEach((z) => {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.65, 6), this.metalMat);
      cord.position.set(-4.65, 3.05, z);
      this.group.add(cord);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.18, 12), this.metalMat);
      shade.position.set(-4.65, 2.7, z);
      this.group.add(shade);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xfff3c4 })
      );
      bulb.position.set(-4.65, 2.6, z);
      this.group.add(bulb);
    });

    // Wood wall shelves above reception with colorful ink bottles
    const shelfWoodMat = new THREE.MeshStandardMaterial({ color: 0xb68255, roughness: 0.72 });
    [2.12, 1.68].forEach((sy, idx) => {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 1.15), shelfWoodMat);
      sh.position.set(-5.3, sy, 3.25);
      this.group.add(sh);
      const colors = [0x38bdf8, 0xf43f5e, 0xfacc15, 0x22c55e, 0xa855f7];
      for (let i = 0; i < 4; i++) {
        const b = new THREE.Mesh(
          new THREE.CylinderGeometry(0.032, 0.034, 0.15, 8),
          new THREE.MeshStandardMaterial({ color: colors[(i + idx * 2) % colors.length], roughness: 0.35 })
        );
        b.position.set(-5.28, sy + 0.1, 2.86 + i * 0.24);
        this.group.add(b);
      }
    });

    // ---- NEON "INK / FACTORY" SIGN (photo-1.jpg style!) ----
    this.signMat = new THREE.MeshBasicMaterial({
      map: this.signTex,
      transparent: true,
      depthWrite: false,
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.25, 1.62), this.signMat);
    sign.position.set(0, 2.15, -3.49);
    this.group.add(sign);

    // Subtle neon brick wash behind sign
    this.neonGlowMatA = new THREE.MeshBasicMaterial({
      map: this.cyanGlowTex,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.neonGlowMatB = new THREE.MeshBasicMaterial({
      map: this.pinkGlowTex,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const washA = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.9), this.neonGlowMatA);
    washA.position.set(0, 2.45, -3.52);
    this.group.add(washA);
    const washB = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 1.7), this.neonGlowMatB);
    washB.position.set(0, 1.78, -3.51);
    this.group.add(washB);

    // Top horizontal accent tube along back wall
    this.neonAMat = new THREE.MeshBasicMaterial({ color: THEMES[0].neonA });
    this.neonBMat = new THREE.MeshBasicMaterial({ color: THEMES[0].neonB });
    const stripTop = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.055, 0.055), this.neonAMat);
    stripTop.position.set(0, 3.16, -3.48);
    this.group.add(stripTop);

    // ---- 4 REAL PROCEDURAL TATTOO FLASH ART POSTERS + GALLERY LIGHT BARS ----
    const posterConfigs = [
      { x: -4.15, y: 2.02, v: 0 },
      { x: -2.85, y: 2.02, v: 1 },
      { x: 2.85, y: 2.02, v: 2 },
      { x: 4.15, y: 2.02, v: 3 },
    ];
    for (const pc of posterConfigs) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.38, 0.06), this.metalMat);
      frame.position.set(pc.x, pc.y, -3.51);
      this.group.add(frame);
      const tex = createFlashPosterTexture(pc.v);
      const art = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 1.26), new THREE.MeshBasicMaterial({ map: tex }));
      art.position.set(pc.x, pc.y, -3.47);
      this.group.add(art);
    }
    // Gallery light bars above left & right poster pairs
    [-3.5, 3.5].forEach((gx) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.065, 0.14), this.metalMat);
      bar.position.set(gx, 2.92, -3.38);
      this.group.add(bar);
      const led = new THREE.Mesh(
        new THREE.PlaneGeometry(1.75, 0.045),
        new THREE.MeshBasicMaterial({ color: 0xfff3d4 })
      );
      led.position.set(gx, 2.88, -3.36);
      led.rotation.x = Math.PI * 0.5;
      this.group.add(led);
    });

    // ---- L-SHAPED RECEPTION DESK ----
    this.woodMat = new THREE.MeshStandardMaterial({ color: 0xc28e5c, roughness: 0.68, metalness: 0.06 });
    const counterTopMat = new THREE.MeshStandardMaterial({ color: 0xd4a97d, roughness: 0.58, metalness: 0.08 });
    this._addContactShadow(RECEPTION_POSITION.x, RECEPTION_POSITION.z, 2.6, 1.5, 0.52);

    const desk = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.94, 0.78), this.woodMat);
    desk.position.set(RECEPTION_POSITION.x, 0.47, RECEPTION_POSITION.z);
    desk.castShadow = true;
    desk.receiveShadow = true;
    this.group.add(desk);

    const deskReturn = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.94, 1.1), this.woodMat);
    deskReturn.position.set(RECEPTION_POSITION.x - 0.78, 0.47, RECEPTION_POSITION.z - 0.52);
    deskReturn.castShadow = true;
    this.group.add(deskReturn);

    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.075, 0.88), counterTopMat);
    deskTop.position.set(RECEPTION_POSITION.x, 0.97, RECEPTION_POSITION.z);
    this.group.add(deskTop);

    // Reception kickplate
    const kick = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.12, 0.76), this.metalMat);
    kick.position.set(RECEPTION_POSITION.x, 0.06, RECEPTION_POSITION.z + 0.01);
    this.group.add(kick);

    // Monitor + tablet on desk
    const mon = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.05), this.metalMat);
    mon.position.set(RECEPTION_POSITION.x - 0.35, 1.24, RECEPTION_POSITION.z - 0.06);
    mon.rotation.y = 0.25;
    this.group.add(mon);
    const monStand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.1), this.metalMat);
    monStand.position.set(RECEPTION_POSITION.x - 0.35, 1.06, RECEPTION_POSITION.z - 0.08);
    this.group.add(monStand);
    const monScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.48, 0.28),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    monScreen.position.set(RECEPTION_POSITION.x - 0.34, 1.24, RECEPTION_POSITION.z - 0.03);
    monScreen.rotation.y = 0.25;
    this.group.add(monScreen);

    // ---- PLUSH BEIGE LOUNGE SOFA (replaces bare black bench!) ----
    const sofaMat = new THREE.MeshStandardMaterial({ color: 0xd6cab9, roughness: 0.88, metalness: 0.02 });
    const sofaDarkMat = new THREE.MeshStandardMaterial({ color: 0xbfb29f, roughness: 0.9, metalness: 0.02 });
    const sofaGroup = new THREE.Group();
    sofaGroup.position.set(-4.52, 0, -0.35);
    sofaGroup.rotation.y = Math.PI * 0.5;
    this._addContactShadow(-4.52, -0.35, 1.6, 2.75, 0.52);

    const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.28, 0.92), sofaDarkMat);
    sofaBase.position.y = 0.2;
    sofaBase.castShadow = true;
    sofaGroup.add(sofaBase);
    [-0.72, 0, 0.72].forEach((cx) => {
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.76), sofaMat);
      cushion.position.set(cx, 0.4, 0.04);
      cushion.castShadow = true;
      sofaGroup.add(cushion);
      const backCush = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.52, 0.24), sofaMat);
      backCush.position.set(cx, 0.72, -0.3);
      backCush.rotation.x = -0.14;
      backCush.castShadow = true;
      sofaGroup.add(backCush);
    });
    [-1.12, 1.12].forEach((ax) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.54, 0.92), sofaDarkMat);
      arm.position.set(ax, 0.42, 0);
      arm.castShadow = true;
      sofaGroup.add(arm);
    });
    // Throw pillow accent
    const pillow = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.28, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.85 })
    );
    pillow.position.set(0.84, 0.62, -0.14);
    pillow.rotation.set(-0.25, -0.3, 0.12);
    sofaGroup.add(pillow);
    this.group.add(sofaGroup);

    // ---- AUTOCLAVE / STERILIZER CABINET & WATER DISPENSER (right back corner) ----
    const whiteCabMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.58, metalness: 0.12 });
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.96, 0.62), whiteCabMat);
    cab.position.set(4.15, 0.48, -3.05);
    cab.castShadow = true;
    this.group.add(cab);
    const autoclave = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.48), this.metalMat);
    autoclave.position.set(4.15, 1.18, -3.05);
    this.group.add(autoclave);
    const autoWin = new THREE.Mesh(
      new THREE.PlaneGeometry(0.34, 0.22),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    autoWin.position.set(4.06, 1.2, -2.8);
    this.group.add(autoWin);

    // Water cooler
    const cooler = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.92, 0.42), whiteCabMat);
    cooler.position.set(3.25, 0.46, -3.05);
    cooler.castShadow = true;
    this.group.add(cooler);
    const jug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.42, 12),
      new THREE.MeshStandardMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.65, roughness: 0.2 })
    );
    jug.position.set(3.25, 1.12, -3.05);
    this.group.add(jug);

    // ---- LUSH POTTED PLANTS ----
    const plantLeft = createPlant(1.05);
    plantLeft.position.set(-4.85, 0, -2.85);
    this.group.add(plantLeft);
    this._addContactShadow(-4.85, -2.85, 1.1, 1.1, 0.48);

    const plantDoor = createPlant(0.9);
    plantDoor.position.set(-4.85, 0, 1.9);
    this.group.add(plantDoor);
    this._addContactShadow(-4.85, 1.9, 1.0, 1.0, 0.48);

    const plantRight = createPlant(1.0);
    plantRight.position.set(5.05, 0, -2.9);
    this.group.add(plantRight);
    this._addContactShadow(5.05, -2.9, 1.05, 1.05, 0.48);

    // ---- VIP ZONE PIGMENT STATION ----
    this.vipGroup = new THREE.Group();
    this.vipGroup.position.set(VIP_ZONE_POSITION.x, 0, VIP_ZONE_POSITION.z);

    this.vipPadMat = new THREE.MeshBasicMaterial({
      map: this.vipGlowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
    });
    this.vipPad = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), this.vipPadMat);
    this.vipPad.rotation.x = -Math.PI * 0.5;
    this.vipPad.position.y = 0.02;
    this.vipGroup.add(this.vipPad);

    this.vipRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.045, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0xa855f7 })
    );
    this.vipRing.rotation.x = Math.PI * 0.5;
    this.vipRing.position.y = 0.05;
    this.vipGroup.add(this.vipRing);

    this.vipStand = new THREE.Group();
    const vipTable = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.86, 0.66), this.metalMat);
    vipTable.position.y = 0.43;
    vipTable.castShadow = true;
    this.vipStand.add(vipTable);
    const vipTop = new THREE.Mesh(
      new THREE.BoxGeometry(1.44, 0.06, 0.72),
      new THREE.MeshStandardMaterial({ color: 0x3b195c, roughness: 0.35, metalness: 0.55 })
    );
    vipTop.position.y = 0.88;
    this.vipStand.add(vipTop);

    [
      { x: -0.38, color: 0x64748b },
      { x: 0.0, color: 0xa855f7 },
      { x: 0.38, color: 0xfacc15 },
    ].forEach((v) => {
      const vial = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.4, 12),
        new THREE.MeshBasicMaterial({ color: v.color })
      );
      vial.position.set(v.x, 1.11, 0);
      this.vipStand.add(vial);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 10), this.metalMat);
      cap.position.set(v.x, 1.33, 0);
      this.vipStand.add(cap);
    });
    this.vipGroup.add(this.vipStand);

    this.vipHitBox = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 1.8, 1.8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.vipHitBox.position.y = 0.85;
    this.vipGroup.add(this.vipHitBox);
    this.group.add(this.vipGroup);
  }

  getVipHitTarget() {
    return { object: this.vipHitBox, type: 'vip', index: 0 };
  }

  updateVipVisuals(unlocked, canAfford, activePigmentColor) {
    this.vipStand.visible = unlocked;
    if (unlocked) {
      this.vipPadMat.opacity = 0.65;
      this.vipRing.material.color.set(activePigmentColor || '#a855f7');
    } else {
      this.vipPadMat.opacity = canAfford ? 0.52 : 0.2;
      this.vipRing.material.color.setHex(canAfford ? 0xfacc15 : 0x64748b);
    }
  }

  applyTheme(theme) {
    if (this.floorTexSet) {
      this.floorTexSet.map.dispose();
    }
    this.floorTexSet = createConcreteFloorTextures(theme.floorA, theme.floorB);
    this.floorMat.map = this.floorTexSet.map;
    this.floorMat.needsUpdate = true;

    if (this.brickTexSet) {
      this.brickTexSet.map.dispose();
      this.brickTexSet.bumpMap.dispose();
    }
    this.brickTexSet = createBrickWallTextures(theme.id);
    this.brickWallMat.map = this.brickTexSet.map;
    this.brickWallMat.needsUpdate = true;

    if (this.winTex) this.winTex.dispose();
    this.winTex = createWindowTexture(theme.id);
    this.windowMat.map = this.winTex;
    this.windowMat.needsUpdate = true;

    const hexA = `#${theme.neonA.toString(16).padStart(6, '0')}`;
    const hexB = `#${theme.neonB.toString(16).padStart(6, '0')}`;
    if (this.signTex) this.signTex.dispose();
    this.signTex = createNeonSignTexture(hexA, hexB);
    this.signMat.map = this.signTex;
    this.signMat.needsUpdate = true;

    this.wallShadowMat.color.setHex(theme.wallShadow);
    this.wallCapMat.color.setHex(theme.wallCap);
    this.neonAMat.color.setHex(theme.neonA);
    this.neonBMat.color.setHex(theme.neonB);
    this.woodMat.color.setHex(theme.accentProp);
  }

  pulseFever(feverActive, theme) {
    if (feverActive) {
      const pulse = (Math.sin(performance.now() * 0.015) + 1) * 0.5;
      this.neonAMat.color.setHex(pulse > 0.5 ? 0xf43f5e : 0xfacc15);
      this.neonGlowMatA.opacity = 0.5 + pulse * 0.25;
      this.neonGlowMatB.opacity = 0.5 + (1 - pulse) * 0.25;
    } else {
      this.neonAMat.color.setHex(theme.neonA);
      this.neonGlowMatA.opacity = 0.38;
      this.neonGlowMatB.opacity = 0.34;
    }
  }
}
