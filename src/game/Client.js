import * as THREE from 'three';

const SHARED_GEOS = {
  body: new THREE.CylinderGeometry(0.24, 0.28, 0.72, 10),
  head: new THREE.SphereGeometry(0.22, 12, 10),
  hair: new THREE.SphereGeometry(0.225, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
  crownBand: new THREE.CylinderGeometry(0.2, 0.17, 0.16, 6),
  leg: new THREE.CylinderGeometry(0.085, 0.08, 0.42, 8),
  arm: new THREE.CylinderGeometry(0.07, 0.065, 0.46, 8),
  tattooPatch: new THREE.BoxGeometry(0.05, 0.16, 0.09),
};

const SHIRT_COLORS = [0x38bdf8, 0xf43f5e, 0x22c55e, 0xfb923c, 0xa855f7, 0xe8ecf2, 0xfacc15];
const SKIN_COLORS = [0xf5cba7, 0xe0ac69, 0xc68642, 0xfce0c8, 0x8d5524];
const HAIR_COLORS = [0x1e2128, 0x5c3a21, 0xd4a373, 0x9a3412, 0x475569];

const CROWN_MAT = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
const VIP_MAT = new THREE.MeshBasicMaterial({ color: 0xc084fc });
const PANTS_MAT = new THREE.MeshStandardMaterial({ color: 0x232730, roughness: 0.85, metalness: 0.05 });

export class Client {
  constructor(style, { type = 'normal', patience = 0 } = {}) {
    this.style = style;
    this.type = type; // 'normal' | 'hard' | 'vip'
    this.patienceMax = patience;
    this.patienceLeft = patience;
    this.state = 'entering'; // entering | queueing | walkingToChair | seated | leaving | done

    this.targetPos = new THREE.Vector3();
    this.walkSpeed = 3.2;
    this.animTime = Math.random() * 10;
    this.bounceTimer = 0;

    this.group = this._buildMesh();
  }

  _buildMesh() {
    const g = new THREE.Group();

    const shirtColor =
      this.type === 'vip'
        ? 0xa855f7
        : this.type === 'hard'
          ? 0xf43f5e
          : SHIRT_COLORS[Math.floor(Math.random() * SHIRT_COLORS.length)];
    const skinColor = SKIN_COLORS[Math.floor(Math.random() * SKIN_COLORS.length)];
    const hairColor = HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)];

    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.72, metalness: 0.08 });
    const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.7, metalness: 0.02 });
    const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.85, metalness: 0.05 });

    // Legs
    this.leftLeg = new THREE.Mesh(SHARED_GEOS.leg, PANTS_MAT);
    this.leftLeg.position.set(-0.11, 0.21, 0);
    this.leftLeg.castShadow = true;
    g.add(this.leftLeg);

    this.rightLeg = new THREE.Mesh(SHARED_GEOS.leg, PANTS_MAT);
    this.rightLeg.position.set(0.11, 0.21, 0);
    this.rightLeg.castShadow = true;
    g.add(this.rightLeg);

    // Torso
    const body = new THREE.Mesh(SHARED_GEOS.body, shirtMat);
    body.position.set(0, 0.74, 0);
    body.castShadow = true;
    g.add(body);

    // Arms
    this.leftArm = new THREE.Mesh(SHARED_GEOS.arm, skinMat);
    this.leftArm.position.set(-0.31, 0.78, 0);
    this.leftArm.rotation.z = 0.14;
    g.add(this.leftArm);

    this.rightArm = new THREE.Mesh(SHARED_GEOS.arm, skinMat);
    this.rightArm.position.set(0.31, 0.78, 0);
    this.rightArm.rotation.z = -0.14;
    g.add(this.rightArm);

    // Tattoo preview patch on arm (shows when finished!)
    const tatMat = new THREE.MeshBasicMaterial({ color: this.style.inkColor });
    this.tattooPatch = new THREE.Mesh(SHARED_GEOS.tattooPatch, tatMat);
    this.tattooPatch.position.set(0.36, 0.72, 0.05);
    this.tattooPatch.visible = false;
    g.add(this.tattooPatch);

    // Head
    const head = new THREE.Mesh(SHARED_GEOS.head, skinMat);
    head.position.set(0, 1.31, 0);
    head.castShadow = true;
    g.add(head);

    // Hair cap
    const hair = new THREE.Mesh(SHARED_GEOS.hair, hairMat);
    hair.position.set(0, 1.34, -0.02);
    hair.rotation.x = -0.18;
    g.add(hair);

    // Crown for hard / VIP clients
    if (this.type === 'hard' || this.type === 'vip') {
      this.crown = new THREE.Mesh(SHARED_GEOS.crownBand, this.type === 'vip' ? VIP_MAT : CROWN_MAT);
      this.crown.position.set(0, 1.58, 0);
      g.add(this.crown);
    }

    this._materialsToDispose = [shirtMat, skinMat, hairMat, tatMat];
    return g;
  }

  triggerBounce() {
    this.bounceTimer = 0.35;
  }

  setSeatedPose(seated) {
    if (seated) {
      this.leftLeg.rotation.x = -Math.PI * 0.45;
      this.rightLeg.rotation.x = -Math.PI * 0.45;
      this.leftLeg.position.set(-0.11, 0.34, 0.14);
      this.rightLeg.position.set(0.11, 0.34, 0.14);
      this.leftArm.rotation.x = -0.35;
      this.rightArm.rotation.x = -0.55;
    } else {
      this.leftLeg.rotation.x = 0;
      this.rightLeg.rotation.x = 0;
      this.leftLeg.position.set(-0.11, 0.21, 0);
      this.rightLeg.position.set(0.11, 0.21, 0);
      this.leftArm.rotation.x = 0;
      this.rightArm.rotation.x = 0;
    }
  }

  revealTattoo() {
    if (this.tattooPatch) this.tattooPatch.visible = true;
  }

  update(dt) {
    this.animTime += dt;

    if (this.crown) {
      this.crown.rotation.y += dt * 1.8;
      this.crown.position.y = 1.58 + Math.sin(this.animTime * 4) * 0.04;
    }

    // Squash & Stretch (0 -> 1.18 -> 1.0 over 0.35s)
    if (this.bounceTimer > 0) {
      this.bounceTimer = Math.max(0, this.bounceTimer - dt);
      const t = 1 - this.bounceTimer / 0.35;
      let s;
      if (t < 0.55) {
        s = THREE.MathUtils.lerp(0.25, 1.18, t / 0.55);
      } else {
        s = THREE.MathUtils.lerp(1.18, 1.0, (t - 0.55) / 0.45);
      }
      this.group.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
    } else {
      this.group.scale.set(1, 1, 1);
    }

    if (this.state === 'entering' || this.state === 'walkingToChair' || this.state === 'leaving') {
      const dx = this.targetPos.x - this.group.position.x;
      const dz = this.targetPos.z - this.group.position.z;
      const dist = Math.hypot(dx, dz);
      const step = this.walkSpeed * dt;

      if (dist <= step) {
        this.group.position.x = this.targetPos.x;
        this.group.position.z = this.targetPos.z;
        this.leftLeg.rotation.x = 0;
        this.rightLeg.rotation.x = 0;
        return true; // arrived
      }

      this.group.position.x += (dx / dist) * step;
      this.group.position.z += (dz / dist) * step;
      this.group.rotation.y = Math.atan2(dx, dz);

      const swing = Math.sin(this.animTime * 12) * 0.45;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      this.leftArm.rotation.x = -swing * 0.7;
      this.rightArm.rotation.x = swing * 0.7;
      this.group.position.y = Math.abs(Math.sin(this.animTime * 12)) * 0.06;
    } else if (this.state === 'queueing') {
      this.group.position.y = Math.sin(this.animTime * 2.5) * 0.025;
      this.group.rotation.y = THREE.MathUtils.lerp(this.group.rotation.y, 0.0, dt * 6);
    }

    return false;
  }

  dispose() {
    for (const m of this._materialsToDispose) {
      m.dispose();
    }
    this._materialsToDispose = [];
  }
}
