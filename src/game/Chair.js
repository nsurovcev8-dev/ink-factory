import * as THREE from 'three';
import {
  CLEANING_DURATION_SEC,
  COLORS,
  PERFECT_ZONE_MAX,
  PERFECT_ZONE_MIN,
  READY_AUTO_COLLECT_SEC,
} from '../config.js';

export const ChairState = {
  LOCKED: 'LOCKED',
  EMPTY: 'EMPTY',
  OCCUPIED_WAIT: 'OCCUPIED_WAIT',
  IN_PROGRESS: 'IN_PROGRESS',
  READY_TO_COLLECT: 'READY_TO_COLLECT',
  CLEANING: 'CLEANING',
};

const SHARED = {
  pad: new THREE.CylinderGeometry(1.12, 1.18, 0.1, 24),
  base: new THREE.CylinderGeometry(0.45, 0.56, 0.18, 12),
  stem: new THREE.CylinderGeometry(0.11, 0.14, 0.45, 10),
  seat: new THREE.BoxGeometry(0.86, 0.2, 0.92),
  back: new THREE.BoxGeometry(0.82, 0.96, 0.18),
  armrest: new THREE.BoxGeometry(0.14, 0.12, 0.64),
  headrest: new THREE.BoxGeometry(0.46, 0.22, 0.16),
  cartTop: new THREE.BoxGeometry(0.56, 0.08, 0.44),
  cartLeg: new THREE.BoxGeometry(0.06, 0.72, 0.06),
  lampArm: new THREE.CylinderGeometry(0.035, 0.035, 2.2, 8),
  lampHead: new THREE.CylinderGeometry(0.24, 0.34, 0.18, 12),
  cone: new THREE.ConeGeometry(1.25, 2.45, 18, 1, true),
  scanBeam: new THREE.BoxGeometry(1.3, 0.06, 0.16),
  hitBox: new THREE.BoxGeometry(2.15, 2.35, 2.15),
  // Auto-artist mini figure
  artistBody: new THREE.CylinderGeometry(0.22, 0.26, 0.7, 10),
  artistHead: new THREE.SphereGeometry(0.2, 10, 8),
  artistCap: new THREE.CylinderGeometry(0.21, 0.21, 0.09, 10),
};

export class Chair {
  constructor(slotConfig, scene) {
    this.index = slotConfig.index;
    this.name = slotConfig.name;
    this.cost = slotConfig.cost;
    this.artistCost = slotConfig.artistCost;
    this.artistName = slotConfig.artistName;
    this.scene = scene;

    this.state = slotConfig.cost === 0 ? ChairState.EMPTY : ChairState.LOCKED;
    this.client = null;
    this.progress = 0; // 0..1
    this.cleanTimer = 0;
    this.readyTimer = 0;
    this.waitTimer = 0;
    this.manualHold = false;
    this.usedManualThisSession = false;
    this.hasArtist = false;
    this.bounceTimer = 0;
    this.vibrateTime = 0;
    this.artistAnim = Math.random() * 10;

    this.root = new THREE.Group();
    this.root.position.set(slotConfig.pos.x, 0, slotConfig.pos.z);

    this.visualGroup = new THREE.Group();
    this.root.add(this.visualGroup);

    this._buildMeshes();
    this.applyStateVisuals(false);
    scene.add(this.root);
  }

  _buildMeshes() {
    // Purchase / status pad on floor
    this.padMat = new THREE.MeshStandardMaterial({
      color: COLORS.padLocked,
      roughness: 0.5,
      metalness: 0.2,
    });
    this.padMesh = new THREE.Mesh(SHARED.pad, this.padMat);
    this.padMesh.position.y = 0.05;
    this.padMesh.receiveShadow = true;
    this.root.add(this.padMesh);

    // Chair assembly (hidden when LOCKED)
    this.chairGroup = new THREE.Group();
    this.visualGroup.add(this.chairGroup);

    const frameMat = new THREE.MeshStandardMaterial({ color: COLORS.chairFrame, roughness: 0.72, metalness: 0.18 });
    const cushionMat = new THREE.MeshStandardMaterial({ color: COLORS.chairCushion, roughness: 0.75, metalness: 0.08 });
    const woodMat = new THREE.MeshStandardMaterial({ color: COLORS.wood, roughness: 0.72, metalness: 0.08 });
    const steelMat = new THREE.MeshStandardMaterial({ color: COLORS.steel, roughness: 0.45, metalness: 0.35 });

    const base = new THREE.Mesh(SHARED.base, frameMat);
    base.position.y = 0.14;
    base.castShadow = true;
    this.chairGroup.add(base);

    const stem = new THREE.Mesh(SHARED.stem, steelMat);
    stem.position.y = 0.4;
    this.chairGroup.add(stem);

    const seat = new THREE.Mesh(SHARED.seat, cushionMat);
    seat.position.set(0, 0.64, 0.08);
    seat.castShadow = true;
    seat.receiveShadow = true;
    this.chairGroup.add(seat);

    const back = new THREE.Mesh(SHARED.back, cushionMat);
    back.position.set(0, 1.1, -0.34);
    back.rotation.x = -0.22;
    back.castShadow = true;
    this.chairGroup.add(back);

    const headrest = new THREE.Mesh(SHARED.headrest, cushionMat);
    headrest.position.set(0, 1.66, -0.46);
    headrest.rotation.x = -0.22;
    headrest.castShadow = true;
    this.chairGroup.add(headrest);

    const armL = new THREE.Mesh(SHARED.armrest, frameMat);
    armL.position.set(-0.48, 0.84, 0.04);
    this.chairGroup.add(armL);

    const armR = new THREE.Mesh(SHARED.armrest, frameMat);
    armR.position.set(0.48, 0.84, 0.04);
    this.chairGroup.add(armR);

    // Side ink cart
    const cart = new THREE.Group();
    cart.position.set(0.84, 0, -0.25);
    const top1 = new THREE.Mesh(SHARED.cartTop, woodMat);
    top1.position.y = 0.74;
    top1.castShadow = true;
    cart.add(top1);
    const top2 = new THREE.Mesh(SHARED.cartTop, steelMat);
    top2.position.y = 0.32;
    cart.add(top2);
    [[-0.24, -0.18], [0.24, -0.18], [-0.24, 0.18], [0.24, 0.18]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(SHARED.cartLeg, frameMat);
      leg.position.set(lx, 0.38, lz);
      cart.add(leg);
    });
    this.chairGroup.add(cart);

