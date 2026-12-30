import * as THREE from 'three';
import {
  createContactShadowTexture,
  createFaceTexture,
  createRainbowHairTexture,
  createTattooSleeveTexture,
} from './ProceduralTextures.js';

// Low-poly, crisp shared geometries (minimized vertex & draw-call count)
const GEO = {
  pelvis: new THREE.BoxGeometry(0.38, 0.16, 0.24),
  torso: new THREE.CapsuleGeometry(0.2, 0.3, 4, 8),
  belt: new THREE.BoxGeometry(0.41, 0.065, 0.27),
  head: new THREE.SphereGeometry(0.23, 12, 9),
  face: new THREE.SphereGeometry(0.234, 10, 7, Math.PI * 0.22, Math.PI * 0.56, Math.PI * 0.24, Math.PI * 0.52),
  upperArm: new THREE.CapsuleGeometry(0.068, 0.17, 3, 6),
  forearm: new THREE.CapsuleGeometry(0.058, 0.16, 3, 6),
  hand: new THREE.SphereGeometry(0.056, 6, 5),
  thigh: new THREE.CapsuleGeometry(0.088, 0.18, 3, 6),
  calf: new THREE.CapsuleGeometry(0.074, 0.16, 3, 6),
  shoeUpper: new THREE.BoxGeometry(0.145, 0.085, 0.245),
  shoeSole: new THREE.BoxGeometry(0.155, 0.04, 0.26),
  // Hair & accessories
  capDome: new THREE.SphereGeometry(0.242, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.56),
  capBrim: new THREE.BoxGeometry(0.27, 0.032, 0.17),
  hairCap: new THREE.SphereGeometry(0.242, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.6),
  hairCrest: new THREE.CapsuleGeometry(0.095, 0.24, 3, 7),
  bobSide: new THREE.CapsuleGeometry(0.088, 0.17, 3, 6),
  afro: new THREE.SphereGeometry(0.255, 10, 7),
  beardChin: new THREE.SphereGeometry(0.215, 9, 6, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
  apronFront: new THREE.BoxGeometry(0.37, 0.58, 0.05),
  crownBand: new THREE.CylinderGeometry(0.21, 0.165, 0.18, 6),
  shadowDisc: new THREE.PlaneGeometry(0.92, 0.92),
  // Tattoo machine
  gunBody: new THREE.BoxGeometry(0.065, 0.075, 0.21),
  gunLed: new THREE.SphereGeometry(0.025, 6, 5),
};

// Material & texture caches — ZERO canvas generation or GPU upload on client spawn!
const MAT_CACHE = new Map();
const FACE_MAT_CACHE = new Map();
const INK_MAT_CACHE = new Map();

function getStdMat(color, roughness = 0.68, metalness = 0.06) {
  const key = `${color}|${roughness}|${metalness}`;
  let mat = MAT_CACHE.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    MAT_CACHE.set(key, mat);
  }
  return mat;
}

function getFaceMat(skin, beard, beardColor, female, sunglasses) {
  const key = `${skin}|${beard ? 1 : 0}|${beardColor}|${female ? 1 : 0}|${sunglasses ? 1 : 0}`;
  let mat = FACE_MAT_CACHE.get(key);
  if (!mat) {
    const tex = createFaceTexture({ skin, beard, beardColor, female, sunglasses, smile: true });
    mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65, metalness: 0.02 });
    FACE_MAT_CACHE.set(key, mat);
  }
  return mat;
}

function getInkedArmMat(skin, isVip) {
  const key = `${skin}|${isVip ? 1 : 0}`;
  let mat = INK_MAT_CACHE.get(key);
  if (!mat) {
    const tex = createTattooSleeveTexture(skin, isVip ? '#fde047' : '#1e293b', isVip);
    mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: isVip ? 0xfacc15 : 0x000000,
      emissiveIntensity: isVip ? 0.45 : 0,
      roughness: 0.58,
      metalness: isVip ? 0.35 : 0.04,
    });
    INK_MAT_CACHE.set(key, mat);
  }
  return mat;
}

const SHARED_MATS = {
  shadow: null,
  shoeSole: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 }),
  glove: new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.45, metalness: 0.15 }),
  belt: new THREE.MeshStandardMaterial({ color: 0x1e2128, roughness: 0.65, metalness: 0.2 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x713f12, emissiveIntensity: 0.35, roughness: 0.25, metalness: 0.8 }),
  apron: new THREE.MeshStandardMaterial({ color: 0x1f242d, roughness: 0.82 }),
  gunMetal: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.72 }),
  rainbowHair: null,
  sideFade: new THREE.MeshStandardMaterial({ color: 0x3b2c40, roughness: 0.85 }),
};

