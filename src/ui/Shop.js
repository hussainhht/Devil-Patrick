// Phases 6 & 8: Data-driven Item Shop & Inventory/Loadout with live 3D rotatable/zoomable preview.
import { CATALOG, CATALOG_BY_ID, RARITIES, RARITY_META, SHOP_CATEGORIES, COLLECTIONS, isShopPurchasable, filterCatalog } from '../game/Catalog.js';
import { SKIN_COSTS } from '../game/Profile.js';

export function buildShopAndInventory(ui, h, portrait) {
  const { game: g, screens } = ui;
  const { profile: p } = g;

  const state = {
    category: 'all',
    rarity: 'all',
    collection: 'all',
    invFilter: 'all',
    selectedId: p.skin || 'ember',
    previewYaw: 0,
    previewDist: 4.15,
    previewDevil: false,
    pendingBuyId: null,
    buyingLock: false,
  };
  ui.shopState = state;

  screens.shop = h(`
    <div class="screen shop-screen" data-testid="screen-shop">
      <div class="shop-shell">
        <header class="shop-head">
          <div class="shop-head-left">
            <h2>Item Shop</h2>
            <div class="coin-pill" data-ref="shopCoins" data-testid="shop-coins">🪙 0 Coins</div>
          </div>
          <div class="shop-head-actions">
            <button data-act="inventory" data-testid="btn-to-inventory">Inventory</button>
            <button data-act="back" data-testid="btn-back">Back</button>
          </div>
        </header>
        <div class="shop-tabs" data-ref="shopTabs"></div>
        <div class="shop-filters" data-ref="shopFilters"></div>
        <div class="shop-body">
          <div class="shop-grid" data-ref="shopGrid"></div>
          <aside class="shop-preview-pane">
            <div class="preview-stage" data-ref="shopStage" title="Drag to rotate · Scroll to zoom">
              <div class="preview-controls">
                <button type="button" data-preview="rotL" aria-label="Rotate left">⟲</button>
                <button type="button" data-preview="rotR" aria-label="Rotate right">⟳</button>
                <button type="button" data-preview="zoomIn" aria-label="Zoom in">＋</button>
                <button type="button" data-preview="zoomOut" aria-label="Zoom out">－</button>
                <button type="button" data-preview="devil" data-ref="shopDevilBtn">Devil View</button>
              </div>
              <span class="preview-drag-hint">Drag to rotate</span>
            </div>
            <div class="shop-detail" data-ref="shopDetail"></div>
          </aside>
        </div>
      </div>
      <div class="shop-modal" data-ref="shopModal" hidden>
        <div class="shop-modal-card">
          <h3>Confirm Purchase</h3>
          <p data-ref="modalDesc"></p>
          <div class="modal-balance" data-ref="modalBalance"></div>
          <div class="modal-actions">
            <button class="primary" data-modal="confirm" data-testid="btn-confirm-buy">Purchase</button>
            <button data-modal="cancel" data-testid="btn-cancel-buy">Cancel</button>
          </div>
        </div>
      </div>
    </div>`);

  screens.inventory = h(`
    <div class="screen shop-screen inv-screen" data-testid="screen-inventory">
      <div class="shop-shell">
        <header class="shop-head">
          <div class="shop-head-left">
            <h2>Inventory &amp; Loadout</h2>
            <div class="coin-pill" data-ref="invCount">0 / ${CATALOG.length} Owned</div>
          </div>
          <div class="shop-head-actions">
            <button data-inv-act="default" data-testid="btn-default-skin">Default Look</button>
            <button data-act="shop" data-testid="btn-to-shop">Item Shop</button>
            <button data-act="back" data-testid="btn-back">Back</button>
          </div>
        </header>
        <div class="shop-tabs" data-ref="invTabs">
          <button data-inv-filter="all" aria-pressed="true">All (${CATALOG.length})</button>
          <button data-inv-filter="owned">Owned</button>
          <button data-inv-filter="locked">Locked</button>
          <button data-inv-filter="christmas">Christmas</button>
          <button data-inv-filter="new">Newly Unlocked</button>
        </div>
        <div class="shop-filters" data-ref="invFilters"></div>
        <div class="shop-body">
          <div class="shop-grid" data-ref="invGrid"></div>
          <aside class="shop-preview-pane">
            <div class="preview-stage" data-ref="invStage" title="Drag to rotate · Scroll to zoom">
              <div class="preview-controls">
                <button type="button" data-preview="rotL" aria-label="Rotate left">⟲</button>
                <button type="button" data-preview="rotR" aria-label="Rotate right">⟳</button>
                <button type="button" data-preview="zoomIn" aria-label="Zoom in">＋</button>
                <button type="button" data-preview="zoomOut" aria-label="Zoom out">－</button>
                <button type="button" data-preview="devil" data-ref="invDevilBtn">Devil View</button>
              </div>
              <span class="preview-drag-hint">Drag to rotate</span>
            </div>
            <div class="shop-detail" data-ref="invDetail"></div>
          </aside>
        </div>
      </div>
    </div>`);

  // Drag-to-rotate and wheel-to-zoom on both 3D preview stages
  function bindStage(stageEl) {
    let dragging = false, lastX = 0;
    stageEl.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      dragging = true;
      lastX = e.clientX;
      stageEl.setPointerCapture?.(e.pointerId);
    });
    stageEl.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      state.previewYaw += (e.clientX - lastX) * 0.014;
      lastX = e.clientX;
    });
    const end = () => { dragging = false; };
    stageEl.addEventListener('pointerup', end);
    stageEl.addEventListener('pointercancel', end);
    stageEl.addEventListener('wheel', (e) => {
      state.previewDist = Math.max(2.3, Math.min(4.8, state.previewDist + Math.sign(e.deltaY) * 0.25));
    }, { passive: true });
  }

  function applyPreviewModel(id) {
    g.player.model.setSkin(id);
    g.player.model.setDevil(state.previewDevil);
  }

  function statusFor(it) {
    if (p.skin === it.id) return { code: 'equipped', label: 'Equipped' };
    if (p.unlocked(it.id)) return { code: 'owned', label: 'Owned' };
    if (it.unlockMethod === 'xp' && p.xp >= (SKIN_COSTS[it.id] ?? Infinity)) return { code: 'claimable', label: 'Claimable (XP)' };
    if (isShopPurchasable(it)) return { code: 'buy', label: `🪙 ${it.price}` };
    return { code: 'locked', label: 'Locked' };
  }

  function buildItemCard(it, selectedId) {
    const rm = RARITY_META[it.rarity] || RARITY_META.common;
    const st = statusFor(it);
    const isNew = p.recentlyUnlocked.has(it.id);
    const card = h(`
      <button type="button" class="shop-card rarity-${it.rarity}" data-item-id="${it.id}" aria-pressed="${selectedId === it.id}" style="--rc:${rm.color};--rbg:${rm.bg}">
        <span class="rarity-tag">${rm.label}${it.collection === 'christmas' ? ' ❄' : ''}${isNew ? ' · NEW' : ''}</span>
        <div class="card-thumb"></div>
        <b class="card-name">${it.name}</b>
        <span class="card-status status-${st.code}">${st.label}</span>
      </button>`);
    try {
      const thumb = portrait(it.id);
      const c = document.createElement('canvas');
      c.width = c.height = 160;
      c.getContext('2d').drawImage(thumb, 0, 0, 160, 160);
      card.querySelector('.card-thumb').append(c);
    } catch {
      card.querySelector('.card-thumb').textContent = '★';
    }
    return card;
  }

  function renderDetail(detailEl, it) {
    if (!it) {
      detailEl.innerHTML = `<p class="detail-empty">Select a cosmetic to inspect it.</p>`;
      return;
    }
    const rm = RARITY_META[it.rarity] || RARITY_META.common;
    const owned = p.unlocked(it.id);
    const equipped = p.skin === it.id;
    const purchasable = isShopPurchasable(it);
    const canAfford = p.coins >= it.price;
    const canClaimXp = it.unlockMethod === 'xp' && p.xp >= (SKIN_COSTS[it.id] ?? Infinity) && !owned;

    let actionBtn = '';
    if (equipped) {
      actionBtn = `<button class="primary" disabled data-testid="btn-item-action">Equipped</button>`;
    } else if (owned) {
      actionBtn = `<button class="primary" data-item-act="equip" data-id="${it.id}" data-testid="btn-item-action">Equip Skin</button>`;
    } else if (canClaimXp) {
      actionBtn = `<button class="primary" data-item-act="claim" data-id="${it.id}" data-testid="btn-item-action">Claim &amp; Equip</button>`;
    } else if (purchasable) {
      actionBtn = `<button class="primary ${canAfford ? '' : 'insufficient'}" data-item-act="buy" data-id="${it.id}" data-testid="btn-item-action">Buy · 🪙 ${it.price}</button>`;
    } else {
      actionBtn = `<button disabled data-testid="btn-item-action">Locked</button>`;
    }

    detailEl.innerHTML = `
      <div class="detail-top">
        <span class="rarity-pill" style="color:${rm.color};border-color:${rm.color}">${rm.label}</span>
        <span class="collection-pill">${it.collection.toUpperCase()}</span>
      </div>
      <h3>${it.name}</h3>
      <p class="detail-desc">${it.description}</p>
      <div class="detail-req"><b>Unlock:</b> ${owned ? 'Owned' : it.unlockRequirement}</div>
      <div class="detail-feedback" data-ref="shopFeedback" aria-live="polite"></div>
      <div class="detail-actions">${actionBtn}</div>`;
  }

  let shownList = '';
  /** Rebuild a screen without losing keyboard focus or the place in the list. */
  function keepPlace(grid, render) {
    const list = [ui.current, state.category, state.rarity, state.invFilter, state.collection].join();
    const el = document.activeElement, top = list === shownList ? grid.scrollTop : 0; // a new filter starts at the top
    shownList = list;
    const attr = screens[ui.current]?.contains(el) && [...el.attributes].find((a) => /^data-(item-id|item-act|shop-|inv-)/.test(a.name));
    render();
    grid.scrollTop = top;
    if (attr && !document.contains(el)) screens[ui.current].querySelector(`[${attr.name}="${attr.value}"]:enabled`)?.focus({ preventScroll: true });
  }
  const renderShop = () => keepPlace(ui.refs.shopGrid, drawShop);
  const renderInventory = () => keepPlace(ui.refs.invGrid, drawInventory);

  function drawShop() {
    ui.refs.shopCoins.textContent = `🪙 ${p.coins.toLocaleString()} Coins`;
    ui.refs.shopTabs.innerHTML = SHOP_CATEGORIES.map((c) =>
      `<button type="button" data-shop-cat="${c.id}" aria-pressed="${state.category === c.id}">${c.label}</button>`
    ).join('');
    ui.refs.shopFilters.innerHTML =
      `<button type="button" data-shop-rarity="all" aria-pressed="${state.rarity === 'all'}">All Rarities</button>` +
      RARITIES.map((r) =>
        `<button type="button" data-shop-rarity="${r}" aria-pressed="${state.rarity === r}" style="--rc:${RARITY_META[r].color}">${RARITY_META[r].label}</button>`
      ).join('');

    const items = filterCatalog(CATALOG, {
      category: state.category,
      rarity: state.rarity,
      ownedFn: (id) => p.unlocked(id),
    });

    if (!items.some((i) => i.id === state.selectedId) && items.length) {
      state.selectedId = items[0].id;
    }

    const grid = ui.refs.shopGrid;
    grid.replaceChildren();
    if (!items.length) {
      grid.append(h(`<div class="shop-empty">No items match this filter yet.</div>`));
    } else {
      for (const it of items) grid.append(buildItemCard(it, state.selectedId));
    }

    const sel = CATALOG_BY_ID.get(state.selectedId) || items[0] || CATALOG[0];
    renderDetail(ui.refs.shopDetail, sel);
    if (sel) applyPreviewModel(sel.id);
    ui.refs.shopDevilBtn?.setAttribute('aria-pressed', String(state.previewDevil));
  }

  function drawInventory() {
    ui.refs.invCount.textContent = `${p.ownsCount()} / ${CATALOG.length} Owned`;
    for (const b of ui.refs.invTabs.querySelectorAll('[data-inv-filter]')) {
      b.setAttribute('aria-pressed', String(b.dataset.invFilter === state.invFilter));
    }
    ui.refs.invFilters.innerHTML =
      `<button type="button" data-inv-rarity="all" aria-pressed="${state.rarity === 'all'}">All Rarities</button>` +
      RARITIES.map((r) =>
        `<button type="button" data-inv-rarity="${r}" aria-pressed="${state.rarity === r}" style="--rc:${RARITY_META[r].color}">${RARITY_META[r].label}</button>`
      ).join('') +
      `<span class="filter-sep">|</span>` +
      `<button type="button" data-inv-col="all" aria-pressed="${state.collection === 'all'}">All Collections</button>` +
      COLLECTIONS.map((c) =>
        `<button type="button" data-inv-col="${c}" aria-pressed="${state.collection === c}">${c[0].toUpperCase() + c.slice(1)}</button>`
      ).join('');

    const items = CATALOG.filter((it) => {
      const owned = p.unlocked(it.id);
      if (state.invFilter === 'owned' && !owned) return false;
      if (state.invFilter === 'locked' && owned) return false;
      if (state.invFilter === 'christmas' && it.collection !== 'christmas') return false;
      if (state.invFilter === 'new' && !p.recentlyUnlocked.has(it.id)) return false;
      if (state.rarity !== 'all' && it.rarity !== state.rarity) return false;
      if (state.collection !== 'all' && it.collection !== state.collection) return false;
      return true;
    });

    if (!items.some((i) => i.id === state.selectedId) && items.length) {
      state.selectedId = items[0].id;
    }

    const grid = ui.refs.invGrid;
    grid.replaceChildren();
    if (!items.length) {
      grid.append(h(`<div class="shop-empty">No cosmetics in this filter.</div>`));
    } else {
      for (const it of items) grid.append(buildItemCard(it, state.selectedId));
    }

    const sel = CATALOG_BY_ID.get(state.selectedId) || items[0] || CATALOG[0];
    renderDetail(ui.refs.invDetail, sel);
    if (sel) applyPreviewModel(sel.id);
    ui.refs.invDevilBtn?.setAttribute('aria-pressed', String(state.previewDevil));
  }

  function showFeedback(text, isError = false) {
    const el = screens[ui.current]?.querySelector('[data-ref=shopFeedback]');
    if (!el) return;
    el.textContent = text;
    el.className = 'detail-feedback ' + (isError ? 'err' : 'ok');
  }

  function openConfirmModal(it) {
    state.pendingBuyId = it.id;
    ui.refs.modalDesc.textContent = `Buy "${it.name}" (${RARITY_META[it.rarity].label}) for ${it.price} Coins?`;
    ui.refs.modalBalance.textContent = `Balance: 🪙 ${p.coins.toLocaleString()} → 🪙 ${(p.coins - it.price).toLocaleString()}`;
    ui.refs.shopModal.hidden = false;
  }

  function closeConfirmModal() {
    state.pendingBuyId = null;
    ui.refs.shopModal.hidden = true;
  }

  function handleActionClick(e) {
    const prevBtn = e.target.closest('[data-preview]');
    if (prevBtn) {
      const act = prevBtn.dataset.preview;
      if (act === 'rotL') state.previewYaw -= 0.55;
      else if (act === 'rotR') state.previewYaw += 0.55;
      else if (act === 'zoomIn') state.previewDist = Math.max(2.3, state.previewDist - 0.35);
      else if (act === 'zoomOut') state.previewDist = Math.min(4.8, state.previewDist + 0.35);
      else if (act === 'devil') {
        state.previewDevil = !state.previewDevil;
        applyPreviewModel(state.selectedId);
        if (ui.current === 'shop') renderShop(); else renderInventory();
      }
      g.audio.play('ui_click');
      return;
    }

    const card = e.target.closest('[data-item-id]');
    if (card) {
      state.selectedId = card.dataset.itemId;
      g.audio.play('ui_click');
      if (ui.current === 'shop') renderShop(); else renderInventory();
      return;
    }

    const itemAct = e.target.closest('[data-item-act]');
    if (itemAct) {
      const id = itemAct.dataset.id;
      const act = itemAct.dataset.itemAct;
      const it = CATALOG_BY_ID.get(id);
      if (!it) return;
      if (act === 'equip') {
        if (p.equip(id)) {
          g.player.model.setSkin(id);
          g.audio.play('ui_click');
          g.checkAchievements?.();
          if (ui.current === 'shop') renderShop(); else renderInventory();
          showFeedback(`Equipped ${it.name}!`);
        }
      } else if (act === 'claim') {
        if (p.claim(id) && p.equip(id)) {
          g.player.model.setSkin(id);
          g.audio.playExtra('unlock');
          g.checkAchievements?.();
          if (ui.current === 'shop') renderShop(); else renderInventory();
          showFeedback(`Claimed & equipped ${it.name}!`);
        }
      } else if (act === 'buy') {
        if (p.coins < it.price) {
          g.audio.playExtra('error_buzz');
          showFeedback(`Not enough Coins — need ${it.price - p.coins} more.`, true);
          return;
        }
        g.audio.play('ui_click');
        openConfirmModal(it);
      }
      return;
    }
  }

  screens.shop.addEventListener('click', (e) => {
    const cat = e.target.closest('[data-shop-cat]');
    if (cat) { state.category = cat.dataset.shopCat; g.audio.play('ui_click'); renderShop(); return; }
    const rar = e.target.closest('[data-shop-rarity]');
    if (rar) { state.rarity = rar.dataset.shopRarity; g.audio.play('ui_click'); renderShop(); return; }
    const mod = e.target.closest('[data-modal]');
    if (mod) {
      if (mod.dataset.modal === 'cancel') {
        g.audio.play('ui_back');
        closeConfirmModal();
        return;
      }
      if (mod.dataset.modal === 'confirm' && !state.buyingLock) {
        const id = state.pendingBuyId;
        state.buyingLock = true;
        try {
          const res = p.buyItem(id);
          closeConfirmModal();
          if (res.ok) {
            p.equip(id);
            g.player.model.setSkin(id);
            g.audio.playExtra('purchase');
            g.fx?.sparks?.({ x: g.player.pos.x, y: g.player.pos.y + 1.1, z: g.player.pos.z }, 24, 0xffdc62);
            g.checkAchievements?.();
            renderShop();
            showFeedback(`Purchased & equipped ${res.item.name}!`);
          } else {
            g.audio.playExtra('error_buzz');
            renderShop();
            showFeedback(res.reason === 'insufficient_coins' ? `Need ${res.missing} more Coins.` : 'Purchase unavailable.', true);
          }
        } finally {
          state.buyingLock = false;
        }
        return;
      }
    }
    handleActionClick(e);
  });

  screens.inventory.addEventListener('click', (e) => {
    const flt = e.target.closest('[data-inv-filter]');
    if (flt) { state.invFilter = flt.dataset.invFilter; g.audio.play('ui_click'); renderInventory(); return; }
    const rar = e.target.closest('[data-inv-rarity]');
    if (rar) { state.rarity = rar.dataset.invRarity; g.audio.play('ui_click'); renderInventory(); return; }
    const col = e.target.closest('[data-inv-col]');
    if (col) { state.collection = col.dataset.invCol; g.audio.play('ui_click'); renderInventory(); return; }
    const def = e.target.closest('[data-inv-act=default]');
    if (def) {
      p.equipDefault();
      state.selectedId = 'ember';
      g.player.model.setSkin('ember');
      g.audio.play('ui_click');
      renderInventory();
      showFeedback('Restored default Ember Star appearance.');
      return;
    }
    handleActionClick(e);
  });

  /** Escape cancels the purchase dialog before it leaves the shop. Returns true if it was open. */
  ui.closeShopModal = () => {
    if (ui.current !== 'shop' || ui.refs.shopModal.hidden) return false;
    g.audio.play('ui_back');
    closeConfirmModal();
    return true;
  };

  ui.initShopStages = () => {
    bindStage(ui.refs.shopStage);
    bindStage(ui.refs.invStage);
  };

  ui.refreshShopScreens = (name) => {
    if (name !== 'shop' && name !== 'inventory') g.player.root.rotation.y = g.player.yaw; // undo the preview turntable
    if (name === 'shop') {
      closeConfirmModal();
      state.previewYaw = 0;
      state.previewDist = 4.15;
      state.previewDevil = false;
      if (!CATALOG_BY_ID.has(state.selectedId)) state.selectedId = p.skin;
      renderShop();
    } else if (name === 'inventory') {
      state.previewYaw = 0;
      state.previewDist = 4.15;
      state.previewDevil = false;
      state.selectedId = p.skin;
      renderInventory();
    } else if (name === 'menu') {
      state.previewDevil = false;
      g.player.model.setDevil(false);
      g.player.model.setSkin(p.skin);
    }
  };
}
