import * as THREE from 'three';
import { buildStylizedCharacter } from './CharacterBuilder.js';

const PRESETS = [
  { skin: '#f1c2a0', shirt: '#272c36', pants: '#355c8a', shoe: '#e11d48', hairColor: '#2a1f18', hairStyle: 'rainbow', female: true, sleeveColor: '#1f242e' },
  { skin: '#c68642', shirt: '#2f855a', pants: '#1f2937', shoe: '#f8fafc', hairColor: '#1f1612', hairStyle: 'afro', female: false },
  { skin: '#f5cfa8', shirt: '#eab308', pants: '#334155', shoe: '#e11d48', hairColor: '#b45309', hairStyle: 'bob', female: true },
  { skin: '#e8be9e', shirt: '#3b82f6', pants: '#1e293b', shoe: '#facc15', hairColor: '#2c1e16', hairStyle: 'pomp', female: false },
  { skin: '#d49a6a', shirt: '#ec4899', pants: '#334155', shoe: '#e8ecf2', hairColor: '#1e1b24', hairStyle: 'bob', female: true },
  { skin: '#f3d0b5', shirt: '#6366f1', pants: '#1e2128', shoe: '#38bdf8', hairColor: '#5c3a21', hairStyle: 'pomp', female: false },
];

let presetCursor = 0;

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

    const basePreset = PRESETS[presetCursor % PRESETS.length];
    presetCursor += 1;

    const opts =
      type === 'vip'
        ? {
            skin: '#a56e3f',
            shirt: '#3f2e1f',
            pants: '#1f242d',
            shoe: '#facc15',
            hairColor: '#181310',
            hairStyle: 'pomp',
            female: false,
            isVip: true,
            goldFoil: true,
          }
        : type === 'hard'
          ? {
              ...basePreset,
              isHard: true,
              shirt: '#be123c',
              shoe: '#facc15',
            }
          : basePreset;

    this.rig = buildStylizedCharacter(opts);
    this.group = this.rig.root;
  }

  triggerBounce() {
    this.bounceTimer = 0.35;
  }

  setSeatedPose(seated) {
    this.rig.shadow.visible = !seated;
    if (seated) {
      // Reclined relaxed pose on the hydraulic tattoo bed
      this.rig.bodyPivot.position.set(0, -0.02, -0.14);
      this.rig.torsoPivot.rotation.x = -0.34;
      this.rig.headPivot.rotation.x = 0.24;
      this.rig.leftLeg.legRoot.rotation.x = -1.12;
      this.rig.rightLeg.legRoot.rotation.x = -1.12;
      this.rig.leftLeg.calfPivot.rotation.x = 0.38;
      this.rig.rightLeg.calfPivot.rotation.x = 0.38;
      this.rig.leftArm.armRoot.rotation.set(-0.4, 0, -0.22);
      this.rig.rightArm.armRoot.rotation.set(-0.72, -0.2, 0.35);
      this.rig.rightArm.elbow.rotation.set(-0.55, 0, 0);
      this.rig.leftArm.elbow.rotation.set(-0.35, 0, 0);
    } else {
      this.rig.bodyPivot.position.set(0, 0, 0);
      this.rig.torsoPivot.rotation.x = 0;
      this.rig.headPivot.rotation.x = 0;
      this.rig.leftLeg.legRoot.rotation.x = 0;
      this.rig.rightLeg.legRoot.rotation.x = 0;
      this.rig.leftLeg.calfPivot.rotation.x = 0;
      this.rig.rightLeg.calfPivot.rotation.x = 0;
      this.rig.leftArm.armRoot.rotation.set(0, 0, -0.1);
      this.rig.rightArm.armRoot.rotation.set(0, 0, 0.1);
      this.rig.leftArm.elbow.rotation.set(0, 0, 0);
      this.rig.rightArm.elbow.rotation.set(0, 0, 0);
    }
  }

  revealTattoo() {
    this.rig.setTattooRevealed(true);
  }

  update(dt) {
    this.animTime += dt;

    if (this.rig.crown) {
      this.rig.crown.rotation.y += dt * 1.4;
      this.rig.crown.position.y = 0.54 + Math.sin(this.animTime * 4) * 0.028;
    }

    // Squash & Stretch (0 -> 1.18 -> 1.0 over 0.35s)
    if (this.bounceTimer > 0) {
      this.bounceTimer = Math.max(0, this.bounceTimer - dt);
      const t = 1 - this.bounceTimer / 0.35;
      const s = t < 0.55 ? THREE.MathUtils.lerp(0.3, 1.18, t / 0.55) : THREE.MathUtils.lerp(1.18, 1.0, (t - 0.55) / 0.45);
      this.rig.bodyPivot.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
    } else {
      this.rig.bodyPivot.scale.set(1, 1, 1);
    }

    if (this.state === 'entering' || this.state === 'walkingToChair' || this.state === 'leaving') {
      const dx = this.targetPos.x - this.group.position.x;
      const dz = this.targetPos.z - this.group.position.z;
      const dist = Math.hypot(dx, dz);
      const step = this.walkSpeed * dt;

      if (dist <= step) {
        this.group.position.x = this.targetPos.x;
        this.group.position.z = this.targetPos.z;
        this.rig.leftLeg.legRoot.rotation.x = 0;
        this.rig.rightLeg.legRoot.rotation.x = 0;
        this.rig.leftLeg.calfPivot.rotation.x = 0;
        this.rig.rightLeg.calfPivot.rotation.x = 0;
        this.rig.bodyPivot.position.y = 0;
        return true;
      }

      this.group.position.x += (dx / dist) * step;
      this.group.position.z += (dz / dist) * step;
      this.group.rotation.y = Math.atan2(dx, dz);

      const phase = this.animTime * 11;
      const swing = Math.sin(phase) * 0.48;
      this.rig.leftLeg.legRoot.rotation.x = swing;
      this.rig.rightLeg.legRoot.rotation.x = -swing;
      this.rig.leftLeg.calfPivot.rotation.x = Math.max(0, -swing * 0.65);
      this.rig.rightLeg.calfPivot.rotation.x = Math.max(0, swing * 0.65);
      this.rig.leftArm.armRoot.rotation.x = -swing * 0.55;
      this.rig.rightArm.armRoot.rotation.x = swing * 0.55;
      this.rig.leftArm.elbow.rotation.x = -0.2;
      this.rig.rightArm.elbow.rotation.x = -0.2;
      this.rig.bodyPivot.position.y = Math.abs(Math.sin(phase)) * 0.055;
    } else if (this.state === 'queueing') {
      // Gentle breathing & slight head turn toward reception/chairs
      this.rig.bodyPivot.position.y = Math.sin(this.animTime * 2.4) * 0.015;
      this.rig.headPivot.rotation.y = Math.sin(this.animTime * 1.1) * 0.14;
      this.group.rotation.y = THREE.MathUtils.lerp(this.group.rotation.y, Math.PI, dt * 5);
    } else if (this.state === 'seated') {
      this.rig.headPivot.rotation.y = Math.sin(this.animTime * 1.2) * 0.12;
      this.rig.torsoPivot.scale.y = 1 + Math.sin(this.animTime * 2.6) * 0.014;
    }

    return false;
  }

  dispose() {
    this.rig.dispose();
  }
}
