import * as THREE from 'three';
import {
  BOOST_X2_DURATION_SEC,
  CHAIR_SLOTS,
  DOOR_POSITION,
  FEVER_DURATION_SEC,
  HARD_CLIENT_FIRST_SEC,
  HARD_CLIENT_INTERVAL_MAX,
  HARD_CLIENT_INTERVAL_MIN,
  HARD_CLIENT_PATIENCE_MAX,
  HARD_CLIENT_PATIENCE_MIN,
  PIGMENTS,
  QUEUE_POSITIONS,
  SPAWN_INTERVAL_MAX,
  SPAWN_INTERVAL_MIN,
  STYLES,
  THEMES,
  UPGRADES,
  VIP_ZONE_POSITION,
} from './config.js';
import { SceneManager } from './core/SceneManager.js';
import { InputManager } from './core/InputManager.js';
import { AudioManager } from './core/AudioManager.js';
import { SaveManager } from './core/SaveManager.js';
import { GameState } from './game/GameState.js';
import {
  computeOfflineEarnings,
  computePayout,
  formatMoney,
  getChairSpeedMult,
  getLightCost,
  getPrestigeTarget,
  pickClientStyle,
} from './game/Economy.js';
import { StudioBuilder } from './game/StudioBuilder.js';
import { Chair, ChairState } from './game/Chair.js';
import { Client } from './game/Client.js';
import { VFXManager } from './game/VFXManager.js';
import { PlaygamaBridge } from './sdk/PlaygamaBridge.js';
import { HUD } from './ui/HUD.js';

class InkFactoryGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.overlayRoot = document.getElementById('world-overlays');
    this.hudRoot = document.getElementById('hud-root');

    this.pausedByAd = false;
    this.pausedByHidden = false;
    this.lastFrameTime = performance.now();
    this.spawnTimer = 0.25; // spawn first client right away!
    this.hardClientTimer = HARD_CLIENT_FIRST_SEC;
    this.particleEmitTimer = 0;

    this.queue = [];
    this.leavingClients = [];
    this.vipOverlayPos = new THREE.Vector3(VIP_ZONE_POSITION.x, 0.35, VIP_ZONE_POSITION.z);

    this.state = new GameState();
    this.bridge = new PlaygamaBridge();
    this.audio = new AudioManager();
    this.save = new SaveManager(this.state, this.bridge);
    this.sceneMgr = new SceneManager(this.canvas);
    this.studio = new StudioBuilder(this.sceneMgr.scene);
    this.vfx = new VFXManager(this.sceneMgr.scene, this.sceneMgr.camera);
    this.input = new InputManager(this.canvas, this.sceneMgr.camera);

    this.chairs = CHAIR_SLOTS.map((slot) => new Chair(slot, this.sceneMgr.scene));
    this.hud = new HUD(this.hudRoot, this.overlayRoot, {
      onToggleMute: () => this.audio.toggleMute(),
      onRewardBoost: (kind) => this.handleRewardBoost(kind),
      onBuyLight: () => this.buyLight(),
      onBuyChair: (idx) => this.buyChair(idx),
      onBuyArtist: (idx) => this.buyArtist(idx),
      onBuySterilizer: () => this.buySterilizer(),
      onBuyStyle: (id) => this.buyStyle(id),
      onBuyVipZone: () => this.buyVipZone(),
      onSelectPigment: (id) => this.selectPigment(id),
      onPrestige: () => this.openPrestige(),
    });

    this._bindEvents();
    this._bootstrap();
  }

  _bindEvents() {
    window.addEventListener('resize', () => this.sceneMgr.resize());

    document.addEventListener('visibilitychange', () => {
      const hidden = document.hidden;
      this.pausedByHidden = hidden;
      this.audio.setHiddenPaused(hidden);
      if (hidden) {
        this.save.save();
      } else {
        this.lastFrameTime = performance.now();
      }
    });

    window.addEventListener('beforeunload', () => {
      this.save.save();
    });

    this.input.setTargets([
      ...this.chairs.map((c) => c.getHitTarget()),
      this.studio.getVipHitTarget(),
    ]);

    this.input.onFirstGesture = () => {
      this.audio.unlock();
    };

    this.input.onTargetDown = (target) => {
      this.audio.unlock();
      if (target.type === 'chair') {
        const chair = this.chairs[target.index];
        this._onChairDown(chair);
      } else if (target.type === 'vip') {
        this._onVipPadClick();
      }
    };

    this.input.onTargetTap = (target) => {
      if (target.type === 'chair') {
        const chair = this.chairs[target.index];
        this._onChairTap(chair);
      }
    };

    this.input.onTargetRelease = (target) => {
      if (target.type === 'chair') {
        const chair = this.chairs[target.index];
        if (chair.state === ChairState.IN_PROGRESS && chair.manualHold && chair.isInPerfectZone()) {
          chair.manualHold = false;
          chair.perfectTriggered = true;
          this._completeTattoo(chair);
          return;
        }
        chair.manualHold = false;
      }
    };
  }

  async _bootstrap() {
    const localSave = this.save.load();
    await this.bridge.init();
    const cloudSave = await this.save.loadCloudAndMerge();
    const activeSave = cloudSave || localSave;

    this._syncWorldFromState(false);

    // Offline progress check
    if (activeSave && activeSave.lastTimestamp) {
      const offline = computeOfflineEarnings(this.state, activeSave.lastTimestamp);
      if (offline) {
        this.hud.showOfflineModal(
          offline,
          () => {
            this.state.addCash(offline.amount);
            this.audio.playCoin();
            this.hud.pulseCash();
            this.hud.showToast(`Получено +${formatMoney(offline.amount)} офлайн!`);
            this.save.save();
          },
          () => {
            this.bridge.showRewarded('offline_x2', {
              onPause: () => this._setAdPaused(true),
              onResume: () => this._setAdPaused(false),
              onFallbackUI: (p, done) => this.hud.showAdFallbackModal(p, done),
              onReward: () => {
                const doubled = offline.amount * 2;
                this.state.addCash(doubled);
                this.audio.playPerfect();
                this.hud.pulseCash();
                this.hud.showToast(`Офлайн ×2: +${formatMoney(doubled)}!`);
                this.save.save();
              },
            });
          }
        );
      }
    }

    // Expose tiny debug hook for automated smoke checks & dev inspection
    window.__INK_FACTORY__ = {
      state: this.state,
      chairs: this.chairs,
      getDrawCalls: () => this.sceneMgr.getDrawCalls(),
      saveNow: () => this.save.save(),
      spawnHardClient: () => this.spawnClient({ type: 'hard' }),
      spawnVipClient: () => this.spawnClient({ type: 'vip' }),
      forceOfflineModal: (seconds = 3600) => {
        const offline = computeOfflineEarnings(this.state, Date.now() - seconds * 1000);
        if (offline) {
          this.hud.showOfflineModal(
            offline,
            () => this.state.addCash(offline.amount),
            () => this.state.addCash(offline.amount * 2)
          );
        }
        return offline;
      },
    };

    this.bridge.sendGameReady();
    this.hud.update(this.state);

    this.lastFrameTime = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  _setAdPaused(paused) {
    this.pausedByAd = paused;
    this.audio.setAdPaused(paused);
    if (!paused) {
      this.lastFrameTime = performance.now();
    }
  }

  _syncWorldFromState(withBounce = false) {
    const theme = THEMES[this.state.prestigeLevel % THEMES.length];
    this.sceneMgr.applyTheme(theme);
    this.sceneMgr.setLightLevel(this.state.upgrades.light);
    this.studio.applyTheme(theme);

    for (const chair of this.chairs) {
      chair.setUnlocked(this.state.chairsUnlocked[chair.index], withBounce);
      chair.setArtistHired(this.state.artistsHired[chair.index], withBounce);
      chair.setConeTheme(theme.coneColor, this.state.upgrades.light);
    }
    this.sceneMgr.bakeShadows();
  }

  _onChairDown(chair) {
    if (chair.state === ChairState.LOCKED) {
      this.buyChair(chair.index);
      return;
    }

    if (chair.state === ChairState.OCCUPIED_WAIT) {
      chair.startWork();
      chair.manualHold = true;
      chair.usedManualThisSession = true;
      this.hud.dismissHint();
      return;
    }

    if (chair.state === ChairState.IN_PROGRESS) {
      chair.manualHold = true;
      chair.usedManualThisSession = true;
      this.hud.dismissHint();
      return;
    }

    if (chair.state === ChairState.READY_TO_COLLECT) {
      this._collectChair(chair);
      return;
    }

    if (chair.state === ChairState.CLEANING) {
      // Speed up cleaning on tap/press
      chair.cleanTimer = Math.max(0, chair.cleanTimer - 0.65);
      this.audio.playSterilize();
      this.vfx.spawnParticles(chair.root.position, { count: 5, color: 0x38bdf8, speed: 1.8 });
    }
  }

  _onChairTap(chair) {
    if (chair.state === ChairState.CLEANING) {
      chair.cleanTimer = Math.max(0, chair.cleanTimer - 0.55);
    } else if (chair.state === ChairState.READY_TO_COLLECT) {
      this._collectChair(chair);
    }
  }

  _onVipPadClick() {
    if (!this.state.vipUnlocked) {
      this.buyVipZone();
    } else {
      // Cycle pigments for quick tactile switching
      const idx = PIGMENTS.findIndex((p) => p.id === this.state.activePigment);
      const next = PIGMENTS[(idx + 1) % PIGMENTS.length];
      this.selectPigment(next.id);
    }
  }

  // ---------- PURCHASES ----------
  buyLight() {
    if (this.state.upgrades.light >= UPGRADES.light.maxLevel) return;
    const cost = getLightCost(this.state);
    if (!this.state.spendCash(cost)) {
      this.audio.playDeny();
      return;
    }
    this.state.upgrades.light += 1;
    const theme = THEMES[this.state.prestigeLevel % THEMES.length];
    this.sceneMgr.setLightLevel(this.state.upgrades.light);
    this.chairs.forEach((c) => c.setConeTheme(theme.coneColor, this.state.upgrades.light));
    this.audio.playPurchase();
    this.hud.showToast(`Свет Ур.${this.state.upgrades.light} (+25% скорость)`);
    this.save.save();
  }

  buyChair(index) {
    const slot = CHAIR_SLOTS[index];
    if (!slot || this.state.chairsUnlocked[index]) return;
    if (!this.state.spendCash(slot.cost)) {
      this.audio.playDeny();
      return;
    }
    this.state.chairsUnlocked[index] = true;
    const chair = this.chairs[index];
    chair.setUnlocked(true, true);
    const theme = THEMES[this.state.prestigeLevel % THEMES.length];
    chair.setConeTheme(theme.coneColor, this.state.upgrades.light);
    this.vfx.spawnParticles(chair.root.position, { count: 14, color: 0x38bdf8, speed: 3.4 });
    this.audio.playPurchase();
    this.hud.showToast(`${slot.name} открыто!`);
    this.sceneMgr.bakeShadows();
    this.save.save();
  }

  buyArtist(index) {
    const slot = CHAIR_SLOTS[index];
    if (!slot || !this.state.chairsUnlocked[index] || this.state.artistsHired[index]) return;
    if (!this.state.spendCash(slot.artistCost)) {
      this.audio.playDeny();
      return;
    }
    this.state.artistsHired[index] = true;
    const chair = this.chairs[index];
    chair.setArtistHired(true, true);
    this.vfx.spawnParticles(chair.root.position, { count: 12, color: 0x22c55e, speed: 3.0 });
    this.audio.playPurchase();
    this.hud.showToast(`${slot.artistName} нанят!`);
    this.sceneMgr.bakeShadows();
    this.save.save();
  }

  buySterilizer() {
    if (this.state.upgrades.sterilizer) return;
    if (!this.state.spendCash(UPGRADES.sterilizer.baseCost)) {
      this.audio.playDeny();
      return;
    }
    this.state.upgrades.sterilizer = true;
    this.audio.playPurchase();
    this.hud.showToast('Авто-стерилизатор установлен!');
    this.save.save();
  }

  buyStyle(styleId) {
    const style = STYLES.find((s) => s.id === styleId);
    if (!style || this.state.stylesUnlocked.includes(styleId)) return;
    if (this.state.reputation < style.repCost || this.state.cash < style.cost) {
      this.audio.playDeny();
      this.hud.showToast(`Нужно ${formatMoney(style.cost)} и ${style.repCost}★`);
      return;
    }
    this.state.spendCash(style.cost);
    this.state.stylesUnlocked.push(styleId);
    this.audio.playPurchase();
    this.hud.showToast(`Стиль «${style.name}» открыт!`);
    this.save.save();
  }

  buyVipZone() {
    if (this.state.vipUnlocked) return;
    if (!this.state.chairsUnlocked[2]) {
      this.audio.playDeny();
      this.hud.showToast('Сначала открой Кресло 3!');
      return;
    }
    if (this.state.cash < UPGRADES.vipZone.baseCost || this.state.reputation < UPGRADES.vipZone.repCost) {
      this.audio.playDeny();
      this.hud.showToast(`Нужно ${formatMoney(UPGRADES.vipZone.baseCost)} и ${UPGRADES.vipZone.repCost}★`);
      return;
    }
    this.state.spendCash(UPGRADES.vipZone.baseCost);
    this.state.vipUnlocked = true;
    this.state.activePigment = 'carbon';
    this.vipOverlayPos.y = 1.55;
    this.sceneMgr.bakeShadows();
    this.vfx.spawnParticles(this.vipOverlayPos, { count: 18, color: 0xa855f7, speed: 3.8 });
    this.audio.playPrestige();
    this.hud.showToast('VIP-зона открыта! Активен Carbon Black.');
    this.save.save();
  }

  selectPigment(pigmentId) {
    if (!this.state.vipUnlocked) {
      this.audio.playDeny();
      return;
    }
    const pig = PIGMENTS.find((p) => p.id === pigmentId);
    if (!pig) return;
    this.state.activePigment = pig.id;
    this.audio.playPurchase();
    this.hud.showToast(`Пигмент: ${pig.name} (${pig.shortDesc})`);
    this.save.save();
  }

  openPrestige() {
    const target = getPrestigeTarget(this.state);
    if (this.state.totalEarnedThisRun < target) {
      this.audio.playDeny();
      return;
    }
    const nextLevel = this.state.prestigeLevel + 1;
    const nextTheme = THEMES[nextLevel % THEMES.length];
    this.hud.showPrestigeConfirmModal(nextLevel, nextTheme.name, () => {
      // Clear active queue & clients
      for (const c of this.queue) {
        this.sceneMgr.scene.remove(c.group);
        c.dispose();
      }
      this.queue = [];
      for (const c of this.leavingClients) {
        this.sceneMgr.scene.remove(c.group);
        c.dispose();
      }
      this.leavingClients = [];

      this.state.applyPrestige();
      this._syncWorldFromState(true);
      this.audio.playPrestige();
      this.sceneMgr.addShake(0.18);
      this.vfx.spawnParticles(new THREE.Vector3(0, 1.4, 0), { count: 32, color: 0xfacc15, speed: 4.5, scale: 1.25 });
      this.hud.showToast(`Престиж #${nextLevel}! Тема: ${nextTheme.name}`);
      this.spawnTimer = 0.3;
      this.save.save();
    });
  }

  // ---------- REWARDED BOOSTS ----------
  handleRewardBoost(kind) {
    this.audio.unlock();
    this.bridge.showRewarded(`boost_${kind}`, {
      onPause: () => this._setAdPaused(true),
      onResume: () => this._setAdPaused(false),
      onFallbackUI: (p, done) => this.hud.showAdFallbackModal(p, done),
      onReward: () => {
        if (kind === 'x2') {
          this.state.boostX2Remaining = BOOST_X2_DURATION_SEC;
          this.audio.playPerfect();
          this.hud.showToast('⚡ ×2 Доход активирован на 3 мин!');
        } else if (kind === 'fever') {
          this.state.feverRemaining = FEVER_DURATION_SEC;
          this.audio.playPrestige();
          this.sceneMgr.addShake(0.12);
          this.hud.showToast('🔥 FEVER! ×2 скорость и ×1.5 чек на 30 сек!');
        } else if (kind === 'vip') {
          this.spawnClient({ type: 'vip', priority: true });
          this.audio.playHardClientBell();
          this.hud.showToast('👑 VIP-клиент (×4 чек + 1★) прибыл!');
        }
      },
    });
  }

  // ---------- CLIENT & CHAIR LOOP ----------
  spawnClient({ type = 'normal', priority = false } = {}) {
    const emptyChair = this.chairs.find((c) => c.state === ChairState.EMPTY && !this._isChairTargeted(c));
    if (!priority && !emptyChair && this.queue.length >= QUEUE_POSITIONS.length) {
      return null;
    }

    const style = pickClientStyle(this.state);
    const patience =
      type === 'hard'
        ? HARD_CLIENT_PATIENCE_MIN + Math.random() * (HARD_CLIENT_PATIENCE_MAX - HARD_CLIENT_PATIENCE_MIN)
        : type === 'vip'
          ? 24
          : 0;

    const client = new Client(style, { type, patience });
    client.group.position.set(DOOR_POSITION.x, 0, DOOR_POSITION.z);
    this.sceneMgr.scene.add(client.group);

    if (emptyChair) {
      client.state = 'walkingToChair';
      client.assignedChair = emptyChair;
      client.targetPos.set(emptyChair.root.position.x, 0, emptyChair.root.position.z + 1.0);
      this.queue.push(client);
    } else if (priority) {
      // Push to front of queue (even if temporarily full)
      this.queue.unshift(client);
      this._reassignQueueTargets();
    } else {
      client.state = 'queueing';
      this.queue.push(client);
      this._reassignQueueTargets();
    }

    if (type === 'hard' || type === 'vip') {
      this.audio.playHardClientBell();
      this.hud.showToast(
        type === 'vip' ? '👑 VIP-клиент! Заверши вручную — ×4 чек!' : '👑 Сложный клиент! Заверши вручную — ×3 + 1★'
      );
    }
    return client;
  }

  _isChairTargeted(chair) {
    return (
      this.queue.some((c) => c.assignedChair === chair) ||
      this.leavingClients.some((c) => c.assignedChair === chair)
    );
  }

  _reassignQueueTargets() {
    this.queue.forEach((client, idx) => {
      if (client.assignedChair) return;
      const slot = QUEUE_POSITIONS[Math.min(idx, QUEUE_POSITIONS.length - 1)];
      client.state = 'entering';
      client.targetPos.set(slot.x, 0, slot.z);
    });
  }

  _dispatchQueueToChairs() {
    for (const chair of this.chairs) {
      if (chair.state !== ChairState.EMPTY) continue;
      const nextIdx = this.queue.findIndex((c) => !c.assignedChair);
      if (nextIdx === -1) break;
      const client = this.queue.splice(nextIdx, 1)[0];
      client.assignedChair = chair;
      client.state = 'walkingToChair';
      client.targetPos.set(chair.root.position.x, 0, chair.root.position.z + 1.0);
      this._reassignQueueTargets();
      // Temporarily keep in queue array while walking so update() ticks it
      this.queue.push(client);
    }
  }

  _completeTattoo(chair) {
    if (!chair.client) return;
    const hitPerfect = Boolean(chair.perfectTriggered) || (chair.manualHold && chair.isInPerfectZone());
    chair.perfectTriggered = false;
    chair.manualHold = false;
    chair.client.revealTattoo();

    const result = computePayout(this.state, chair.client.style, {
      isPerfect: hitPerfect,
      clientType: chair.client.type,
    });
    chair.pendingPayout = result;
    chair.state = ChairState.READY_TO_COLLECT;
    chair.readyTimer = chair.getReadyAutoCollectDelay();
    chair.triggerBounce();

    const proj = this.sceneMgr.projectToScreen(chair.getOverlayWorldPos());
    if (result.isPerfect) {
      this.audio.playPerfect();
      this.vfx.spawnParticles(chair.root.position, { count: 16, color: 0x38bdf8, speed: 3.4, scale: 1.15 });
      if (proj.visible) this.hud.spawnFloatingText(proj.x, proj.y - 26, 'PERFECT! +50%', 'perfect');
    } else {
      this.vfx.spawnParticles(chair.root.position, { count: 8, color: 0x22c55e, speed: 2.2 });
    }
  }

  _collectChair(chair) {
    if (!chair.client) return;
    const result = chair.pendingPayout || computePayout(this.state, chair.client.style, { clientType: chair.client.type });
    chair.pendingPayout = null;

    this.state.addCash(result.amount);
    if (result.repGain > 0) {
      this.state.reputation += result.repGain;
    }

    const proj = this.sceneMgr.projectToScreen(chair.getOverlayWorldPos());
    if (proj.visible) {
      this.hud.spawnFloatingText(
        proj.x,
        proj.y - 6,
        `+${formatMoney(result.amount)}`,
        chair.client.type === 'vip' ? 'vip' : 'cash'
      );
      if (result.repGain > 0) {
        this.hud.spawnFloatingText(proj.x + 26, proj.y - 30, `+${result.repGain} ★`, 'star');
      }
    }

    this.audio.playCoin();
    this.vfx.spawnCoins(chair.root.position, chair.client.type === 'normal' ? 5 : 9, () => {
      this.hud.pulseCash();
    });

    // Send client out the door
    const client = chair.client;
    chair.client = null;
    client.setSeatedPose(false);
    client.assignedChair = null;
    client.state = 'leaving';
    client.targetPos.set(DOOR_POSITION.x, 0, DOOR_POSITION.z);
    this.leavingClients.push(client);

    chair.beginCleaning(this.state.upgrades.sterilizer);
    if (this.state.upgrades.sterilizer) {
      this.audio.playSterilize();
    }
  }

  _expireHardClient(chair) {
    const client = chair.client;
    if (!client) return;
    const proj = this.sceneMgr.projectToScreen(chair.getOverlayWorldPos());
    if (proj.visible) this.hud.spawnFloatingText(proj.x, proj.y - 12, 'Ушёл (без штрафа)', 'warn');
    chair.client = null;
    chair.manualHold = false;
    chair.pendingPayout = null;
    client.setSeatedPose(false);
    client.assignedChair = null;
    client.state = 'leaving';
    client.targetPos.set(DOOR_POSITION.x, 0, DOOR_POSITION.z);
    this.leavingClients.push(client);
    chair.state = ChairState.EMPTY;
  }

  _update(dt) {
    // Boost timers
    if (this.state.boostX2Remaining > 0) {
      this.state.boostX2Remaining = Math.max(0, this.state.boostX2Remaining - dt);
    }
    if (this.state.feverRemaining > 0) {
      this.state.feverRemaining = Math.max(0, this.state.feverRemaining - dt);
    }

    // Spawner
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnClient({ type: 'normal' });
      const speedBonus = Math.min(0.6, (this.state.upgrades.light - 1) * 0.08);
      this.spawnTimer =
        SPAWN_INTERVAL_MIN + Math.random() * (SPAWN_INTERVAL_MAX - SPAWN_INTERVAL_MIN) - speedBonus;
    }

    // Hard / Crown client timer (every 45-60s)
    this.hardClientTimer -= dt;
    if (this.hardClientTimer <= 0) {
      this.spawnClient({ type: 'hard', priority: true });
      this.hardClientTimer =
        HARD_CLIENT_INTERVAL_MIN + Math.random() * (HARD_CLIENT_INTERVAL_MAX - HARD_CLIENT_INTERVAL_MIN);
    }

    // Move queued & walking-to-chair clients
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const c = this.queue[i];
      const arrived = c.update(dt);
      if (arrived && c.state === 'walkingToChair' && c.assignedChair) {
        const chair = c.assignedChair;
        this.queue.splice(i, 1);
        c.assignedChair = null;
        if (chair.state === ChairState.EMPTY) {
          chair.seatClient(c);
        } else {
          // Chair got occupied meanwhile, put back in queue
          c.state = 'queueing';
          this.queue.push(c);
          this._reassignQueueTargets();
        }
      } else if (arrived && c.state === 'entering') {
        c.state = 'queueing';
      }
    }

    // Move leaving clients
    for (let i = this.leavingClients.length - 1; i >= 0; i--) {
      const c = this.leavingClients[i];
      const arrived = c.update(dt);
      if (arrived) {
        this.sceneMgr.scene.remove(c.group);
        c.dispose();
        this.leavingClients.splice(i, 1);
      }
    }

    this._dispatchQueueToChairs();

    // Update chairs & machine audio
    let anyManualWorking = false;
    const feverActive = this.state.feverRemaining > 0;
    this.particleEmitTimer -= dt;
    const emitNow = this.particleEmitTimer <= 0;
    if (emitNow) this.particleEmitTimer = 0.08;

    for (const chair of this.chairs) {
      if (chair.client && (chair.client.type === 'hard' || chair.client.type === 'vip')) {
        if (chair.state !== ChairState.READY_TO_COLLECT) {
          chair.client.patienceLeft -= dt;
          if (chair.client.patienceLeft <= 0) {
            this._expireHardClient(chair);
            continue;
          }
        }
      }

      if (chair.state === ChairState.OCCUPIED_WAIT) {
        chair.waitTimer += dt;
        // Auto-artist starts right away; without artist wait briefly then start on click or nudge
        if (chair.hasArtist && chair.waitTimer >= 0.25) {
          chair.startWork();
        } else if (chair.manualHold) {
          chair.startWork();
        }
      } else if (chair.state === ChairState.IN_PROGRESS) {
        const isManual = chair.manualHold && this.input.getActiveChairIndex() === chair.index;
        chair.manualHold = isManual;
        const speedMult = getChairSpeedMult(this.state, {
          manual: isManual,
          hasArtist: chair.hasArtist,
        });

        if (isManual) {
          anyManualWorking = true;
          if (emitNow) {
            const pColor = chair.isInPerfectZone() ? 0x22c55e : chair.client.style.inkColor;
            this.vfx.spawnParticles(chair.root.position, { count: 2, color: pColor, speed: 2.0, scale: 0.75 });
          }
        }

        if (speedMult > 0 && chair.client) {
          chair.progress += (dt * speedMult) / chair.client.style.duration;
          if (chair.progress >= 1.0) {
            chair.progress = 1.0;
            this._completeTattoo(chair);
          }
        }
      } else if (chair.state === ChairState.READY_TO_COLLECT) {
        chair.readyTimer -= dt;
        if (chair.readyTimer <= 0) {
          this._collectChair(chair);
        }
      } else if (chair.state === ChairState.CLEANING) {
        chair.cleanTimer -= dt;
        if (chair.cleanTimer <= 0) {
          chair.state = ChairState.EMPTY;
          chair.triggerBounce();
        }
      }

      const canAffordLock = chair.state === ChairState.LOCKED && this.state.cash >= chair.cost;
      chair.updateVisuals(dt, canAffordLock, feverActive);
    }

    this.audio.setMachineActive(anyManualWorking, 1 + this.input.swipeSpeed);

    const theme = THEMES[this.state.prestigeLevel % THEMES.length];
    this.studio.pulseFever(feverActive, theme);
    const vipCanAfford =
      !this.state.vipUnlocked &&
      this.state.chairsUnlocked[2] &&
      this.state.cash >= UPGRADES.vipZone.baseCost &&
      this.state.reputation >= UPGRADES.vipZone.repCost;
    this.studio.updateVipVisuals(this.state.vipUnlocked, vipCanAfford, this.state.getActivePigmentObj().color);

    this.vfx.update(dt);
    this.sceneMgr.update(dt);
    this.save.update(dt);
  }

  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));

    if (this.pausedByAd || this.pausedByHidden) {
      this.lastFrameTime = now;
      return;
    }

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    this._update(dt);
    this.sceneMgr.render();
    this.hud.update(this.state);
    this.hud.updateWorldOverlays(this.chairs, this.vipOverlayPos, this.state, this.sceneMgr);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new InkFactoryGame();
});
