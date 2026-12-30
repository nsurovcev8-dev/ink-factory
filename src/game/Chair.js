import * as THREE from 'three';
import {
  CLEANING_DURATION_SEC,
  COLORS,
  PERFECT_ZONE_MAX,
  PERFECT_ZONE_MIN,
  READY_AUTO_COLLECT_SEC,
} from '../config.js';
import {
  createContactShadowTexture,
  createDashedPadTexture,
  createRadialGlowTexture,
  createTabletScreenTexture,
} from './ProceduralTextures.js';
import { buildStylizedCharacter } from './CharacterBuilder.js';

export const ChairState = {
  LOCKED: 'LOCKED',
  EMPTY: 'EMPTY',
  OCCUPIED_WAIT: 'OCCUPIED_WAIT',
  IN_PROGRESS: 'IN_PROGRESS',
  READY_TO_COLLECT: 'READY_TO_COLLECT',
  CLEANING: 'CLEANING',
};

const SHARED = {
  floorGlow: new THREE.PlaneGeometry(2.65, 2.65),
  basePlate: new THREE.CylinderGeometry(0.56, 0.66, 0.11, 20),
  baseRing: new THREE.TorusGeometry(0.64, 0.025, 8, 28),
  hydraulic: new THREE.CylinderGeometry(0.11, 0.135, 0.44, 14),
  seatPan: new THREE.BoxGeometry(0.86, 0.16, 0.92),
  seatBolster: new THREE.CapsuleGeometry(0.08, 0.72, 4, 8),
  backrest: new THREE.BoxGeometry(0.8, 0.88, 0.15),
  headrest: new THREE.BoxGeometry(0.46, 0.24, 0.15),
  legrest: new THREE.BoxGeometry(0.76, 0.13, 0.68),
  footPad: new THREE.BoxGeometry(0.68, 0.08, 0.22),
  armrest: new THREE.BoxGeometry(0.17, 0.09, 0.68),
  armPost: new THREE.BoxGeometry(0.07, 0.24, 0.1),
  // Supply cart
  cartShelf: new THREE.BoxGeometry(0.62, 0.045, 0.46),
  cartLeg: new THREE.CylinderGeometry(0.02, 0.02, 0.78, 8),
  cartWheel: new THREE.CylinderGeometry(0.045, 0.045, 0.03, 10),
  bottle: new THREE.CylinderGeometry(0.035, 0.038, 0.14, 8),
  spray: new THREE.CylinderGeometry(0.045, 0.048, 0.2, 8),
  gloveBox: new THREE.BoxGeometry(0.18, 0.075, 0.12),
  // Ring light (matches photo-1!)
  ringStand: new THREE.CylinderGeometry(0.022, 0.028, 2.35, 8),
  ringBoom: new THREE.CylinderGeometry(0.018, 0.018, 0.92, 8),
  ringTorus: new THREE.TorusGeometry(0.32, 0.035, 8, 26),
  cone: new THREE.ConeGeometry(1.3, 2.5, 20, 1, true),
  // Tablet tripod stand
  tripodPole: new THREE.CylinderGeometry(0.022, 0.028, 1.08, 8),
  tripodBase: new THREE.CylinderGeometry(0.2, 0.22, 0.04, 12),
  tabletBody: new THREE.BoxGeometry(0.42, 0.3, 0.03),
  tabletScreen: new THREE.PlaneGeometry(0.36, 0.24),
  // Artist rolling stool
  stoolBase: new THREE.CylinderGeometry(0.26, 0.28, 0.045, 14),
  stoolStem: new THREE.CylinderGeometry(0.035, 0.04, 0.42, 10),
  stoolSeat: new THREE.CylinderGeometry(0.21, 0.21, 0.08, 16),
  // Sterilizer scan ring
  scanRing: new THREE.TorusGeometry(0.95, 0.045, 8, 32),
  hitBox: new THREE.BoxGeometry(2.3, 2.5, 2.3),
};

