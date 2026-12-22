import * as THREE from 'three';
import { RECEPTION_POSITION, THEMES, VIP_ZONE_POSITION } from '../config.js';

function createTileFloorTexture(colorA, colorB) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, size, size);

  const cell = size / 2;
  ctx.fillStyle = colorB;
  ctx.fillRect(0, 0, cell, cell);
  ctx.fillRect(cell, cell, cell, cell);

  // Subtle concrete grain & tile seam
  ctx.strokeStyle = 'rgba(15, 18, 24, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
  ctx.beginPath();
  ctx.moveTo(cell, 0);
  ctx.lineTo(cell, size);
  ctx.moveTo(0, cell);
  ctx.lineTo(size, cell);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNeonSignTexture(text, colorHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#11141c';
  ctx.roundRect(10, 12, 492, 104, 22);
  ctx.fill();
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.font = '900 58px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = colorHex;
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(text, 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class StudioBuilder {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.floorTex = createTileFloorTexture(THEMES[0].floorA, THEMES[0].floorB);
    this.signTex = createNeonSignTexture('INK FACTORY', '#38bdf8');
    this._build();
  }

  _build() {
    // Floor slab + recessed skirt
    this.floorMat = new THREE.MeshStandardMaterial({
      map: this.floorTex,
      roughness: 0.78,
      metalness: 0.1,
    });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.42, 8.6), this.floorMat);
    floor.position.set(0, -0.21, 0.4);
    floor.receiveShadow = true;
    this.group.add(floor);

    this.metalMat = new THREE.MeshStandardMaterial({
      color: THEMES[0].metal,
      roughness: 0.55,
      metalness: 0.35,
    });
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(11.9, 0.2, 8.9), this.metalMat);
    skirt.position.set(0, -0.45, 0.4);
    this.group.add(skirt);

    // Cutaway walls
    this.wallLightMat = new THREE.MeshStandardMaterial({
      color: THEMES[0].wallLight,
      roughness: 0.75,
      metalness: 0.1,
    });
    this.wallShadowMat = new THREE.MeshStandardMaterial({
      color: THEMES[0].wallShadow,
      roughness: 0.78,
      metalness: 0.1,
    });
    this.wallCapMat = new THREE.MeshStandardMaterial({
      color: THEMES[0].wallCap,
      roughness: 0.7,
      metalness: 0.12,
    });

    // Back wall
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(11.6, 3.2, 0.38), this.wallLightMat);
    backWall.position.set(0, 1.6, -3.72);
    backWall.receiveShadow = true;
    backWall.castShadow = true;
    this.group.add(backWall);

    const backCap = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.18, 0.48), this.wallCapMat);
    backCap.position.set(0, 3.25, -3.72);
    this.group.add(backCap);

    // Left wall (shadow side)
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.38, 3.2, 8.6), this.wallShadowMat);
    leftWall.position.set(-5.62, 1.6, 0.4);
    leftWall.receiveShadow = true;
    leftWall.castShadow = true;
    this.group.add(leftWall);

    const leftCap = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.18, 8.8), this.wallCapMat);
    leftCap.position.set(-5.62, 3.25, 0.4);
    this.group.add(leftCap);

    // Industrial metal pilasters along back wall
    [-4.8, -1.6, 1.6, 4.8].forEach((x) => {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.15, 0.18), this.metalMat);
      beam.position.set(x, 1.58, -3.48);
      this.group.add(beam);
    });

    // Neon accent strips (MeshBasicMaterial)
    this.neonAMat = new THREE.MeshBasicMaterial({ color: THEMES[0].neonA });
    this.neonBMat = new THREE.MeshBasicMaterial({ color: THEMES[0].neonB });
    const stripTop = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.08, 0.08), this.neonAMat);
    stripTop.position.set(0, 2.95, -3.48);
    this.group.add(stripTop);

    const stripSide = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 7.6), this.neonBMat);
    stripSide.position.set(-5.38, 2.95, 0.4);
    this.group.add(stripSide);

    // Neon wall sign
    this.signMat = new THREE.MeshBasicMaterial({ map: this.signTex });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), this.signMat);
    sign.position.set(0, 2.25, -3.49);
    this.group.add(sign);

    // Poster / flash art frames on back wall
    [-3.4, 3.4].forEach((x, idx) => {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.0, 0.08), this.metalMat);
      frame.position.set(x, 2.05, -3.5);
      this.group.add(frame);

      const art = new THREE.Mesh(
        new THREE.PlaneGeometry(1.22, 0.78),
        new THREE.MeshBasicMaterial({ color: idx === 0 ? 0x334155 : 0x3f2e4d })
      );
      art.position.set(x, 2.05, -3.45);
      this.group.add(art);
    });

    // Entrance door frame on left wall
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.15, 1.25), this.metalMat);
    doorFrame.position.set(-5.39, 1.08, 3.7);
    this.group.add(doorFrame);
    const doorGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 1.9, 1.0),
      new THREE.MeshBasicMaterial({ color: 0x0f172a })
    );
    doorGlass.position.set(-5.37, 1.05, 3.7);
    this.group.add(doorGlass);

    // Reception desk
    this.woodMat = new THREE.MeshStandardMaterial({ color: THEMES[0].accentProp, roughness: 0.7, metalness: 0.08 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xa6b1c2, roughness: 0.48, metalness: 0.3 });

    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.96, 0.72), this.woodMat);
    desk.position.set(RECEPTION_POSITION.x, 0.48, RECEPTION_POSITION.z);
    desk.castShadow = true;
    desk.receiveShadow = true;
    this.group.add(desk);

    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.1, 0.82), steelMat);
    deskTop.position.set(RECEPTION_POSITION.x, 0.98, RECEPTION_POSITION.z);
    this.group.add(deskTop);

    // Monitor on reception
    const mon = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.36, 0.06), this.metalMat);
    mon.position.set(RECEPTION_POSITION.x - 0.3, 1.25, RECEPTION_POSITION.z - 0.12);
    mon.rotation.y = 0.2;
    this.group.add(mon);
    const monScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.28), this.neonAMat);
    monScreen.position.set(RECEPTION_POSITION.x - 0.29, 1.25, RECEPTION_POSITION.z - 0.08);
    monScreen.rotation.y = 0.2;
    this.group.add(monScreen);

    // Decorative waiting bench
    const benchSeat = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.16, 0.56), new THREE.MeshStandardMaterial({ color: 0x232730, roughness: 0.75 }));
    benchSeat.position.set(0.2, 0.46, 4.1);
    benchSeat.castShadow = true;
    this.group.add(benchSeat);
    [-0.95, 1.35].forEach((bx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.46), steelMat);
      leg.position.set(bx, 0.21, 4.1);
      this.group.add(leg);
    });

    // Potted loft plant in left-back corner
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.48, 10), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 }));
    pot.position.set(-4.95, 0.24, -2.9);
    pot.castShadow = true;
    this.group.add(pot);
    const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.8 }));
    foliage.position.set(-4.95, 0.88, -2.9);
    foliage.castShadow = true;
    this.group.add(foliage);

    // VIP Zone pigment station (unlocked after Chair 3)
    this.vipGroup = new THREE.Group();
    this.vipGroup.position.set(VIP_ZONE_POSITION.x, 0, VIP_ZONE_POSITION.z);

    const vipPad = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 1.12, 0.1, 20),
      new THREE.MeshBasicMaterial({ color: 0x64748b })
    );
    vipPad.position.y = 0.05;
    this.vipPad = vipPad;
    this.vipGroup.add(vipPad);

    this.vipStand = new THREE.Group();
    const vipTable = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.82, 0.65), this.metalMat);
    vipTable.position.y = 0.46;
    vipTable.castShadow = true;
    this.vipStand.add(vipTable);

    // 3 glowing pigment vials (Carbon Black, Neon UV, Gold Foil)
    [
      { x: -0.36, color: 0x475569 },
      { x: 0.0, color: 0xa855f7 },
      { x: 0.36, color: 0xfacc15 },
    ].forEach((v) => {
      const vial = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.38, 10),
        new THREE.MeshBasicMaterial({ color: v.color })
      );
      vial.position.set(v.x, 1.06, 0);
      this.vipStand.add(vial);
    });

    this.vipRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.04, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xa855f7 })
    );
    this.vipRing.rotation.x = Math.PI * 0.5;
    this.vipRing.position.y = 0.12;
    this.vipStand.add(this.vipRing);

    this.vipGroup.add(this.vipStand);
    this.vipHitBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 1.7, 1.7),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.vipHitBox.position.y = 0.8;
    this.vipGroup.add(this.vipHitBox);
    this.group.add(this.vipGroup);
  }

  getVipHitTarget() {
    return { object: this.vipHitBox, type: 'vip', index: 0 };
  }

  updateVipVisuals(unlocked, canAfford, activePigmentColor) {
    this.vipStand.visible = unlocked;
    if (unlocked) {
      this.vipPad.material.color.setHex(0x3b195c);
      this.vipRing.material.color.set(activePigmentColor || '#a855f7');
    } else {
      this.vipPad.material.color.setHex(canAfford ? 0xfacc15 : 0x64748b);
    }
  }

  applyTheme(theme) {
    if (this.floorTex) this.floorTex.dispose();
    this.floorTex = createTileFloorTexture(theme.floorA, theme.floorB);
    this.floorMat.map = this.floorTex;
    this.floorMat.needsUpdate = true;

    const hexStr = `#${theme.neonA.toString(16).padStart(6, '0')}`;
    if (this.signTex) this.signTex.dispose();
    this.signTex = createNeonSignTexture('INK FACTORY', hexStr);
    this.signMat.map = this.signTex;
    this.signMat.needsUpdate = true;

    this.wallLightMat.color.setHex(theme.wallLight);
    this.wallShadowMat.color.setHex(theme.wallShadow);
    this.wallCapMat.color.setHex(theme.wallCap);
    this.metalMat.color.setHex(theme.metal);
    this.neonAMat.color.setHex(theme.neonA);
    this.neonBMat.color.setHex(theme.neonB);
    this.woodMat.color.setHex(theme.accentProp);
  }

  pulseFever(feverActive, theme) {
    if (feverActive) {
      const pulse = (Math.sin(performance.now() * 0.015) + 1) * 0.5;
      this.neonAMat.color.setHex(pulse > 0.5 ? 0xf43f5e : 0xfacc15);
      this.neonBMat.color.setHex(pulse > 0.5 ? 0x38bdf8 : 0xa855f7);
    } else {
      this.neonAMat.color.setHex(theme.neonA);
      this.neonBMat.color.setHex(theme.neonB);
    }
  }
}