    // Overhead lamp + FAKE additive cone (no SpotLight!)
    const lampArm = new THREE.Mesh(SHARED.lampArm, frameMat);
    lampArm.position.set(-0.78, 1.75, -0.82);
    this.chairGroup.add(lampArm);

    const lampHead = new THREE.Mesh(SHARED.lampHead, frameMat);
    lampHead.position.set(0, 2.75, 0);
    this.chairGroup.add(lampHead);

    this.coneMat = new THREE.MeshBasicMaterial({
      color: 0xfff2cc,
      transparent: true,
      opacity: 0.085,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.lightCone = new THREE.Mesh(SHARED.cone, this.coneMat);
    this.lightCone.position.set(0, 1.48, 0);
    this.chairGroup.add(this.lightCone);

    // Sterilization scan beam
    this.scanMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.scanBeam = new THREE.Mesh(SHARED.scanBeam, this.scanMat);
    this.scanBeam.position.set(0, 1.0, 0);
    this.scanBeam.visible = false;
    this.chairGroup.add(this.scanBeam);

    // Auto-artist character (visible once hired)
    this.artistGroup = new THREE.Group();
    this.artistGroup.position.set(0.68, 0, 0.36);
    this.artistGroup.rotation.y = -Math.PI * 0.65;
    const apronMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.78, metalness: 0.1 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.7, metalness: 0.02 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.6, metalness: 0.15 });
    const aBody = new THREE.Mesh(SHARED.artistBody, apronMat);
    aBody.position.y = 0.7;
    aBody.castShadow = true;
    this.artistGroup.add(aBody);
    const aHead = new THREE.Mesh(SHARED.artistHead, skinMat);
    aHead.position.y = 1.24;
    aHead.castShadow = true;
    this.artistGroup.add(aHead);
    const aCap = new THREE.Mesh(SHARED.artistCap, capMat);
    aCap.position.y = 1.4;
    this.artistGroup.add(aCap);
    this.artistGroup.visible = false;
    this.chairGroup.add(this.artistGroup);

    // Invisible raycast hit volume (no draw cost)
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    this.hitBox = new THREE.Mesh(SHARED.hitBox, hitMat);
    this.hitBox.position.set(0, 1.15, 0);
    this.root.add(this.hitBox);

