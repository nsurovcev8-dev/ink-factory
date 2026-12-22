import * as THREE from 'three';

export class InputManager {
  constructor(canvas, camera) {
    this.canvas = canvas;
    this.camera = camera;
    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();

    this.targets = []; // Array of { object: THREE.Object3D, type: string, index: number }
    this.isPointerDown = false;
    this.activePointerId = null;
    this.activeTarget = null;
    this.downTime = 0;
    this.downX = 0;
    this.downY = 0;
    this.lastMoveTime = 0;
    this.swipeSpeed = 0;

    this.onFirstGesture = null;
    this.onTargetDown = null;
    this.onTargetHold = null;
    this.onTargetTap = null;
    this.onTargetRelease = null;

    this._onPointerDown = this._handlePointerDown.bind(this);
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onPointerUp = this._handlePointerUp.bind(this);

    canvas.addEventListener('pointerdown', this._onPointerDown, { passive: false });
    window.addEventListener('pointermove', this._onPointerMove, { passive: false });
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
  }

  setTargets(targets) {
    this.targets = targets;
  }

  _updateNdc(event) {
    const rect = this.canvas.getBoundingClientRect();
    this.ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  }

  _pick(event) {
    this._updateNdc(event);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const meshes = this.targets.map((t) => t.object);
    const hits = this.raycaster.intersectObjects(meshes, false);
    if (!hits.length) return null;
    const hitObj = hits[0].object;
    return this.targets.find((t) => t.object === hitObj) || null;
  }

  _handlePointerDown(event) {
    if (this.onFirstGesture) {
      this.onFirstGesture();
      this.onFirstGesture = null;
    }

    if (event.button !== undefined && event.button !== 0 && event.pointerType === 'mouse') {
      return;
    }

    this.isPointerDown = true;
    this.activePointerId = event.pointerId;
    this.downTime = performance.now();
    this.downX = event.clientX;
    this.downY = event.clientY;
    this.lastMoveTime = this.downTime;
    this.swipeSpeed = 0;

    const target = this._pick(event);
    this.activeTarget = target;
    if (target && this.onTargetDown) {
      this.onTargetDown(target, event);
    }
  }

  _handlePointerMove(event) {
    if (!this.isPointerDown || event.pointerId !== this.activePointerId) return;

    const now = performance.now();
    const dt = Math.max(8, now - this.lastMoveTime);
    const dist = Math.hypot(event.clientX - this.downX, event.clientY - this.downY);
    this.swipeSpeed = Math.min(1, dist / (dt * 0.45));
    this.lastMoveTime = now;

    // Allow swiping across chairs seamlessly
    const hovered = this._pick(event);
    if (hovered && hovered !== this.activeTarget) {
      if (this.activeTarget && this.onTargetRelease) {
        this.onTargetRelease(this.activeTarget, { switched: true });
      }
      this.activeTarget = hovered;
      if (this.onTargetDown) {
        this.onTargetDown(hovered, event);
      }
    }
  }

  _handlePointerUp(event) {
    if (!this.isPointerDown || event.pointerId !== this.activePointerId) return;

    const elapsed = performance.now() - this.downTime;
    const moved = Math.hypot(event.clientX - this.downX, event.clientY - this.downY);
    const target = this.activeTarget;

    if (target) {
      if (elapsed < 240 && moved < 22 && this.onTargetTap) {
        this.onTargetTap(target, event);
      }
      if (this.onTargetRelease) {
        this.onTargetRelease(target, { switched: false, elapsed });
      }
    }

    this.isPointerDown = false;
    this.activePointerId = null;
    this.activeTarget = null;
    this.swipeSpeed = 0;
  }

  getActiveChairIndex() {
    if (this.isPointerDown && this.activeTarget && this.activeTarget.type === 'chair') {
      return this.activeTarget.index;
    }
    return -1;
  }

  dispose() {
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
  }
}