function getShadowMat() {
  if (!SHARED_MATS.shadow) {
    SHARED_MATS.shadow = new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
  }
  return SHARED_MATS.shadow;
}

function getRainbowHairMat() {
  if (!SHARED_MATS.rainbowHair) {
    SHARED_MATS.rainbowHair = new THREE.MeshStandardMaterial({
      map: createRainbowHairTexture(),
      roughness: 0.55,
      metalness: 0.1,
    });
  }
  return SHARED_MATS.rainbowHair;
}

export function buildStylizedCharacter({
  skin = '#e8be9e',
  shirt = '#38bdf8',
  pants = '#2b3446',
  shoe = '#1e293b',
  hairColor = '#2a1f18',
  hairStyle = 'pomp',
  female = false,
  isArtist = false,
  isVip = false,
  isHard = false,
  capColor = '#1e2128',
  sleeveColor = null,
} = {}) {
  const root = new THREE.Group();

  const skinMat = getStdMat(skin, 0.62, 0.02);
  const shirtMat = getStdMat(shirt, 0.68, 0.06);
  const sleeveMat = sleeveColor ? getStdMat(sleeveColor, 0.68, 0.06) : shirtMat;
  const pantsMat = getStdMat(pants, 0.78, 0.05);
  const shoeMat = getStdMat(shoe, 0.62, 0.1);
  const hairMat = getStdMat(hairColor, 0.72, 0.05);
  const faceMat = getFaceMat(skin, isArtist, hairColor, female, isVip && !isArtist);
  const inkedArmMat = getInkedArmMat(skin, isVip);

  // Soft contact AO disc under feet (zero shadow pass cost!)
  const shadow = new THREE.Mesh(GEO.shadowDisc, getShadowMat());
  shadow.rotation.x = -Math.PI * 0.5;
  shadow.position.y = 0.015;
  root.add(shadow);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // ---- LEGS ----
  const makeLeg = (side) => {
    const legRoot = new THREE.Group();
    legRoot.position.set(side * 0.115, 0.56, 0);

    const thigh = new THREE.Mesh(GEO.thigh, pantsMat);
    thigh.position.y = -0.14;
    legRoot.add(thigh);

    const calfPivot = new THREE.Group();
    calfPivot.position.set(0, -0.27, 0);
    legRoot.add(calfPivot);

    const calf = new THREE.Mesh(GEO.calf, pantsMat);
    calf.position.y = -0.13;
    calfPivot.add(calf);

    const upper = new THREE.Mesh(GEO.shoeUpper, shoeMat);
    upper.position.set(0, -0.24, 0.045);
    calfPivot.add(upper);

    const sole = new THREE.Mesh(GEO.shoeSole, SHARED_MATS.shoeSole);
    sole.position.set(0, -0.29, 0.045);
    calfPivot.add(sole);

    return { legRoot, calfPivot };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyPivot.add(leftLeg.legRoot);
  bodyPivot.add(rightLeg.legRoot);

  // ---- TORSO ----
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.58, 0);
  bodyPivot.add(torsoPivot);

  const pelvis = new THREE.Mesh(GEO.pelvis, pantsMat);
  pelvis.position.y = 0.04;
  torsoPivot.add(pelvis);

  const belt = new THREE.Mesh(GEO.belt, SHARED_MATS.belt);
  belt.position.y = 0.11;
  torsoPivot.add(belt);

  const torso = new THREE.Mesh(GEO.torso, shirtMat);
  torso.scale.set(female ? 0.96 : 1.1, 1.0, 0.78);
  torso.position.y = 0.36;
  torsoPivot.add(torso);

  if (isArtist) {
    const apron = new THREE.Mesh(GEO.apronFront, SHARED_MATS.apron);
    apron.position.set(0, 0.16, 0.155);
    torsoPivot.add(apron);
  }

  // ---- ARMS ----
  const makeArm = (side) => {
    const armRoot = new THREE.Group();
    armRoot.position.set(side * (female ? 0.24 : 0.275), 0.5, 0);

    const upperArm = new THREE.Mesh(GEO.upperArm, isVip ? inkedArmMat : sleeveMat);
    upperArm.position.y = -0.13;
    armRoot.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.24, 0);
    armRoot.add(elbow);

    const forearm = new THREE.Mesh(GEO.forearm, isArtist || isVip ? inkedArmMat : skinMat);
    forearm.position.y = -0.12;
    elbow.add(forearm);

    const hand = new THREE.Mesh(GEO.hand, isArtist ? SHARED_MATS.glove : skinMat);
    hand.position.y = -0.26;
    elbow.add(hand);

    return { armRoot, elbow, forearm, hand };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torsoPivot.add(leftArm.armRoot);
  torsoPivot.add(rightArm.armRoot);

  // Rotary tattoo machine in artist's right hand
  let machineLed = null;
  if (isArtist) {
    const body = new THREE.Mesh(GEO.gunBody, SHARED_MATS.gunMetal);
    body.position.set(0, -0.28, 0.09);
    body.rotation.x = 0.4;
    rightArm.elbow.add(body);
    machineLed = new THREE.Mesh(GEO.gunLed, new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    machineLed.position.set(0, -0.24, 0.19);
    rightArm.elbow.add(machineLed);
  }

  // ---- HEAD ----
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.62, 0.01);
  torsoPivot.add(headPivot);

  const head = new THREE.Mesh(GEO.head, skinMat);
  head.scale.set(0.96, 1.04, 0.98);
  head.position.y = 0.25;
  headPivot.add(head);

  const face = new THREE.Mesh(GEO.face, faceMat);
  face.scale.set(0.965, 1.045, 0.99);
  face.position.y = 0.25;
  headPivot.add(face);

  // ---- HAIRSTYLES ----
  if (hairStyle === 'snapback') {
    const capMat = getStdMat(capColor, 0.7, 0.08);
    const cap = new THREE.Mesh(GEO.capDome, capMat);
    cap.position.set(0, 0.28, -0.005);
    cap.rotation.x = -0.14;
    headPivot.add(cap);
    const brim = new THREE.Mesh(GEO.capBrim, capMat);
    brim.position.set(0, 0.29, -0.22);
    brim.rotation.x = 0.22;
    headPivot.add(brim);
    const beard = new THREE.Mesh(GEO.beardChin, hairMat);
    beard.scale.set(1.01, 0.95, 1.02);
    beard.position.set(0, 0.21, 0.02);
    headPivot.add(beard);
  } else if (hairStyle === 'rainbow') {
    const fade = new THREE.Mesh(GEO.hairCap, SHARED_MATS.sideFade);
    fade.position.set(0, 0.27, -0.02);
    fade.scale.set(0.95, 0.95, 0.98);
    headPivot.add(fade);
    const crest = new THREE.Mesh(GEO.hairCrest, getRainbowHairMat());
    crest.position.set(-0.02, 0.44, 0.02);
    crest.rotation.set(0.32, 0.12, 0.2);
    crest.scale.set(1.22, 1.02, 1.28);
    headPivot.add(crest);
  } else if (hairStyle === 'bob') {
    const cap = new THREE.Mesh(GEO.hairCap, hairMat);
    cap.position.set(0, 0.28, -0.015);
    cap.scale.set(1.03, 1.02, 1.04);
    headPivot.add(cap);
    [-0.2, 0.2].forEach((sx) => {
      const side = new THREE.Mesh(GEO.bobSide, hairMat);
      side.position.set(sx, 0.2, -0.03);
      side.rotation.z = sx * -0.35;
      headPivot.add(side);
    });
  } else if (hairStyle === 'afro') {
    const afro = new THREE.Mesh(GEO.afro, hairMat);
    afro.scale.set(1.02, 0.86, 1.0);
    afro.position.set(0, 0.36, -0.03);
    headPivot.add(afro);
  } else {
    const cap = new THREE.Mesh(GEO.hairCap, hairMat);
    cap.position.set(0, 0.28, -0.02);
    headPivot.add(cap);
    const tuft = new THREE.Mesh(GEO.hairCrest, hairMat);
    tuft.position.set(0, 0.44, 0.08);
    tuft.rotation.set(Math.PI * 0.42, 0, 0);
    tuft.scale.set(1.1, 0.8, 0.72);
    headPivot.add(tuft);
  }

  // ---- SINGLE-MESH CROWN (Hard / VIP clients) ----
  let crown = null;
  if (isHard || isVip) {
    crown = new THREE.Mesh(GEO.crownBand, SHARED_MATS.gold);
    crown.position.set(0, hairStyle === 'afro' ? 0.6 : 0.54, 0.02);
    headPivot.add(crown);
  }

  return {
    root,
    bodyPivot,
    torsoPivot,
    headPivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    crown,
    shadow,
    machineLed,
    inkedArmMat,
    skinMat,
    setTattooRevealed(revealed) {
      if (isVip || isArtist) return;
      rightArm.forearm.material = revealed ? inkedArmMat : skinMat;
      leftArm.forearm.material = revealed ? inkedArmMat : skinMat;
    },
    dispose() {
      // All textures & materials are shared/cached — zero GC thrash!
    },
  };
}
