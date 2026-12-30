import * as THREE from 'three';
import { THEMES } from '../config.js';

export class SceneManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.isMobile = window.innerWidth <= 700 || /Mobi|Android/i.test(navigator.userAgent);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !this.isMobile,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.15 : 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(THEMES[0].bg);
    this.scene.fog = new THREE.Fog(THEMES[0].bg, 26, 56);

    // Narrow-FOV isometric perspective camera (30 deg)
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.5, 100);
    this.baseTarget = new THREE.Vector3(0.0, 0.75, 0.45);
    this.shakeOffset = new THREE.Vector3();
    this.shakeIntensity = 0;

    // 2-light setup matching photo-1.jpg warm loft + cool window bounce
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x262936, 1.05);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfff4e0, 1.35);
    this.dirLight.position.set(10, 16, 11);
    this.dirLight.castShadow = true;
    const shadowSize = this.isMobile ? 512 : 1024;
    this.dirLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 42;
    const d = 9.5;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0007;
    this.dirLight.shadow.normalBias = 0.03;
    this.scene.add(this.dirLight);

    this._projVec = new THREE.Vector3();
    this._camDir = new THREE.Vector3(0.56, 0.68, 0.84).normalize(); // matches photo-1 isometric framing
    this.width = window.innerWidth;
    this.height = window.innerHeight;

    this.resize();
  }

  bakeShadows() {
    this.renderer.shadowMap.needsUpdate = true;
  }

  applyTheme(theme) {
    this.scene.background.setHex(theme.bg);
    this.scene.fog.color.setHex(theme.bg);
    this.hemiLight.color.setHex(theme.hemiSky);
    this.hemiLight.groundColor.setHex(theme.hemiGround);
    this.dirLight.color.setHex(theme.dirColor);
  }

  setLightLevel(level) {
    // Gentle brightness boost as player upgrades studio lighting
    const bonus = Math.min(0.32, (level - 1) * 0.03);
    this.hemiLight.intensity = 0.9 + bonus * 0.6;
    this.dirLight.intensity = 1.1 + bonus;
  }

  addShake(amount) {
    this.shakeIntensity = Math.min(0.22, this.shakeIntensity + amount);
  }

  update(dt) {
    if (this.shakeIntensity > 0.001) {
      this.shakeOffset.set(
        (Math.random() - 0.5) * this.shakeIntensity,
        (Math.random() - 0.5) * this.shakeIntensity * 0.7,
        (Math.random() - 0.5) * this.shakeIntensity
      );
      this.shakeIntensity *= Math.pow(0.001, dt);
    } else {
      this.shakeOffset.set(0, 0, 0);
      this.shakeIntensity = 0;
    }

    this.camera.position.copy(this.baseCameraPos).add(this.shakeOffset);
    this.camera.lookAt(this.baseTarget);
  }

  resize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.width = w;
    this.height = h;
    this.isMobile = w <= 700;

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.15 : 1.5));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;

    // Fit studio footprint (~12.4 wide x ~9.2 deep x ~3.4 tall) into central 70% safe zone
    // accounting for top 12% HUD and bottom 15% shop bar
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const tanHalfFov = Math.tan(fovRad * 0.5);

    const studioRadiusW = h < w ? 7.4 : 6.4;
    const studioRadiusH = 4.9;
    const safeFracH = h < w ? 0.68 : 0.60;
    const safeFracW = h < w ? 0.78 : 0.92;

    const distForH = studioRadiusH / (tanHalfFov * safeFracH);
    const distForW = studioRadiusW / (tanHalfFov * this.camera.aspect * safeFracW);
    const dist = Math.max(distForH, distForW, 18);

    // Keep camera far plane and fog safely past the studio diorama at any aspect ratio
    this.camera.far = Math.max(120, dist * 3.5);
    this.scene.fog.near = dist * 1.5;
    this.scene.fog.far = dist * 3.2;

    // Shift look target slightly in Y so studio sits neatly between top 12% and bottom 15%
    const targetOffsetY = h < w ? 0.3 : 0.45;
    this.baseTarget.set(0.0, targetOffsetY, 0.5);

    this.baseCameraPos = this.baseTarget.clone().addScaledVector(this._camDir, dist);
    this.camera.position.copy(this.baseCameraPos);
    this.camera.lookAt(this.baseTarget);
    this.camera.updateProjectionMatrix();
  }

  projectToScreen(worldPos) {
    this._projVec.copy(worldPos).project(this.camera);
    const x = (this._projVec.x * 0.5 + 0.5) * this.width;
    const y = (-this._projVec.y * 0.5 + 0.5) * this.height;
    const visible = this._projVec.z >= -1 && this._projVec.z <= 1;
    return { x, y, visible };
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  getDrawCalls() {
    return this.renderer.info.render.calls;
  }

  dispose() {
    this.renderer.dispose();
  }
}
