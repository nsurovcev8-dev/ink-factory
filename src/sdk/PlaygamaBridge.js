export class PlaygamaBridge {
  constructor() {
    this.sdk = null;
    this.connected = false;
    this.adActive = false;
  }

  async init() {
    const candidate = window.bridge || null;
    if (!candidate || typeof candidate.initialize !== 'function') {
      this.connected = false;
      return false;
    }
    try {
      await candidate.initialize();
      this.sdk = candidate;
      this.connected = true;
      return true;
    } catch {
      this.connected = false;
      return false;
    }
  }

  isConnected() {
    return this.connected && this.sdk !== null;
  }

  sendGameReady() {
    if (!this.isConnected()) return;
    try {
      this.sdk.platform?.sendMessage?.('game_ready');
    } catch {
      // ignore
    }
  }

  async getCloudSave(key) {
    if (!this.isConnected() || !this.sdk.storage) return null;
    try {
      const value = await this.sdk.storage.get(key);
      if (!value) return null;
      return typeof value === 'string' ? JSON.parse(value) : value;
    } catch {
      return null;
    }
  }

  async setCloudSave(key, data) {
    if (!this.isConnected() || !this.sdk.storage) return false;
    try {
      await this.sdk.storage.set(key, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }

  showRewarded(placement, { onPause, onResume, onReward, onFallbackUI }) {
    if (this.adActive) return;
    this.adActive = true;
    if (onPause) onPause();

    const finish = (rewarded) => {
      this.adActive = false;
      if (rewarded && onReward) onReward();
      if (onResume) onResume();
    };

    if (this.isConnected() && this.sdk.advertisement?.showRewarded) {
      let rewarded = false;
      const ad = this.sdk.advertisement;
      const stateHandler = (state) => {
        if (state === 'rewarded') {
          rewarded = true;
        } else if (state === 'closed' || state === 'failed') {
          ad.off?.('rewarded_state_changed', stateHandler);
          finish(rewarded);
        }
      };

      try {
        ad.on?.('rewarded_state_changed', stateHandler);
        ad.showRewarded(placement);
        return;
      } catch {
        ad.off?.('rewarded_state_changed', stateHandler);
      }
    }

    // Graceful local fallback when running outside Playgama iframe
    if (onFallbackUI) {
      onFallbackUI(placement, () => finish(true));
    } else {
      setTimeout(() => finish(true), 800);
    }
  }
}
