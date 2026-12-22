import { PIGMENTS, SAVE_VERSION, STYLES } from '../config.js';

export class GameState {
  constructor() {
    this.resetAll(true);
  }

  resetAll(initial = false) {
    this.version = SAVE_VERSION;
    this.cash = 0;
    this.reputation = initial ? 0 : 0;
    this.totalEarned = 0;
    this.prestigeLevel = 0;
    this.chairsUnlocked = [true, false, false];
    this.artistsHired = [false, false, false];
    this.upgrades = {
      light: 1,
      sterilizer: false,
    };
    this.stylesUnlocked = ['minimal'];
    this.vipUnlocked = false;
    this.activePigment = 'standard';
    this.lastTimestamp = Date.now();

    // Transient session state (not persisted)
    this.boostX2Remaining = 0;
    this.feverRemaining = 0;
    this.totalEarnedThisRun = 0;
  }

  applyPrestige() {
    this.prestigeLevel += 1;
    this.cash = 0;
    this.reputation = 0;
    this.totalEarnedThisRun = 0;
    this.chairsUnlocked = [true, false, false];
    this.artistsHired = [false, false, false];
    this.upgrades = {
      light: 1,
      sterilizer: false,
    };
    this.stylesUnlocked = ['minimal'];
    this.vipUnlocked = false;
    this.activePigment = 'standard';
  }

  getBestStyle() {
    let best = STYLES[0];
    for (const style of STYLES) {
      if (this.stylesUnlocked.includes(style.id)) {
        best = style;
      }
    }
    return best;
  }

  getActivePigmentObj() {
    if (!this.vipUnlocked) return PIGMENTS[0];
    return PIGMENTS.find((p) => p.id === this.activePigment) || PIGMENTS[0];
  }

  getIncomeMultiplier() {
    let mult = Math.pow(2, this.prestigeLevel);
    if (this.boostX2Remaining > 0) mult *= 2;
    if (this.feverRemaining > 0) mult *= 1.5;
    return mult;
  }

  addCash(amount) {
    const clean = Math.max(0, Math.round(amount));
    this.cash += clean;
    this.totalEarned += clean;
    this.totalEarnedThisRun += clean;
    return clean;
  }

  spendCash(amount) {
    if (this.cash < amount) return false;
    this.cash -= amount;
    return true;
  }

  toSaveObject() {
    return {
      version: SAVE_VERSION,
      cash: Math.floor(this.cash),
      reputation: Math.floor(this.reputation),
      totalEarned: Math.floor(this.totalEarned),
      prestigeLevel: this.prestigeLevel,
      chairsUnlocked: [...this.chairsUnlocked],
      artistsHired: [...this.artistsHired],
      upgrades: {
        light: this.upgrades.light,
        sterilizer: Boolean(this.upgrades.sterilizer),
      },
      stylesUnlocked: [...this.stylesUnlocked],
      vipUnlocked: Boolean(this.vipUnlocked),
      activePigment: this.activePigment,
      lastTimestamp: this.lastTimestamp,
    };
  }

  loadFromSave(raw) {
    if (!raw || typeof raw !== 'object') return;
    this.version = SAVE_VERSION;
    this.cash = Math.max(0, Number(raw.cash) || 0);
    this.reputation = Math.max(0, Number(raw.reputation) || 0);
    this.totalEarned = Math.max(0, Number(raw.totalEarned) || this.cash);
    this.prestigeLevel = Math.max(0, Math.floor(Number(raw.prestigeLevel) || 0));
    this.totalEarnedThisRun = Math.max(0, Number(raw.totalEarnedThisRun ?? this.totalEarned) || 0);

    if (Array.isArray(raw.chairsUnlocked)) {
      this.chairsUnlocked = [
        true,
        Boolean(raw.chairsUnlocked[1]),
        Boolean(raw.chairsUnlocked[2]),
      ];
    }
    if (Array.isArray(raw.artistsHired)) {
      this.artistsHired = [
        Boolean(raw.artistsHired[0]),
        Boolean(raw.artistsHired[1]),
        Boolean(raw.artistsHired[2]),
      ];
    }
    if (raw.upgrades && typeof raw.upgrades === 'object') {
      this.upgrades = {
        light: Math.max(1, Math.floor(Number(raw.upgrades.light) || 1)),
        sterilizer: Boolean(raw.upgrades.sterilizer),
      };
    }
    if (Array.isArray(raw.stylesUnlocked) && raw.stylesUnlocked.length > 0) {
      const validIds = new Set(STYLES.map((s) => s.id));
      const filtered = raw.stylesUnlocked.filter((id) => validIds.has(id));
      this.stylesUnlocked = filtered.includes('minimal') ? filtered : ['minimal', ...filtered];
    }
    this.vipUnlocked = Boolean(raw.vipUnlocked);
    const validPigments = new Set(PIGMENTS.map((p) => p.id));
    this.activePigment = validPigments.has(raw.activePigment) ? raw.activePigment : 'standard';
    this.lastTimestamp = Number(raw.lastTimestamp) || Date.now();
  }
}
