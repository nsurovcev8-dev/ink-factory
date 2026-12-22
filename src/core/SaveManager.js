import { AUTOSAVE_INTERVAL_SEC, SAVE_KEY, SAVE_VERSION } from '../config.js';

export class SaveManager {
  constructor(gameState, bridge) {
    this.gameState = gameState;
    this.bridge = bridge;
    this.timer = 0;
  }

  load() {
    let raw = null;
    try {
      const str = localStorage.getItem(SAVE_KEY);
      if (str) raw = JSON.parse(str);
    } catch {
      raw = null;
    }

    if (raw && typeof raw === 'object') {
      this.gameState.loadFromSave(raw);
      return raw;
    }
    return null;
  }

  async loadCloudAndMerge() {
    if (!this.bridge || !this.bridge.isConnected()) return null;
    try {
      const cloudRaw = await this.bridge.getCloudSave(SAVE_KEY);
      if (cloudRaw && typeof cloudRaw === 'object') {
        const localTs = this.gameState.lastTimestamp || 0;
        const cloudTs = cloudRaw.lastTimestamp || 0;
        if (cloudTs > localTs) {
          this.gameState.loadFromSave(cloudRaw);
          return cloudRaw;
        }
      }
    } catch {
      // graceful fallback
    }
    return null;
  }

  save() {
    const payload = this.gameState.toSaveObject();
    payload.version = SAVE_VERSION;
    payload.lastTimestamp = Date.now();
    this.gameState.lastTimestamp = payload.lastTimestamp;

    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch {
      // quota or privacy mode
    }

    if (this.bridge && this.bridge.isConnected()) {
      this.bridge.setCloudSave(SAVE_KEY, payload);
    }
    return payload;
  }

  clear() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
  }

  update(dt) {
    this.timer += dt;
    if (this.timer >= AUTOSAVE_INTERVAL_SEC) {
      this.timer = 0;
      this.save();
    }
  }
}
