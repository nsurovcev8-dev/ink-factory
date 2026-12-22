import * as THREE from 'three';

const MAX_COINS = 48;
const MAX_PARTICLES = 96;

export class VFXManager {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.dummy = new THREE.Object3D();

    // InstancedMesh for Bezier-arcing coins
    const coinGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.055, 10);
    coinGeo.rotateX(Math.PI * 0.5);
    const coinMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    this.coinMesh = new THREE.InstancedMesh(coinGeo, coinMat, MAX_COINS);
    this.coinMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.coinMesh.frustumCulled = false;
    scene.add(this.coinMesh);

    this.coins = [];
    for (let i = 0; i < MAX_COINS; i++) {
      this.coins.push({
        active: false,
        t: 0,
        dur: 0.65,
        p0: new THREE.Vector3(),
        p1: new THREE.Vector3(),
        p2: new THREE.Vector3(),
      });
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.coinMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.coinMesh.instanceMatrix.needsUpdate = true;

    // InstancedMesh for ink/spark particles
    const partGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    const partMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.partMesh = new THREE.InstancedMesh(partGeo, partMat, MAX_PARTICLES);
    this.partMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.partMesh.frustumCulled = false;
    scene.add(this.partMesh);

    this.particles = [];
    this._colorTmp = new THREE.Color();
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 0.5,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        scale: 1,
      });
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.partMesh.setMatrixAt(i, this.dummy.matrix);
      this.partMesh.setColorAt(i, this._colorTmp.setHex(0x38bdf8));
    }
    this.partMesh.instanceMatrix.needsUpdate = true;
    if (this.partMesh.instanceColor) this.partMesh.instanceColor.needsUpdate = true;

    this._hudTargetVec = new THREE.Vector3();
    this._ndc = new THREE.Vector3();
  }

  _computeHudWorldTarget(ndcX = -0.68, ndcY = 0.84) {
    // Project a point near the top-left cash counter into world space ahead of camera
    this._ndc.set(ndcX, ndcY, 0.5).unproject(this.camera);
    const dir = this._ndc.sub(this.camera.position).normalize();
    return this._hudTargetVec.copy(this.camera.position).addScaledVector(dir, 14);
  }

  spawnCoins(worldOrigin, count = 6, onArrive = null) {
    const target = this._computeHudWorldTarget(-0.7, 0.82);
    let spawned = 0;
    for (let i = 0; i < MAX_COINS && spawned < count; i++) {
      const c = this.coins[i];
      if (c.active) continue;
      c.active = true;
      c.t = -spawned * 0.045;
      c.dur = 0.56 + Math.random() * 0.16;
      c.p0.copy(worldOrigin);
      c.p0.x += (Math.random() - 0.5) * 0.7;
      c.p0.y += 1.45 + Math.random() * 0.3;
      c.p0.z += (Math.random() - 0.5) * 0.7;
      c.p2.copy(target);
      c.p1.set(
        (c.p0.x + c.p2.x) * 0.5 + (Math.random() - 0.5) * 3.0,
        Math.max(c.p0.y, c.p2.y) + 1.8 + Math.random() * 1.4,
        (c.p0.z + c.p2.z) * 0.5 + (Math.random() - 0.5) * 1.6
      );
      c.onArrive = spawned === 0 ? onArrive : null;
      spawned++;
    }
  }

  spawnParticles(worldOrigin, { count = 6, color = 0x38bdf8, speed = 2.6, scale = 1.0 } = {}) {
    let spawned = 0;
    let colorDirty = false;
    for (let i = 0; i < MAX_PARTICLES && spawned < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.28 + Math.random() * 0.26;
      p.pos.set(
        worldOrigin.x + (Math.random() - 0.5) * 0.45,
        worldOrigin.y + 1.15 + Math.random() * 0.25,
        worldOrigin.z + (Math.random() - 0.5) * 0.45
      );
      p.vel.set(
        (Math.random() - 0.5) * speed * 1.4,
        speed * (0.7 + Math.random() * 0.8),
        (Math.random() - 0.5) * speed * 1.4
      );
      p.scale = scale * (0.65 + Math.random() * 0.6);
      this.partMesh.setColorAt(i, this._colorTmp.setHex(color));
      colorDirty = true;
      spawned++;
    }
    if (colorDirty && this.partMesh.instanceColor) {
      this.partMesh.instanceColor.needsUpdate = true;
    }
  }

  update(dt) {
    let coinDirty = false;
    for (let i = 0; i < MAX_COINS; i++) {
      const c = this.coins[i];
      if (!c.active) continue;
      c.t += dt;
      if (c.t < 0) continue;

      const u = Math.min(1, c.t / c.dur);
      const inv = 1 - u;
      // Quadratic Bezier
      const x = inv * inv * c.p0.x + 2 * inv * u * c.p1.x + u * u * c.p2.x;
      const y = inv * inv * c.p0.y + 2 * inv * u * c.p1.y + u * u * c.p2.y;
      const z = inv * inv * c.p0.z + 2 * inv * u * c.p1.z + u * u * c.p2.z;

      this.dummy.position.set(x, y, z);
      this.dummy.rotation.set(u * 10, u * 14, 0);
      const s = u < 0.85 ? 1.0 : (1 - u) / 0.15;
      this.dummy.scale.setScalar(Math.max(0.001, s));
      this.dummy.updateMatrix();
      this.coinMesh.setMatrixAt(i, this.dummy.matrix);
      coinDirty = true;

      if (u >= 1) {
        c.active = false;
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.coinMesh.setMatrixAt(i, this.dummy.matrix);
        if (c.onArrive) {
          c.onArrive();
          c.onArrive = null;
        }
      }
    }
    if (coinDirty) this.coinMesh.instanceMatrix.needsUpdate = true;

    let partDirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.partMesh.setMatrixAt(i, this.dummy.matrix);
        partDirty = true;
        continue;
      }

      p.vel.y -= 7.2 * dt;
      p.pos.addScaledVector(p.vel, dt);
      const s = p.scale * (1 - p.life / p.maxLife);
      this.dummy.position.copy(p.pos);
      this.dummy.rotation.set(p.life * 8, p.life * 6, 0);
      this.dummy.scale.setScalar(Math.max(0.001, s));
      this.dummy.updateMatrix();
      this.partMesh.setMatrixAt(i, this.dummy.matrix);
      partDirty = true;
    }
    if (partDirty) this.partMesh.instanceMatrix.needsUpdate = true;
  }
}
