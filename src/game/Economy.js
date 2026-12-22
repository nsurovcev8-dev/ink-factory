import {
  CHAIR_SLOTS,
  CLEANING_DURATION_SEC,
  FEVER_SPEED_MULT,
  HARD_CLIENT_CHECK_MULT,
  INSTANT_VIP_CHECK_MULT,
  OFFLINE_CAP_SEC,
  OFFLINE_MIN_SEC,
  OFFLINE_RATE,
  PERFECT_BONUS_MULT,
  PRESTIGE_BASE_TARGET,
  PRESTIGE_TARGET_SCALE,
  STYLES,
  UPGRADES,
} from '../config.js';

/**
 * Master Spec formula: Cost(L) = BaseCost * 1.25^(L - 1)
 */
export function calcCost(baseCost, level) {
  return Math.round(baseCost * Math.pow(1.25, Math.max(0, level - 1)));
}

/**
 * Master Spec formula: Income(L) = BaseIncome * 1.18^(L - 1)
 */
export function calcIncome(baseIncome, level) {
  return baseIncome * Math.pow(1.18, Math.max(0, level - 1));
}

export function getLightCost(state) {
  return calcCost(UPGRADES.light.baseCost, state.upgrades.light);
}

export function getLightSpeedMult(state) {
  return 1 + (state.upgrades.light - 1) * UPGRADES.light.speedPerLevel;
}

export function getPrestigeTarget(state) {
  return Math.round(PRESTIGE_BASE_TARGET * Math.pow(PRESTIGE_TARGET_SCALE, state.prestigeLevel));
}

export function getChairSpeedMult(state, { manual = false, hasArtist = false } = {}) {
  let mult = getLightSpeedMult(state);
  const pigment = state.getActivePigmentObj();
  mult *= pigment.speedMult;
  if (state.feverRemaining > 0) mult *= FEVER_SPEED_MULT;
  if (manual) mult *= 3.0;
  else if (hasArtist) mult *= 1.0;
  else mult = 0; // requires player hold/swipe or auto-artist
  return mult;
}

export function pickClientStyle(state) {
  // Bias toward the highest unlocked style while keeping variety
  const unlocked = STYLES.filter((s) => state.stylesUnlocked.includes(s.id));
  if (unlocked.length === 1) return unlocked[0];
  const roll = Math.random();
  if (roll < 0.72) return unlocked[unlocked.length - 1];
  return unlocked[Math.floor(Math.random() * unlocked.length)];
}

export function computePayout(state, style, { isPerfect = false, clientType = 'normal' } = {}) {
  const pigment = state.getActivePigmentObj();
  // Slight income scaling with light level via Income(L) formula
  const scaledBase = calcIncome(style.baseCheck, state.upgrades.light);
  let total = scaledBase * pigment.checkMult * state.getIncomeMultiplier();

  if (clientType === 'hard') total *= HARD_CLIENT_CHECK_MULT;
  else if (clientType === 'vip') total *= INSTANT_VIP_CHECK_MULT;

  const guaranteedCrit = pigment.alwaysCrit || (style.critAllowed && Math.random() < 0.14);
  const gotPerfect = isPerfect || guaranteedCrit;
  if (gotPerfect) {
    total *= 1 + PERFECT_BONUS_MULT;
  }

  let repGain = style.repReward || 0;
  if (clientType === 'hard' || clientType === 'vip') {
    repGain += 1;
  }

  return {
    amount: Math.max(1, Math.round(total)),
    isPerfect: gotPerfect,
    repGain,
  };
}

export function computeBaseDPS(state) {
  const style = state.getBestStyle();
  const pigment = state.getActivePigmentObj();
  const speed = getLightSpeedMult(state) * pigment.speedMult;
  const cleanTime = state.upgrades.sterilizer ? 0.1 : CLEANING_DURATION_SEC;
  const perChairCheck = calcIncome(style.baseCheck, state.upgrades.light) * pigment.checkMult * Math.pow(2, state.prestigeLevel);
  const cycleSec = Math.max(0.8, style.duration / speed + cleanTime);

  let dps = 0;
  for (let i = 0; i < CHAIR_SLOTS.length; i++) {
    if (state.chairsUnlocked[i] && state.artistsHired[i]) {
      dps += perChairCheck / cycleSec;
    }
  }
  return dps;
}

export function computeOfflineEarnings(state, lastTimestamp, now = Date.now()) {
  if (!lastTimestamp || now <= lastTimestamp) return null;
  const rawSec = (now - lastTimestamp) / 1000;
  if (rawSec < OFFLINE_MIN_SEC) return null;

  const dps = computeBaseDPS(state);
  if (dps <= 0) return null;

  const clampedSec = Math.min(OFFLINE_CAP_SEC, rawSec);
  const earned = Math.max(1, Math.round(dps * clampedSec * OFFLINE_RATE));
  return {
    seconds: Math.floor(clampedSec),
    amount: earned,
    capped: rawSec > OFFLINE_CAP_SEC,
  };
}

export function formatMoney(n) {
  const val = Math.floor(Number(n) || 0);
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M$`;
  if (val >= 10_000) return `${(val / 1_000).toFixed(1)}K$`;
  return `${val.toLocaleString('en-US')}$`;
}

export function formatDuration(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}ч ${m}м`;
  if (m > 0) return `${m}:${String(sec).padStart(2, '0')}`;
  return `${sec}с`;
}