    this.seatWorldPos = new THREE.Vector3(this.root.position.x, 0.28, this.root.position.z + 0.14);
    this.overlayWorldPos = new THREE.Vector3(this.root.position.x, 2.38, this.root.position.z);
  }

  getHitTarget() {
    return { object: this.hitBox, type: 'chair', index: this.index };
  }

  setUnlocked(unlocked, withBounce = false) {
    if (unlocked && this.state === ChairState.LOCKED) {
      this.state = ChairState.EMPTY;
      if (withBounce) this.triggerBounce();
    } else if (!unlocked) {
      this.state = ChairState.LOCKED;
      if (this.client) {
        this.scene.remove(this.client.group);
        this.client.dispose();
        this.client = null;
      }
      this.progress = 0;
      this.hasArtist = false;
    }
    this.applyStateVisuals(false);
  }

  setArtistHired(hired, withBounce = false) {
    this.hasArtist = hired;
    this.artistGroup.visible = hired && this.state !== ChairState.LOCKED;
    if (hired && withBounce) {
      this.triggerBounce();
    }
  }

  setConeTheme(hex, lightLevel) {
    this.coneMat.color.setHex(hex);
    this.coneMat.opacity = Math.min(0.22, 0.075 + (lightLevel - 1) * 0.014);
  }

  applyStateVisuals(canAffordLock) {
    const unlocked = this.state !== ChairState.LOCKED;
    this.chairGroup.visible = unlocked;
    this.artistGroup.visible = unlocked && this.hasArtist;

    if (!unlocked) {
      this.padMat.color.setHex(canAffordLock ? 0x38bdf8 : 0x64748b);
      this.padMat.emissive.setHex(canAffordLock ? 0x0c4a6e : 0x000000);
      this.padMat.emissiveIntensity = canAffordLock ? 0.45 : 0;
    } else if (this.state === ChairState.READY_TO_COLLECT) {
      this.padMat.color.setHex(0x22c55e);
      this.padMat.emissive.setHex(0x14532d);
      this.padMat.emissiveIntensity = 0.45;
    } else if (this.state === ChairState.IN_PROGRESS && this.manualHold) {
      this.padMat.color.setHex(0x38bdf8);
      this.padMat.emissive.setHex(0x0369a1);
      this.padMat.emissiveIntensity = 0.5;
    } else if (this.state === ChairState.CLEANING) {
      this.padMat.color.setHex(0x22d3ee);
      this.padMat.emissive.setHex(0x164e63);
      this.padMat.emissiveIntensity = 0.35;
    } else {
      this.padMat.color.setHex(0x2d3442);
      this.padMat.emissive.setHex(0x000000);
      this.padMat.emissiveIntensity = 0;
    }
  }

  triggerBounce() {
    this.bounceTimer = 0.35;
  }

  seatClient(client) {
    this.client = client;
    client.state = 'seated';
    client.group.position.copy(this.seatWorldPos);
    client.group.rotation.y = 0;
    client.setSeatedPose(true);
    client.triggerBounce();
    this.state = ChairState.OCCUPIED_WAIT;
    this.progress = 0;
    this.waitTimer = 0;
    this.readyTimer = 0;
    this.usedManualThisSession = false;
  }

  isInPerfectZone() {
    return this.progress >= PERFECT_ZONE_MIN && this.progress <= PERFECT_ZONE_MAX;
  }

  startWork() {
    if (this.state === ChairState.OCCUPIED_WAIT) {
      this.state = ChairState.IN_PROGRESS;
      this.progress = 0;
    }
  }

  beginCleaning(autoSterilizer) {
    this.state = ChairState.CLEANING;
    this.cleanTimer = autoSterilizer ? 0.35 : CLEANING_DURATION_SEC;
    this.cleanDuration = this.cleanTimer;
    this.scanBeam.visible = true;
  }

  updateVisuals(dt, canAffordLock, feverActive) {
    this.applyStateVisuals(canAffordLock);

    // Squash & Stretch (0 -> 1.18 -> 1.0 in 0.35s)
    if (this.bounceTimer > 0) {
      this.bounceTimer = Math.max(0, this.bounceTimer - dt);
      const t = 1 - this.bounceTimer / 0.35;
      const s = t < 0.52 ? THREE.MathUtils.lerp(0.25, 1.18, t / 0.52) : THREE.MathUtils.lerp(1.18, 1.0, (t - 0.52) / 0.48);
      this.visualGroup.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
    } else {
      this.visualGroup.scale.set(1, 1, 1);
    }

    // Vibration while player holds/swipes during IN_PROGRESS
    if (this.state === ChairState.IN_PROGRESS && this.manualHold) {
      this.vibrateTime += dt * 55;
      this.visualGroup.position.x = Math.sin(this.vibrateTime) * 0.032;
      this.visualGroup.position.z = Math.cos(this.vibrateTime * 1.2) * 0.025;
    } else {
      this.visualGroup.position.x = 0;
      this.visualGroup.position.z = 0;
    }

    // Auto-artist idle / working sway
    if (this.hasArtist && this.artistGroup.visible) {
      const working = this.state === ChairState.IN_PROGRESS;
      this.artistAnim += dt * (working ? 10 : 2.5);
      this.artistGroup.position.y = working ? Math.abs(Math.sin(this.artistAnim)) * 0.07 : Math.sin(this.artistAnim) * 0.02;
      this.artistGroup.rotation.z = working ? Math.sin(this.artistAnim * 0.5) * 0.08 : 0;
    }

    // Sterilization scan beam sweep
    if (this.state === ChairState.CLEANING) {
      this.scanBeam.visible = true;
      const p = 1 - Math.max(0, this.cleanTimer / (this.cleanDuration || CLEANING_DURATION_SEC));
      this.scanBeam.position.z = THREE.MathUtils.lerp(-0.65, 0.72, p);
      this.scanBeam.position.y = 0.92 + Math.sin(p * Math.PI) * 0.55;
    } else {
      this.scanBeam.visible = false;
    }

    // Fever glow pulse on light cone
    if (feverActive && this.state !== ChairState.LOCKED) {
      this.coneMat.opacity = 0.16 + Math.sin(performance.now() * 0.012) * 0.06;
    }
  }

  getReadyAutoCollectDelay() {
    return READY_AUTO_COLLECT_SEC;
  }

  getOverlayWorldPos() {
    this.overlayWorldPos.set(this.root.position.x, 2.48, this.root.position.z);
    return this.overlayWorldPos;
  }
}