let SHARED_TEXTURES = null;
function getTextures() {
  if (!SHARED_TEXTURES) {
    SHARED_TEXTURES = {
      ao: createContactShadowTexture(),
      padAvail: createDashedPadTexture('#38bdf8'),
      padLock: createDashedPadTexture('#64748b'),
      vipGlow: createRadialGlowTexture('rgba(168, 85, 247, 0.9)'),
      lampGlow: createRadialGlowTexture('rgba(224, 242, 254, 0.9)'),
      tablet: createTabletScreenTexture(),
    };
  }
  return SHARED_TEXTURES;
}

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
    this.progress = 0;
    this.cleanTimer = 0;
    this.cleanDuration = CLEANING_DURATION_SEC;
    this.readyTimer = 0;
    this.waitTimer = 0;
    this.manualHold = false;
    this.perfectTriggered = false;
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
    const tex = getTextures();

    // Soft contact AO shadow under unlocked chair
    this.aoMesh = new THREE.Mesh(
      SHARED.floorGlow,
      new THREE.MeshBasicMaterial({ map: tex.ao, transparent: true, depthWrite: false, opacity: 0.72 })
    );
    this.aoMesh.rotation.x = -Math.PI * 0.5;
    this.aoMesh.position.y = 0.012;
    this.root.add(this.aoMesh);

    // Glowing dashed unlock pad (matches "$500 UNLOCK" in photo-1.jpg!)
    this.padMat = new THREE.MeshBasicMaterial({
      map: tex.padLock,
      transparent: true,
      depthWrite: false,
      opacity: 0.92,
    });
    this.padMesh = new THREE.Mesh(SHARED.floorGlow, this.padMat);
    this.padMesh.rotation.x = -Math.PI * 0.5;
    this.padMesh.position.y = 0.025;
    this.root.add(this.padMesh);

    // Subtle status halo ring beneath chair
    this.statusHaloMat = new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.statusHalo = new THREE.Mesh(SHARED.baseRing, this.statusHaloMat);
    this.statusHalo.rotation.x = Math.PI * 0.5;
    this.statusHalo.scale.setScalar(1.48);
    this.statusHalo.position.y = 0.04;
    this.root.add(this.statusHalo);

    // ---- ANATOMICAL HYDRAULIC TATTOO BED ----
    this.chairGroup = new THREE.Group();
    this.visualGroup.add(this.chairGroup);

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x222732, roughness: 0.5, metalness: 0.45 });
    const leatherMat = new THREE.MeshStandardMaterial({
      color: this.index === 1 ? 0x2a2438 : 0x2f3542,
      roughness: 0.55,
      metalness: 0.12,
    });
    const cushionAccentMat = new THREE.MeshStandardMaterial({
      color: 0xdbe2ec,
      roughness: 0.65,
      metalness: 0.06,
    });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.82 });
    const trimMat = new THREE.MeshBasicMaterial({
      color: this.index === 1 ? 0xa855f7 : 0x38bdf8,
    });
    this.trimMat = trimMat;

    // Base plate + glowing edge trim
    const base = new THREE.Mesh(SHARED.basePlate, this.index === 0 ? cushionAccentMat : frameMat);
    base.position.y = 0.055;
    base.castShadow = true;
    base.receiveShadow = true;
    this.chairGroup.add(base);

    const trimRing = new THREE.Mesh(SHARED.baseRing, trimMat);
    trimRing.rotation.x = Math.PI * 0.5;
    trimRing.position.y = 0.06;
    trimRing.visible = this.index === 1;
    this.trimRing = trimRing;
    this.chairGroup.add(trimRing);

    const hyd = new THREE.Mesh(SHARED.hydraulic, chromeMat);
    hyd.position.y = 0.3;
    hyd.castShadow = true;
    this.chairGroup.add(hyd);

    // Seat pan + rounded bolster lip
    const seat = new THREE.Mesh(SHARED.seatPan, leatherMat);
    seat.position.set(0, 0.56, 0.02);
    seat.castShadow = true;
    seat.receiveShadow = true;
    this.chairGroup.add(seat);

    const seatFront = new THREE.Mesh(SHARED.seatBolster, leatherMat);
    seatFront.rotation.z = Math.PI * 0.5;
    seatFront.position.set(0, 0.56, 0.48);
    this.chairGroup.add(seatFront);

    // Angled footrest extension
    const legrest = new THREE.Mesh(SHARED.legrest, leatherMat);
    legrest.position.set(0, 0.41, 0.72);
    legrest.rotation.x = 0.42;
    legrest.castShadow = true;
    this.chairGroup.add(legrest);

    const footPad = new THREE.Mesh(SHARED.footPad, frameMat);
    footPad.position.set(0, 0.24, 1.04);
    footPad.rotation.x = 0.42;
    this.chairGroup.add(footPad);

    // Reclined backrest + headrest
    const back = new THREE.Mesh(SHARED.backrest, leatherMat);
    back.position.set(0, 0.99, -0.45);
    back.rotation.x = -0.34;
    back.castShadow = true;
    this.chairGroup.add(back);

    const headrest = new THREE.Mesh(SHARED.headrest, this.index === 0 ? cushionAccentMat : leatherMat);
    headrest.position.set(0, 1.5, -0.64);
    headrest.rotation.x = -0.28;
    headrest.castShadow = true;
    this.chairGroup.add(headrest);

    // Padded armrests (right one wider for tattooing forearm!)
    [-0.48, 0.48].forEach((side) => {
      const post = new THREE.Mesh(SHARED.armPost, chromeMat);
      post.position.set(side, 0.68, 0.04);
      this.chairGroup.add(post);
      const pad = new THREE.Mesh(SHARED.armrest, leatherMat);
      pad.position.set(side, 0.82, side > 0 ? 0.14 : 0.04);
      pad.scale.x = side > 0 ? 1.3 : 1.0;
      pad.castShadow = true;
      this.chairGroup.add(pad);
    });

    // ---- STOCKED ROLLING SUPPLY CART ----
    const cart = new THREE.Group();
    cart.position.set(0.95, 0, -0.32);
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x9fb0c4, roughness: 0.4, metalness: 0.35 });
    [0.14, 0.46, 0.78].forEach((sy) => {
      const s = new THREE.Mesh(SHARED.cartShelf, shelfMat);
      s.position.y = sy;
      s.castShadow = true;
      s.receiveShadow = true;
      cart.add(s);
    });
    [[-0.27, -0.19], [0.27, -0.19], [-0.27, 0.19], [0.27, 0.19]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(SHARED.cartLeg, chromeMat);
      leg.position.set(lx, 0.45, lz);
      cart.add(leg);
      const wheel = new THREE.Mesh(SHARED.cartWheel, frameMat);
      wheel.rotation.z = Math.PI * 0.5;
      wheel.position.set(lx, 0.045, lz);
      cart.add(wheel);
    });
    // Tiny colorful ink bottles + spray + glove box
    const bottleColors = [0x38bdf8, 0xf43f5e, 0xfacc15, 0xa855f7, 0x22c55e];
    bottleColors.forEach((col, i) => {
      const b = new THREE.Mesh(SHARED.bottle, new THREE.MeshStandardMaterial({ color: col, roughness: 0.3 }));
      b.position.set(-0.2 + i * 0.085, 0.87, -0.1);
      cart.add(b);
    });
    const spray = new THREE.Mesh(SHARED.spray, new THREE.MeshStandardMaterial({ color: 0xe8ecf2, roughness: 0.45 }));
    spray.position.set(0.18, 0.9, 0.1);
    cart.add(spray);
    const gloves = new THREE.Mesh(SHARED.gloveBox, new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 }));
    gloves.position.set(-0.1, 0.84, 0.11);
    cart.add(gloves);
    this.chairGroup.add(cart);

    // ---- TABLET STAND ----
    const tabletStand = new THREE.Group();
    tabletStand.position.set(-0.92, 0, 0.25);
    tabletStand.rotation.y = 0.55;
    const tBase = new THREE.Mesh(SHARED.tripodBase, frameMat);
    tBase.position.y = 0.02;
    tabletStand.add(tBase);
    const tPole = new THREE.Mesh(SHARED.tripodPole, frameMat);
    tPole.position.y = 0.56;
    tabletStand.add(tPole);
    const tBody = new THREE.Mesh(SHARED.tabletBody, frameMat);
    tBody.position.set(0, 1.12, 0);
    tBody.rotation.x = -0.45;
    tabletStand.add(tBody);
    const tScr = new THREE.Mesh(SHARED.tabletScreen, new THREE.MeshBasicMaterial({ map: tex.tablet }));
    tScr.position.set(0, 1.135, 0.017);
    tScr.rotation.x = -0.45;
    tabletStand.add(tScr);
    this.chairGroup.add(tabletStand);

    // ---- ADJUSTABLE RING LIGHT + ADDITIVE CONE ----
    const stand = new THREE.Mesh(SHARED.ringStand, frameMat);
    stand.position.set(-0.62, 1.18, -0.92);
    this.chairGroup.add(stand);

    const boom = new THREE.Mesh(SHARED.ringBoom, frameMat);
    boom.position.set(-0.22, 2.38, -0.5);
    boom.rotation.set(Math.PI * 0.42, 0, -0.48);
    this.chairGroup.add(boom);

    this.ringLightMat = new THREE.MeshBasicMaterial({ color: 0xe0f7ff });
    this.ringLight = new THREE.Mesh(SHARED.ringTorus, this.ringLightMat);
    this.ringLight.position.set(0.18, 2.34, 0.04);
    this.ringLight.rotation.x = Math.PI * 0.4;
    this.chairGroup.add(this.ringLight);

    this.coneMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.075,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.lightCone = new THREE.Mesh(SHARED.cone, this.coneMat);
    this.lightCone.position.set(0.12, 1.26, 0.04);
    this.chairGroup.add(this.lightCone);

    // Sterilization scan ring
    this.scanMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.scanBeam = new THREE.Mesh(SHARED.scanRing, this.scanMat);
    this.scanBeam.rotation.x = Math.PI * 0.5;
    this.scanBeam.position.set(0, 0.9, 0);
    this.scanBeam.visible = false;
    this.chairGroup.add(this.scanBeam);

    // ---- STYLED AUTO-ARTIST ON ROLLING STOOL ----
    this.artistGroup = new THREE.Group();
    this.artistGroup.position.set(0.84, 0, 0.52);
    this.artistGroup.rotation.y = -Math.PI * 0.62;

    const stoolBase = new THREE.Mesh(SHARED.stoolBase, frameMat);
    stoolBase.position.y = 0.04;
    this.artistGroup.add(stoolBase);
    const stoolStem = new THREE.Mesh(SHARED.stoolStem, chromeMat);
    stoolStem.position.y = 0.25;
    this.artistGroup.add(stoolStem);
    const stoolSeat = new THREE.Mesh(SHARED.stoolSeat, leatherMat);
    stoolSeat.position.y = 0.47;
    this.artistGroup.add(stoolSeat);

    const artistColors = [
      { skin: '#e8be9e', shirt: '#334155', capColor: '#1a1d24', hairColor: '#2c1d16' },
      { skin: '#d8a679', shirt: '#e2e8f0', capColor: '#1f2937', hairColor: '#1f1713' },
      { skin: '#f0c4a0', shirt: '#2f3a4a', capColor: '#3f1f3d', hairColor: '#3b2417' },
    ];
    const ac = artistColors[this.index % artistColors.length];
    this.artistRig = buildStylizedCharacter({
      skin: ac.skin,
      shirt: ac.shirt,
      pants: '#1a1e26',
      shoe: '#111827',
      hairColor: ac.hairColor,
      hairStyle: 'snapback',
      capColor: ac.capColor,
      isArtist: true,
    });
    this.artistRig.shadow.visible = false;
    this.artistRig.root.position.set(0, 0.0, 0);
    // Seated leaning pose over client's forearm
    this.artistRig.bodyPivot.position.set(0, -0.02, 0);
    this.artistRig.leftLeg.legRoot.rotation.x = -1.25;
    this.artistRig.rightLeg.legRoot.rotation.x = -1.25;
    this.artistRig.leftLeg.calfPivot.rotation.x = 1.2;
    this.artistRig.rightLeg.calfPivot.rotation.x = 1.2;
    this.artistRig.torsoPivot.rotation.x = 0.28;
    this.artistRig.headPivot.rotation.x = -0.18;
    this.artistRig.leftArm.armRoot.rotation.set(-0.85, 0.15, -0.15);
    this.artistRig.leftArm.elbow.rotation.set(-0.45, 0, 0);
    this.artistRig.rightArm.armRoot.rotation.set(-1.05, -0.22, 0.18);
    this.artistRig.rightArm.elbow.rotation.set(-0.55, 0, 0);
    this.artistGroup.add(this.artistRig.root);
    this.artistGroup.visible = false;
    this.chairGroup.add(this.artistGroup);

    // Raycast hit volume
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    this.hitBox = new THREE.Mesh(SHARED.hitBox, hitMat);
    this.hitBox.position.set(0, 1.2, 0);
    this.root.add(this.hitBox);

    this.seatWorldPos = new THREE.Vector3(this.root.position.x, 0.12, this.root.position.z + 0.05);
    this.overlayWorldPos = new THREE.Vector3(this.root.position.x, 2.55, this.root.position.z);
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
    if (hired && withBounce) this.triggerBounce();
  }

  setConeTheme(hex, lightLevel) {
    this.coneMat.color.setHex(hex);
    this.coneMat.opacity = Math.min(0.2, 0.068 + (lightLevel - 1) * 0.012);
    this.ringLightMat.color.setHex(hex);
  }

  applyStateVisuals(canAffordLock) {
    const tex = getTextures();
    const unlocked = this.state !== ChairState.LOCKED;
    this.chairGroup.visible = unlocked;
    this.aoMesh.visible = unlocked;
    this.padMesh.visible = !unlocked;
    this.artistGroup.visible = unlocked && this.hasArtist;

    if (!unlocked) {
      this.padMat.map = canAffordLock ? tex.padAvail : tex.padLock;
      this.statusHaloMat.opacity = 0;
      return;
    }

    const isVipClient = this.client && this.client.type === 'vip';
    this.trimRing.visible = this.index === 1 || isVipClient;

    if (this.state === ChairState.READY_TO_COLLECT) {
      this.statusHaloMat.color.setHex(0x22c55e);
      this.statusHaloMat.opacity = 0.72;
    } else if (isVipClient) {
      this.statusHaloMat.color.setHex(0xa855f7);
      this.statusHaloMat.opacity = 0.68;
    } else if (this.state === ChairState.IN_PROGRESS && this.manualHold) {
      this.statusHaloMat.color.setHex(0x38bdf8);
      this.statusHaloMat.opacity = 0.78;
    } else if (this.state === ChairState.CLEANING) {
      this.statusHaloMat.color.setHex(0x22d3ee);
      this.statusHaloMat.opacity = 0.55;
    } else {
      this.statusHaloMat.opacity = 0.0;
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
    this.perfectTriggered = false;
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

    // Subtle rotation on unlocked dashed floor pad
    if (this.state === ChairState.LOCKED) {
      this.padMesh.rotation.z += dt * 0.28;
    }

    // Squash & Stretch (0 -> 1.18 -> 1.0 in 0.35s)
    if (this.bounceTimer > 0) {
      this.bounceTimer = Math.max(0, this.bounceTimer - dt);
      const t = 1 - this.bounceTimer / 0.35;
      const s = t < 0.52 ? THREE.MathUtils.lerp(0.25, 1.18, t / 0.52) : THREE.MathUtils.lerp(1.18, 1.0, (t - 0.52) / 0.48);
      this.visualGroup.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
    } else {
      this.visualGroup.scale.set(1, 1, 1);
    }

    // Tactile vibration while holding/swiping
    if (this.state === ChairState.IN_PROGRESS && this.manualHold) {
      this.vibrateTime += dt * 58;
      this.visualGroup.position.x = Math.sin(this.vibrateTime) * 0.028;
      this.visualGroup.position.z = Math.cos(this.vibrateTime * 1.2) * 0.022;
    } else {
      this.visualGroup.position.x = 0;
      this.visualGroup.position.z = 0;
    }

    // Animated artist leaning & working tattoo machine
    if (this.hasArtist && this.artistGroup.visible && this.artistRig) {
      const working = this.state === ChairState.IN_PROGRESS;
      this.artistAnim += dt * (working ? 13 : 2.2);
      if (working) {
        this.artistRig.torsoPivot.rotation.x = 0.34 + Math.sin(this.artistAnim * 0.5) * 0.04;
        this.artistRig.rightArm.armRoot.rotation.x = -1.08 + Math.sin(this.artistAnim) * 0.09;
        this.artistRig.rightArm.elbow.rotation.z = Math.cos(this.artistAnim * 1.3) * 0.08;
        if (this.artistRig.machineLed) {
          this.artistRig.machineLed.material.color.setHex(
            this.isInPerfectZone() ? 0x4ade80 : this.manualHold ? 0x38bdf8 : 0xfacc15
          );
        }
      } else {
        this.artistRig.torsoPivot.rotation.x = 0.16 + Math.sin(this.artistAnim) * 0.03;
        this.artistRig.rightArm.armRoot.rotation.x = -0.6;
        if (this.artistRig.machineLed) {
          this.artistRig.machineLed.material.color.setHex(0x475569);
        }
      }
    }

    // Vertical rising scan ring during sterilization
    if (this.state === ChairState.CLEANING) {
      this.scanBeam.visible = true;
      const p = 1 - Math.max(0, this.cleanTimer / (this.cleanDuration || CLEANING_DURATION_SEC));
      this.scanBeam.position.y = THREE.MathUtils.lerp(0.2, 1.75, p);
      this.scanBeam.scale.setScalar(1.0 + Math.sin(p * Math.PI) * 0.18);
    } else {
      this.scanBeam.visible = false;
    }

    // Fever pulse
    if (feverActive && this.state !== ChairState.LOCKED) {
      this.coneMat.opacity = 0.15 + Math.sin(performance.now() * 0.012) * 0.055;
    }
  }

  getReadyAutoCollectDelay() {
    return READY_AUTO_COLLECT_SEC;
  }

  getOverlayWorldPos() {
    if (this.state === ChairState.LOCKED) {
      this.overlayWorldPos.set(this.root.position.x, 0.35, this.root.position.z);
    } else {
      this.overlayWorldPos.set(this.root.position.x, 2.35, this.root.position.z);
    }
    return this.overlayWorldPos;
  }
}
