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
          <div class="stat-pill cash" id="pill-cash"><span class="icon">💵</span><span id="val-cash">0$</span></div>
          <div class="stat-pill rep" id="pill-rep"><span class="icon">★</span><span id="val-rep">0</span></div>
          <div class="stat-pill prestige" id="pill-prestige" style="display:none">×1</div>
          <div class="stat-pill theme" id="pill-theme">Industrial Loft</div>
          <div class="stat-pill dps" id="pill-dps">0$/с</div>
        </div>
        <div class="hud-actions-top">
          <button class="icon-btn" id="btn-mute" title="Звук">🔊</button>
        </div>
      </div>

      <div class="active-buffs" id="active-buffs"></div>
      <div class="hold-hint" id="hold-hint">Удерживай или свайпай по креслу — 3× скорость и Perfect!</div>

      <div class="hud-boosts">
        <button class="boost-btn" id="btn-boost-x2"><span>×2 Доход</span><span class="ad-tag">AD</span></button>
        <button class="boost-btn vip" id="btn-boost-vip"><span>VIP ×4</span><span class="ad-tag">AD</span></button>
        <button class="boost-btn fever" id="btn-boost-fever"><span>Fever 30с</span><span class="ad-tag">AD</span></button>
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
      this.elMute.textContent = muted ? '🔇' : '🔊';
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
    el.innerHTML = `
      <div class="crown-badge" style="display:none"></div>
      <div class="progress-wrap" style="display:none">
        <div class="progress-zone"></div>
        <div class="progress-fill"></div>
      </div>
      <div class="chair-label" style="display:none"></div>
    `;
    const zone = el.querySelector('.progress-zone');
    zone.style.left = `${PERFECT_ZONE_MIN * 100}%`;
    zone.style.width = `${(PERFECT_ZONE_MAX - PERFECT_ZONE_MIN) * 100}%`;

    this.overlayRoot.appendChild(el);
    const refs = {
      root: el,
      crown: el.querySelector('.crown-badge'),
      barWrap: el.querySelector('.progress-wrap'),
      zone,
      fill: el.querySelector('.progress-fill'),
      label: el.querySelector('.chair-label'),
    };
    this.chairOverlays.set(index, refs);
    return refs;
  }

  updateWorldOverlays(chairs, vipWorldPos, state, sceneManager) {
    for (const chair of chairs) {
      const refs = this._ensureChairOverlay(chair.index);
      const proj = sceneManager.projectToScreen(chair.getOverlayWorldPos());
      if (!proj.visible) {
        refs.root.style.display = 'none';
        continue;
      }
      refs.root.style.display = 'flex';
      refs.root.style.left = `${proj.x}px`;
      refs.root.style.top = `${proj.y}px`;

      // Reset
      refs.crown.style.display = 'none';
      refs.barWrap.style.display = 'none';
      refs.barWrap.classList.remove('holding', 'in-perfect', 'cleaning');
      refs.label.style.display = 'none';
      refs.label.className = 'chair-label';

      if (chair.state === ChairState.LOCKED) {
        const canAfford = state.cash >= chair.cost;
        refs.label.style.display = 'block';
        refs.label.textContent = `${chair.name} · ${formatMoney(chair.cost)}`;
        refs.label.classList.add(canAfford ? 'pad-avail' : 'pad-lock');
        continue;
      }

      if (chair.client && (chair.client.type === 'hard' || chair.client.type === 'vip')) {
        refs.crown.style.display = 'inline-flex';
        if (chair.client.type === 'vip') {
          refs.crown.className = 'crown-badge vip';
          refs.crown.textContent = `👑 VIP ×4 · ${Math.ceil(chair.client.patienceLeft)}с`;
        } else {
          refs.crown.className = 'crown-badge';
          refs.crown.textContent = `👑 ×3 · ${Math.ceil(chair.client.patienceLeft)}с`;
        }
      }

      if (chair.state === ChairState.OCCUPIED_WAIT) {
        refs.label.style.display = 'block';
        refs.label.textContent = chair.hasArtist ? 'Старт...' : 'ЖМИ / ДЕРЖИ';
        refs.label.classList.add('tap');
      } else if (chair.state === ChairState.IN_PROGRESS) {
        refs.barWrap.style.display = 'block';
        refs.zone.style.display = 'block';
        refs.fill.style.width = `${Math.min(100, chair.progress * 100)}%`;
        if (chair.manualHold) refs.barWrap.classList.add('holding');
        if (chair.isInPerfectZone()) refs.barWrap.classList.add('in-perfect');
      } else if (chair.state === ChairState.READY_TO_COLLECT) {
        refs.label.style.display = 'block';
        refs.label.textContent = 'ЗАБРАТЬ $';
        refs.label.classList.add('collect');
      } else if (chair.state === ChairState.CLEANING) {
        refs.barWrap.style.display = 'block';
        refs.barWrap.classList.add('cleaning');
        refs.zone.style.display = 'none';
        const p = 1 - Math.max(0, chair.cleanTimer / (chair.cleanDuration || 1.8));
        refs.fill.style.width = `${Math.min(100, p * 100)}%`;
      }
    }

    // VIP Zone overlay
    const vipProj = sceneManager.projectToScreen(vipWorldPos);
    if (!vipProj.visible) {
      this.vipOverlay.style.display = 'none';
    } else {
      this.vipOverlay.style.display = 'flex';
      this.vipOverlay.style.left = `${vipProj.x}px`;
      this.vipOverlay.style.top = `${vipProj.y}px`;
      const lbl = this.vipOverlay.firstElementChild;
      if (state.vipUnlocked) {
        const pig = state.getActivePigmentObj();
        lbl.className = 'chair-label';
        lbl.textContent = `VIP: ${pig.name}`;
        lbl.style.borderColor = pig.color;
      } else if (state.chairsUnlocked[2]) {
        const ok = state.cash >= UPGRADES.vipZone.baseCost && state.reputation >= UPGRADES.vipZone.repCost;
        lbl.className = `chair-label ${ok ? 'pad-avail' : 'pad-lock'}`;
        lbl.textContent = `VIP · ${formatMoney(UPGRADES.vipZone.baseCost)} · ${UPGRADES.vipZone.repCost}★`;
      } else {
        lbl.className = 'chair-label pad-lock';
        lbl.textContent = 'VIP (после Кресла 3)';
      }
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
      this.elTheme.textContent = theme.name;
      this.elDps.textContent = `${formatMoney(dps)}/с`;

      if (state.prestigeLevel > 0) {
        this.elPrestige.style.display = 'inline-flex';
        this.elPrestige.textContent = `Престиж ${state.prestigeLevel} (×${mult})`;
      } else {
        this.elPrestige.style.display = 'none';
      }

      // Active buffs badges
      let buffsHtml = '';
      if (state.boostX2Remaining > 0) {
        buffsHtml += `<div class="buff-badge x2">⚡ ×2 Доход · ${formatDuration(state.boostX2Remaining)}</div>`;
      }
      if (state.feverRemaining > 0) {
        buffsHtml += `<div class="buff-badge fever">🔥 FEVER ×2 скорость · ${formatDuration(state.feverRemaining)}</div>`;
      }
      this.elBuffs.innerHTML = buffsHtml;

      // Boost button states
      this.elBoostX2.classList.toggle('active', state.boostX2Remaining > 0);
      this.elBoostX2.querySelector('span').textContent =
        state.boostX2Remaining > 0 ? `×2 ${formatDuration(state.boostX2Remaining)}` : '×2 Доход';
      this.elBoostFever.classList.toggle('active', state.feverRemaining > 0);
      this.elBoostFever.querySelector('span').textContent =
        state.feverRemaining > 0 ? `Fever ${formatDuration(state.feverRemaining)}` : 'Fever 30с';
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
      // Lights
      const lightCost = getLightCost(state);
      const lightMax = state.upgrades.light >= UPGRADES.light.maxLevel;
      cards.push({
        id: 'light',
        title: '💡 Свет',
        lvl: `Ур.${state.upgrades.light}`,
        sub: '+25% скорость заливки',
        price: lightMax ? 'MAX' : formatMoney(lightCost),
        affordable: !lightMax && state.cash >= lightCost,
        owned: lightMax,
        kind: 'upgrade',
        onClick: () => this.cb.onBuyLight(),
      });

      // Chairs
      for (const slot of CHAIR_SLOTS) {
        if (slot.index === 0) continue;
        const unlocked = state.chairsUnlocked[slot.index];
        if (!unlocked) {
          cards.push({
            id: `chair-${slot.index}`,
            title: `💺 ${slot.name}`,
            lvl: '+1 слот',
            sub: 'Новый клиент',
            price: formatMoney(slot.cost),
            affordable: state.cash >= slot.cost,
            owned: false,
            kind: 'normal',
            onClick: () => this.cb.onBuyChair(slot.index),
          });
        }
      }

      // Auto-artists
      for (const slot of CHAIR_SLOTS) {
        const hired = state.artistsHired[slot.index];
        if (hired) continue;
        const chairReady = state.chairsUnlocked[slot.index];
        cards.push({
          id: `artist-${slot.index}`,
          title: `🤖 ${slot.artistName}`,
          lvl: chairReady ? 'АВТО' : 'ЗАКР',
          sub: chairReady ? `Работа на ${slot.name}` : `Нужно ${slot.name}`,
          price: formatMoney(slot.artistCost),
          affordable: chairReady && state.cash >= slot.artistCost,
          owned: false,
          kind: 'normal',
          onClick: () => this.cb.onBuyArtist(slot.index),
        });
      }

      // Auto-sterilizer
      cards.push({
        id: 'sterilizer',
        title: '✨ Стерилизатор',
        lvl: state.upgrades.sterilizer ? 'OK' : 'АВТО',
        sub: 'Убирает ручную мойку',
        price: state.upgrades.sterilizer ? 'Куплено' : formatMoney(UPGRADES.sterilizer.baseCost),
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
          id: `style-${st.id}`,
          title: st.name,
          lvl: `${st.duration}с`,
          sub: `Чек ${st.baseCheck}$${st.repReward ? ` · +${st.repReward}★` : st.critAllowed ? ' · Криты' : ''}`,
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
          id: 'vip-unlock',
          title: '👑 VIP-зона',
          lvl: prereq ? 'VIP' : 'ЗАКР',
          sub: prereq ? 'Открывает пигменты' : 'Сначала открой Кресло 3',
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
          id: `pigment-${pig.id}`,
          title: pig.name,
          lvl: active ? 'ВКЛ' : state.vipUnlocked ? 'ВЫБР' : 'VIP',
          sub: pig.shortDesc,
          price: active ? 'Активен' : state.vipUnlocked ? 'Выбрать' : 'Нужна VIP-зона',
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
        id: 'prestige-go',
        title: `🚀 Престиж #${state.prestigeLevel + 1}`,
        lvl: `${pct}%`,
        sub: `Новая тема: ${nextTheme.name} · Постоянно ×${Math.pow(2, state.prestigeLevel + 1)}`,
        price: ready ? 'СБРОСИТЬ ×2!' : `${formatMoney(state.totalEarnedThisRun)} / ${formatMoney(target)}`,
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
        <div class="shop-card-head">
          <span class="shop-card-title">${c.title}</span>
          <span class="shop-card-lvl">${c.lvl}</span>
        </div>
        <div class="shop-card-sub">${c.sub}</div>
        <div class="shop-card-price">${c.priceHtml || c.price}</div>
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
        <div class="modal-title">🎬 Rewarded Video</div>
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
        <div class="modal-title">🚀 Переезд в ${nextThemeName}</div>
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
