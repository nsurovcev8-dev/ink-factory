import {
  CHAIR_SLOTS,
  PERFECT_ZONE_MAX,
  PERFECT_ZONE_MIN,
  PIGMENTS,
  STYLES,
  THEMES,
  UPGRADES,
} from '../config.js';
import {
  computeBaseDPS,
  formatDuration,
  formatMoney,
  getLightCost,
  getPrestigeTarget,
} from '../game/Economy.js';
import { ChairState } from '../game/Chair.js';
import { ICONS } from './icons.js';

const RING_R = 25;
const RING_CIRC = 2 * Math.PI * RING_R;

export class HUD {
  constructor(hudRoot, overlayRoot, callbacks) {
    this.hudRoot = hudRoot;
    this.overlayRoot = overlayRoot;
    this.cb = callbacks;
    this.activeTab = 'studio';
    this.hintDismissed = false;
    this.chairOverlays = new Map();
    this.vipOverlay = null;
    this.lastShopSignature = '';
    this.lastTopSignature = '';

    this._buildShell();
  }

  _buildShell() {
    this.hudRoot.innerHTML = `
      <div class="hud-top">
        <div class="hud-stats">
          <div class="stat-pill cash" id="pill-cash">${ICONS.cash}<span id="val-cash">0$</span></div>
          <div class="stat-pill rep" id="pill-rep">${ICONS.star}<span id="val-rep">0</span></div>
          <div class="stat-pill prestige" id="pill-prestige" style="display:none">×1</div>
          <div class="stat-pill dps" id="pill-dps">0$/с</div>
        </div>
        <div class="studio-banner" id="pill-theme">STUDIO LEVEL 1 · INDUSTRIAL LOFT</div>
        <div class="hud-actions-top">
          <button class="icon-btn" id="btn-mute" title="Звук">${ICONS.soundOn}</button>
        </div>
      </div>

      <div class="active-buffs" id="active-buffs"></div>
      <div class="hold-hint" id="hold-hint">Удерживай или свайпай по креслу — 3× скорость и Perfect!</div>

      <div class="hud-boosts">
        <button class="boost-btn boost-x2" id="btn-boost-x2">${ICONS.video}<span>2× BOOST</span><span class="ad-tag">AD</span></button>
        <button class="boost-btn vip" id="btn-boost-vip">${ICONS.crown}<span>VIP ×4</span><span class="ad-tag">AD</span></button>
        <button class="boost-btn fever" id="btn-boost-fever">${ICONS.flame}<span>FEVER</span><span class="ad-tag">AD</span></button>
      </div>

      <div class="hud-bottom">
        <div class="shop-tabs">
          <button class="tab-btn active" data-tab="studio">Студия</button>
          <button class="tab-btn" data-tab="styles">Стили</button>
          <button class="tab-btn" data-tab="vip">VIP</button>
          <button class="tab-btn" data-tab="prestige">Престиж</button>
        </div>
        <div class="shop-strip" id="shop-strip"></div>
      </div>

      <div class="toast-container" id="toast-container"></div>
    `;

    this.elCash = this.hudRoot.querySelector('#val-cash');
    this.elPillCash = this.hudRoot.querySelector('#pill-cash');
    this.elRep = this.hudRoot.querySelector('#val-rep');
    this.elPrestige = this.hudRoot.querySelector('#pill-prestige');
    this.elTheme = this.hudRoot.querySelector('#pill-theme');
    this.elDps = this.hudRoot.querySelector('#pill-dps');
    this.elMute = this.hudRoot.querySelector('#btn-mute');
    this.elBuffs = this.hudRoot.querySelector('#active-buffs');
    this.elHint = this.hudRoot.querySelector('#hold-hint');
    this.elShopStrip = this.hudRoot.querySelector('#shop-strip');
    this.elToasts = this.hudRoot.querySelector('#toast-container');

    this.elBoostX2 = this.hudRoot.querySelector('#btn-boost-x2');
    this.elBoostVip = this.hudRoot.querySelector('#btn-boost-vip');
    this.elBoostFever = this.hudRoot.querySelector('#btn-boost-fever');

    this.elMute.addEventListener('click', () => {
      const muted = this.cb.onToggleMute();
      this.elMute.innerHTML = muted ? ICONS.soundOff : ICONS.soundOn;
      this.elMute.classList.toggle('muted', muted);
    });

    this.elBoostX2.addEventListener('click', () => this.cb.onRewardBoost('x2'));
    this.elBoostVip.addEventListener('click', () => this.cb.onRewardBoost('vip'));
    this.elBoostFever.addEventListener('click', () => this.cb.onRewardBoost('fever'));

    this.tabButtons = [...this.hudRoot.querySelectorAll('.tab-btn')];
    for (const btn of this.tabButtons) {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.tab;
        this.tabButtons.forEach((b) => b.classList.toggle('active', b === btn));
        this.lastShopSignature = '';
        this.cb.onTabChanged?.();
      });
    }

    // Create VIP zone world overlay
    this.vipOverlay = document.createElement('div');
    this.vipOverlay.className = 'chair-overlay';
    this.vipOverlay.innerHTML = `<div class="chair-label"></div>`;
    this.overlayRoot.appendChild(this.vipOverlay);
  }

  dismissHint() {
    if (this.hintDismissed) return;
    this.hintDismissed = true;
    this.elHint.classList.add('hidden');
  }

  pulseCash() {
    this.elPillCash.classList.remove('pulse');
    void this.elPillCash.offsetWidth;
    this.elPillCash.classList.add('pulse');
    setTimeout(() => this.elPillCash.classList.remove('pulse'), 160);
  }

  showToast(text) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    this.elToasts.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }

  spawnFloatingText(screenX, screenY, text, kind = 'cash') {
    const el = document.createElement('div');
    el.className = `floating-text ${kind}`;
    el.textContent = text;
    el.style.left = `${screenX}px`;
    el.style.top = `${screenY}px`;
    this.overlayRoot.appendChild(el);
    setTimeout(() => el.remove(), 980);
  }

  _ensureChairOverlay(index) {
    if (this.chairOverlays.has(index)) return this.chairOverlays.get(index);
    const el = document.createElement('div');
    el.className = 'chair-overlay';

    // Radial glowing ring gauge (photo-1.jpg style!) with Perfect Finish green arc
    const zoneLen = (PERFECT_ZONE_MAX - PERFECT_ZONE_MIN) * RING_CIRC;
    const zoneOffset = -PERFECT_ZONE_MIN * RING_CIRC;

    el.innerHTML = `
      <div class="crown-badge" style="display:none"></div>
      <div class="unlock-plus" style="display:none">${ICONS.plus}</div>
      <div class="ring-wrap" style="display:none">
        <svg viewBox="0 0 64 64" class="ring-svg">
          <circle cx="32" cy="32" r="${RING_R}" class="ring-track" />
          <circle cx="32" cy="32" r="${RING_R}" class="ring-perfect-zone"
            stroke-dasharray="${zoneLen} ${RING_CIRC}"
            stroke-dashoffset="${zoneOffset}" />
          <circle cx="32" cy="32" r="${RING_R}" class="ring-fill"
            stroke-dasharray="${RING_CIRC}"
            stroke-dashoffset="${RING_CIRC}" />
        </svg>
        <div class="ring-pct">0%</div>
      </div>
      <div class="chair-label" style="display:none"></div>
    `;

    this.overlayRoot.appendChild(el);
    const refs = {
      root: el,
      crown: el.querySelector('.crown-badge'),
      unlockPlus: el.querySelector('.unlock-plus'),
      ringWrap: el.querySelector('.ring-wrap'),
      ringZone: el.querySelector('.ring-perfect-zone'),
      ringFill: el.querySelector('.ring-fill'),
      ringPct: el.querySelector('.ring-pct'),
      label: el.querySelector('.chair-label'),
    };
    this.chairOverlays.set(index, refs);
    return refs;
  }

  updateWorldOverlays(chairs, vipWorldPos, state, sceneManager) {
    for (const chair of chairs) {
      const refs = this._ensureChairOverlay(chair.index);
      const proj = sceneManager.projectToScreen(chair.getOverlayWorldPos());
      const rx = Math.round(proj.x);
      const ry = Math.round(proj.y);

      if (!proj.visible) {
        if (refs._disp !== 'none') {
          refs.root.style.display = 'none';
          refs._disp = 'none';
        }
        continue;
      }

      if (refs._disp !== 'flex') {
        refs.root.style.display = 'flex';
        refs._disp = 'flex';
      }
      if (refs._x !== rx || refs._y !== ry) {
        refs.root.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -100%)`;
        refs._x = rx;
        refs._y = ry;
      }

      let sig = '';
      if (chair.state === ChairState.LOCKED) {
        const canAfford = state.cash >= chair.cost;
        sig = `L|${chair.cost}|${canAfford ? 1 : 0}`;
        if (refs._sig === sig) continue;
        refs._sig = sig;
        refs.crown.style.display = 'none';
        refs.ringWrap.style.display = 'none';
        refs.unlockPlus.style.display = 'grid';
        refs.unlockPlus.classList.toggle('avail', canAfford);
        refs.label.style.display = 'block';
        refs.label.textContent = `${formatMoney(chair.cost)} UNLOCK`;
        refs.label.className = `chair-label ${canAfford ? 'pad-avail' : 'pad-lock'}`;
        continue;
      }

      const clientType = chair.client ? chair.client.type : '';
      const patSec = chair.client && (clientType === 'hard' || clientType === 'vip') ? Math.ceil(chair.client.patienceLeft) : 0;
      const pct = Math.floor(Math.min(1, Math.max(0, chair.progress)) * 100);
      const inPerf = chair.isInPerfectZone() ? 1 : 0;
      const cleanPct = chair.state === ChairState.CLEANING
        ? Math.floor((1 - Math.max(0, chair.cleanTimer / (chair.cleanDuration || 1.8))) * 100)
        : 0;
      sig = `${chair.state}|${clientType}|${patSec}|${pct}|${inPerf}|${chair.manualHold ? 1 : 0}|${chair.hasArtist ? 1 : 0}|${cleanPct}`;
      if (refs._sig === sig) continue;
      refs._sig = sig;

      refs.unlockPlus.style.display = 'none';
      refs.crown.style.display = 'none';
      refs.ringWrap.style.display = 'none';
      refs.ringWrap.className = 'ring-wrap';
      refs.label.style.display = 'none';
      refs.label.className = 'chair-label';

      if (clientType === 'vip') {
        refs.crown.style.display = 'inline-flex';
        refs.crown.className = 'crown-badge vip';
        refs.crown.innerHTML = `${ICONS.crown} VIP ×4 · ${patSec}с`;
      } else if (clientType === 'hard') {
        refs.crown.style.display = 'inline-flex';
        refs.crown.className = 'crown-badge';
        refs.crown.innerHTML = `${ICONS.crown} ×3 · ${patSec}с`;
      }

      if (chair.state === ChairState.OCCUPIED_WAIT) {
        refs.label.style.display = 'block';
        refs.label.textContent = chair.hasArtist ? 'Старт...' : 'ЖМИ / ДЕРЖИ';
        refs.label.classList.add('tap');
      } else if (chair.state === ChairState.IN_PROGRESS) {
        refs.ringWrap.style.display = 'grid';
        refs.ringZone.style.display = '';
        refs.ringFill.setAttribute('stroke-dashoffset', `${RING_CIRC * (1 - pct / 100)}`);
        refs.ringPct.textContent = inPerf ? 'OK!' : `${pct}%`;
        if (chair.manualHold) refs.ringWrap.classList.add('holding');
        if (inPerf) refs.ringWrap.classList.add('in-perfect');
      } else if (chair.state === ChairState.READY_TO_COLLECT) {
        refs.label.style.display = 'block';
        refs.label.textContent = 'ЗАБРАТЬ $';
        refs.label.classList.add('collect');
      } else if (chair.state === ChairState.CLEANING) {
        refs.ringWrap.style.display = 'grid';
        refs.ringWrap.classList.add('cleaning');
        refs.ringZone.style.display = 'none';
        refs.ringFill.setAttribute('stroke-dashoffset', `${RING_CIRC * (1 - cleanPct / 100)}`);
        refs.ringPct.textContent = 'UV';
      }
    }

    // VIP Zone overlay (anchored cleanly on pad)
    const vipProj = sceneManager.projectToScreen(vipWorldPos);
    const vx = Math.round(vipProj.x);
    const vy = Math.round(vipProj.y);
    if (!vipProj.visible) {
      if (this._vipDisp !== 'none') {
        this.vipOverlay.style.display = 'none';
        this._vipDisp = 'none';
      }
      return;
    }
    if (this._vipDisp !== 'flex') {
      this.vipOverlay.style.display = 'flex';
      this._vipDisp = 'flex';
    }
    if (this._vipX !== vx || this._vipY !== vy) {
      this.vipOverlay.style.transform = `translate3d(${vx}px, ${vy}px, 0) translate(-50%, -100%)`;
      this._vipX = vx;
      this._vipY = vy;
    }

    const ok = state.cash >= UPGRADES.vipZone.baseCost && state.reputation >= UPGRADES.vipZone.repCost;
    const vipSig = `${state.vipUnlocked ? 1 : 0}|${state.chairsUnlocked[2] ? 1 : 0}|${ok ? 1 : 0}|${state.activePigment}`;
    if (this._vipSig === vipSig) return;
    this._vipSig = vipSig;

    const lbl = this.vipOverlay.firstElementChild;
    if (state.vipUnlocked) {
      const pig = state.getActivePigmentObj();
      lbl.className = 'chair-label vip-tag';
      lbl.textContent = `VIP: ${pig.name}`;
      lbl.style.borderColor = pig.color;
    } else if (state.chairsUnlocked[2]) {
      lbl.className = `chair-label ${ok ? 'pad-avail' : 'pad-lock'}`;
      lbl.textContent = `VIP · ${formatMoney(UPGRADES.vipZone.baseCost)} · ${UPGRADES.vipZone.repCost}★`;
    } else {
      lbl.className = 'chair-label pad-lock';
      lbl.textContent = 'VIP (Кресло 3)';
    }
  }

  update(state) {
    const theme = THEMES[state.prestigeLevel % THEMES.length];
    const dps = computeBaseDPS(state);
    const mult = Math.pow(2, state.prestigeLevel);
    const topSig = `${Math.floor(state.cash)}|${state.reputation}|${state.prestigeLevel}|${Math.floor(dps)}|${Math.ceil(state.boostX2Remaining)}|${Math.ceil(state.feverRemaining)}`;

    if (topSig !== this.lastTopSignature) {
      this.lastTopSignature = topSig;
      this.elCash.textContent = formatMoney(state.cash);
      this.elRep.textContent = `${state.reputation}`;
      this.elTheme.textContent = `STUDIO LVL ${state.prestigeLevel + 1} · ${theme.name.toUpperCase()}`;
      this.elDps.textContent = `${formatMoney(dps)}/с`;

      if (state.prestigeLevel > 0) {
        this.elPrestige.style.display = 'inline-flex';
        this.elPrestige.textContent = `×${mult}`;
      } else {
        this.elPrestige.style.display = 'none';
      }

      let buffsHtml = '';
      if (state.boostX2Remaining > 0) {
        buffsHtml += `<div class="buff-badge x2">${ICONS.bolt} ×2 · ${formatDuration(state.boostX2Remaining)}</div>`;
      }
      if (state.feverRemaining > 0) {
        buffsHtml += `<div class="buff-badge fever">${ICONS.flame} FEVER · ${formatDuration(state.feverRemaining)}</div>`;
      }
      this.elBuffs.innerHTML = buffsHtml;

      this.elBoostX2.classList.toggle('active', state.boostX2Remaining > 0);
      this.elBoostX2.querySelector('span').textContent =
        state.boostX2Remaining > 0 ? `×2 ${formatDuration(state.boostX2Remaining)}` : '2× BOOST';
      this.elBoostFever.classList.toggle('active', state.feverRemaining > 0);
      this.elBoostFever.querySelector('span').textContent =
        state.feverRemaining > 0 ? `${formatDuration(state.feverRemaining)}` : 'FEVER';
    }

    this._updateTabBadges(state);
    this._renderShop(state);
  }

  _updateTabBadges(state) {
    const lightCost = getLightCost(state);
    const hasStudioBuy =
      (state.upgrades.light < UPGRADES.light.maxLevel && state.cash >= lightCost) ||
      CHAIR_SLOTS.some((s) => !state.chairsUnlocked[s.index] && state.cash >= s.cost) ||
      CHAIR_SLOTS.some((s) => state.chairsUnlocked[s.index] && !state.artistsHired[s.index] && state.cash >= s.artistCost) ||
      (!state.upgrades.sterilizer && state.cash >= UPGRADES.sterilizer.baseCost);

    const hasStyleBuy = STYLES.some(
      (st) => !state.stylesUnlocked.includes(st.id) && state.cash >= st.cost && state.reputation >= st.repCost
    );
    const hasVipBuy =
      !state.vipUnlocked &&
      state.chairsUnlocked[2] &&
      state.cash >= UPGRADES.vipZone.baseCost &&
      state.reputation >= UPGRADES.vipZone.repCost;
    const hasPrestige = state.totalEarnedThisRun >= getPrestigeTarget(state);

    const flags = { studio: hasStudioBuy, styles: hasStyleBuy, vip: hasVipBuy, prestige: hasPrestige };
    for (const btn of this.tabButtons) {
      btn.classList.toggle('has-badge', Boolean(flags[btn.dataset.tab]));
    }
  }

  _renderShop(state) {
    const shopSig = `${this.activeTab}|${Math.floor(state.cash)}|${state.reputation}|${state.upgrades.light}|${state.upgrades.sterilizer}|${state.chairsUnlocked.join(',')}|${state.artistsHired.join(',')}|${state.stylesUnlocked.join(',')}|${state.vipUnlocked}|${state.activePigment}|${Math.floor(state.totalEarnedThisRun)}|${state.prestigeLevel}`;
    if (shopSig === this.lastShopSignature) return;
    this.lastShopSignature = shopSig;

    const cards = [];

    if (this.activeTab === 'studio') {
      const lightCost = getLightCost(state);
      const lightMax = state.upgrades.light >= UPGRADES.light.maxLevel;
      cards.push({
        icon: ICONS.bulb,
        title: `Свет Lvl ${state.upgrades.light}`,
        sub: '+25% скорость',
        price: lightMax ? 'MAX' : formatMoney(lightCost),
        affordable: !lightMax && state.cash >= lightCost,
        owned: lightMax,
        kind: 'upgrade',
        onClick: () => this.cb.onBuyLight(),
      });

      for (const slot of CHAIR_SLOTS) {
        if (slot.index === 0) continue;
        if (!state.chairsUnlocked[slot.index]) {
          cards.push({
            icon: ICONS.chair,
            title: `+1 ${slot.name}`,
            sub: 'Новый слот',
            price: formatMoney(slot.cost),
            affordable: state.cash >= slot.cost,
            owned: false,
            kind: 'normal',
            onClick: () => this.cb.onBuyChair(slot.index),
          });
        }
      }

      for (const slot of CHAIR_SLOTS) {
        if (state.artistsHired[slot.index]) continue;
        const chairReady = state.chairsUnlocked[slot.index];
        cards.push({
          icon: ICONS.artist,
          title: slot.artistName,
          sub: chairReady ? `На ${slot.name}` : `Нужно ${slot.name}`,
          price: formatMoney(slot.artistCost),
          affordable: chairReady && state.cash >= slot.artistCost,
          owned: false,
          kind: 'normal',
          onClick: () => this.cb.onBuyArtist(slot.index),
        });
      }

      cards.push({
        icon: ICONS.spark,
        title: 'Стерилизатор',
        sub: 'Авто-мойка',
        price: state.upgrades.sterilizer ? 'OK' : formatMoney(UPGRADES.sterilizer.baseCost),
        affordable: !state.upgrades.sterilizer && state.cash >= UPGRADES.sterilizer.baseCost,
        owned: state.upgrades.sterilizer,
        kind: 'upgrade',
        onClick: () => this.cb.onBuySterilizer(),
      });
    } else if (this.activeTab === 'styles') {
      for (const st of STYLES) {
        const owned = state.stylesUnlocked.includes(st.id);
        const canBuy = !owned && state.cash >= st.cost && state.reputation >= st.repCost;
        const priceHtml = owned
          ? 'Открыто'
          : `${formatMoney(st.cost)}${st.repCost > 0 ? ` <span class="req-star">· ${st.repCost}★</span>` : ''}`;
        cards.push({
          icon: ICONS.nib,
          title: st.name,
          sub: `${st.baseCheck}$ · ${st.duration}с`,
          priceHtml,
          affordable: canBuy,
          owned,
          kind: 'upgrade',
          onClick: () => this.cb.onBuyStyle(st.id),
        });
      }
    } else if (this.activeTab === 'vip') {
      if (!state.vipUnlocked) {
        const prereq = state.chairsUnlocked[2];
        const canBuy =
          prereq &&
          state.cash >= UPGRADES.vipZone.baseCost &&
          state.reputation >= UPGRADES.vipZone.repCost;
        cards.push({
          icon: ICONS.crown,
          title: 'VIP-зона',
          sub: prereq ? 'Открывает пигменты' : 'После Кресла 3',
          priceHtml: `${formatMoney(UPGRADES.vipZone.baseCost)} <span class="req-star">· ${UPGRADES.vipZone.repCost}★</span>`,
          affordable: canBuy,
          owned: false,
          kind: 'prestige',
          onClick: () => this.cb.onBuyVipZone(),
        });
      }

      for (const pig of PIGMENTS) {
        const active = state.vipUnlocked && state.activePigment === pig.id;
        cards.push({
          icon: ICONS.spark,
          title: pig.name,
          sub: pig.shortDesc,
          price: active ? 'Активен' : state.vipUnlocked ? 'Выбрать' : 'VIP',
          affordable: state.vipUnlocked && !active,
          owned: false,
          activeChoice: active,
          kind: 'prestige',
          onClick: () => this.cb.onSelectPigment(pig.id),
        });
      }
    } else if (this.activeTab === 'prestige') {
      const target = getPrestigeTarget(state);
      const pct = Math.min(100, Math.floor((state.totalEarnedThisRun / target) * 100));
      const nextTheme = THEMES[(state.prestigeLevel + 1) % THEMES.length];
      const ready = state.totalEarnedThisRun >= target;
      cards.push({
        icon: ICONS.rocket,
        title: `Престиж #${state.prestigeLevel + 1} (${pct}%)`,
        sub: `${nextTheme.name} · ×${Math.pow(2, state.prestigeLevel + 1)}`,
        price: ready ? 'ПЕРЕЕЗД!' : `${formatMoney(state.totalEarnedThisRun)} / ${formatMoney(target)}`,
        affordable: ready,
        owned: false,
        kind: 'prestige',
        onClick: () => this.cb.onPrestige(),
      });
    }

    this.elShopStrip.innerHTML = '';
    for (const c of cards) {
      const btn = document.createElement('button');
      const cls = ['shop-card'];
      if (c.kind === 'upgrade') cls.push('upgrade');
      if (c.kind === 'prestige') cls.push('prestige');
      if (c.affordable) cls.push('affordable');
      else if (c.owned) cls.push('owned');
      else if (c.activeChoice) cls.push('active-choice');
      else cls.push('locked');
      btn.className = cls.join(' ');
      btn.disabled = c.owned || Boolean(c.activeChoice);

      btn.innerHTML = `
        <span class="shop-ico">${c.icon}</span>
        <span class="shop-body">
          <span class="shop-card-title">${c.title}</span>
          <span class="shop-card-sub">${c.sub}</span>
        </span>
        <span class="shop-card-price">${c.priceHtml || c.price}</span>
      `;
      btn.addEventListener('click', () => c.onClick());
      this.elShopStrip.appendChild(btn);
    }
  }

  showOfflineModal(info, onClaim, onClaimX2) {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-card">
        <div class="modal-title">С возвращением!</div>
        <div class="modal-desc">
          Твои авто-мастера работали пока тебя не было: <strong>${formatDuration(info.seconds)}</strong>${info.capped ? ' (макс. 2ч)' : ''}.<br/>
          Начислено 50% от базового DPS:
        </div>
        <div class="modal-amount">+${formatMoney(info.amount)}</div>
        <div class="modal-actions">
          <button class="modal-btn secondary" data-act="claim">Забрать</button>
          <button class="modal-btn primary" data-act="x2">×2 за рекламу</button>
        </div>
      </div>
    `;
    backdrop.querySelector('[data-act="claim"]').addEventListener('click', () => {
      backdrop.remove();
      onClaim();
    });
    backdrop.querySelector('[data-act="x2"]').addEventListener('click', () => {
      backdrop.remove();
      onClaimX2();
    });
    this.hudRoot.appendChild(backdrop);
  }

  showAdFallbackModal(placement, onDone) {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-card">
        <div class="modal-title">Rewarded Video</div>
        <div class="modal-desc">Локальный предпросмотр рекламы (Playgama fallback): <strong>${placement}</strong></div>
        <div class="ad-progress"><div class="ad-progress-bar"></div></div>
      </div>
    `;
    this.hudRoot.appendChild(backdrop);
    const bar = backdrop.querySelector('.ad-progress-bar');
    const start = performance.now();
    const dur = 950;
    const step = () => {
      const p = Math.min(1, (performance.now() - start) / dur);
      bar.style.width = `${p * 100}%`;
      if (p < 1) {
        requestAnimationFrame(step);
      } else {
        backdrop.remove();
        onDone();
      }
    };
    requestAnimationFrame(step);
  }

  showPrestigeConfirmModal(nextLevel, nextThemeName, onConfirm) {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="modal-card">
        <div class="modal-title">Переезд в ${nextThemeName}</div>
        <div class="modal-desc">
          Слоты, деньги, стили и VIP-зона сбросятся, но ты получишь постоянный бонус <strong>×${Math.pow(2, nextLevel)}</strong> к доходу и новую тему студии!
        </div>
        <div class="modal-actions">
          <button class="modal-btn secondary" data-act="cancel">Позже</button>
          <button class="modal-btn vip" data-act="confirm">Престиж!</button>
        </div>
      </div>
    `;
    backdrop.querySelector('[data-act="cancel"]').addEventListener('click', () => backdrop.remove());
    backdrop.querySelector('[data-act="confirm"]').addEventListener('click', () => {
      backdrop.remove();
      onConfirm();
    });
    this.hudRoot.appendChild(backdrop);
  }
}
