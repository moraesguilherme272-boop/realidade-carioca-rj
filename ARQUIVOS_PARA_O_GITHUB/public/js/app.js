// app.js - Lógica Completa para REALIDADE CARIOCA RJ

const STATE = {
  categories: [],
  products: [],
  cart: JSON.parse(localStorage.getItem('rc_cart') || '[]'),
  activeCategory: null,
  searchQuery: '',
  adminToken: localStorage.getItem('rc_admin_token') || null,
  adminUser: JSON.parse(localStorage.getItem('rc_admin_user') || 'null'),
  currentOrderId: null,
  pixCountdownInterval: null,
  pixStatusInterval: null,
  appliedCoupon: null
};

// ==========================================
// INICIALIZAÇÃO DA APLICAÇÃO
// ==========================================
document.addEventListener('DOMContentLoaded', async () => {
  initLucide();
  checkAdminSession();
  setupDragAndDrop();
  
  await Promise.all([
    loadPublicSettings(),
    loadCategories(),
    loadProducts(),
    fetchServerStats()
  ]);

  renderCart();
  
  // Atualizar estatísticas a cada 8 segundos
  setInterval(fetchServerStats, 8000);
});

function initLucide() {
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

// ==========================================
// CARREGAMENTO DE DADOS (API)
// ==========================================
async function loadCategories() {
  try {
    const res = await fetch('/api/categories');
    const data = await res.json();
    if (data.success) {
      STATE.categories = data.categories;
      renderCategoriesNav();
      populateCategorySelects();
    }
  } catch (err) {
    console.error('Erro ao carregar categorias:', err);
  }
}

async function loadProducts() {
  try {
    const res = await fetch('/api/products');
    const data = await res.json();
    if (data.success) {
      STATE.products = data.products;
      renderCategoriesNav();
      renderCatalog();
      if (STATE.adminToken) renderAdminProductsTable();
    }
  } catch (err) {
    console.error('Erro ao carregar produtos:', err);
  }
}

async function fetchServerStats() {
  try {
    const res = await fetch('/api/server/stats');
    const data = await res.json();
    if (data.success) {
      updateServerStatsUI(data.server, data.store);
    }
  } catch (err) {
    console.error('Erro ao buscar stats do servidor:', err);
  }
}

function updateServerStatsUI(server, store) {
  // Hero Pill
  const countEl = document.getElementById('serverPlayersCount');
  const dotEl = document.getElementById('serverStatusDot');
  if (countEl) {
    if (server.online) {
      countEl.innerHTML = `${server.clients || 0} / ${server.sv_maxclients || 64} <span style="font-size: 0.8rem; color: #9ca3af; font-weight: normal;">jogadores online</span>`;
    } else {
      countEl.innerHTML = `<span style="color: #ef4444; font-weight: 800;">OFFLINE</span> <span style="font-size: 0.8rem; color: #9ca3af; font-weight: normal;">(0/64)</span>`;
    }
  }
  if (dotEl) {
    dotEl.style.background = server.online ? '#10b981' : '#ef4444';
    dotEl.style.boxShadow = server.online ? '0 0 10px #10b981' : '0 0 10px #ef4444';
  }

  // Se o painel admin estiver aberto, atualiza lá também
  const adminDot = document.getElementById('adminServerDot');
  const adminStatusText = document.getElementById('adminServerStatusText');
  const adminPlayersText = document.getElementById('adminPlayersCountText');
  const adminPlayersBar = document.getElementById('adminPlayersBar');
  const adminPing = document.getElementById('adminServerPing');
  const adminTodayRev = document.getElementById('adminTodayRevenue');
  const adminTotalRev = document.getElementById('adminTotalRevenue');
  const adminPendingBadge = document.getElementById('adminPendingCount');
  const adminOrdersBadge = document.getElementById('adminOrdersTabBadge');

  if (adminDot) adminDot.style.background = server.online ? '#10b981' : '#ef4444';
  if (adminStatusText) {
    adminStatusText.innerText = server.online ? 'ONLINE' : 'OFFLINE';
    adminStatusText.style.color = server.online ? '#10b981' : '#ef4444';
  }
  if (adminPlayersText) {
    adminPlayersText.innerHTML = `${server.clients || 0} <span style="font-size: 0.9rem; color: #9ca3af; font-weight: normal;">/ ${server.sv_maxclients || 64}</span>`;
  }
  if (adminPlayersBar) {
    const pct = Math.min(100, Math.round(((server.clients || 0) / (server.sv_maxclients || 64)) * 100));
    adminPlayersBar.style.width = pct + '%';
  }
  if (adminPing && server.ping) adminPing.innerText = server.ping + 'ms';
  if (adminTodayRev) adminTodayRev.innerText = formatMoney(store.todayRevenue || 0);
  if (adminTotalRev) adminTotalRev.innerText = formatMoney(store.totalRevenue || 0);
  if (adminPendingBadge) adminPendingBadge.innerText = store.pendingOrders || 0;
  if (adminOrdersBadge) adminOrdersBadge.innerText = store.totalOrders || 0;
}

// ==========================================
// RENDERIZAÇÃO DAS CATEGORIAS (SIDEBAR)
// ==========================================
function renderCategoriesNav() {
  const listEl = document.getElementById('categoryNavList');
  if (!listEl) return;

  const totalProducts = STATE.products.length;

  let html = `
    <li class="category-item ${!STATE.activeCategory ? 'active' : ''}" onclick="selectCategory(null)">
      <div class="category-item-label">
        <span class="category-icon">🔥</span>
        <span>Todos os Produtos</span>
      </div>
      <span class="category-count">${totalProducts}</span>
    </li>
  `;

  STATE.categories.forEach(cat => {
    const count = STATE.products.filter(p => p.categoryId === cat.id).length;
    const isActive = STATE.activeCategory === cat.id;

    html += `
      <li class="category-item ${isActive ? 'active' : ''}" onclick="selectCategory('${cat.id}')">
        <div class="category-item-label">
          <span class="category-icon">${cat.icon || '📦'}</span>
          <span>${cat.name}</span>
        </div>
        <span class="category-count">${count}</span>
      </li>
    `;
  });

  listEl.innerHTML = html;
}

function selectCategory(catId) {
  STATE.activeCategory = catId;
  renderCategoriesNav();
  renderCatalog();

  if (catId) {
    const el = document.getElementById(`section-${catId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}

// ==========================================
// RENDERIZAÇÃO DO CATÁLOGO DE PRODUTOS
// ==========================================
function renderCatalog() {
  const container = document.getElementById('catalogContainer');
  if (!container) return;

  let filtered = [...STATE.products];

  // Filtro de busca
  if (STATE.searchQuery.trim()) {
    const q = STATE.searchQuery.trim().toLowerCase();
    filtered = filtered.filter(p =>
      p.name.toLowerCase().includes(q) ||
      (p.description && p.description.toLowerCase().includes(q)) ||
      (p.tag && p.tag.toLowerCase().includes(q))
    );
  }

  // Filtro de categoria selecionada
  if (STATE.activeCategory) {
    filtered = filtered.filter(p => p.categoryId === STATE.activeCategory);
  }

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 4rem 1rem; color: #9ca3af;">
        <i data-lucide="package-x" style="width: 54px; height: 54px; color: #ef4444; margin-bottom: 1rem;"></i>
        <h3 style="color: #fff; font-size: 1.25rem; font-weight: 700;">Nenhum produto encontrado</h3>
        <p style="margin-top: 0.5rem;">Tente buscar por outro termo ou selecione outra categoria.</p>
      </div>
    `;
    initLucide();
    return;
  }

  // Agrupar por categorias
  let html = '';
  const categoriesToShow = STATE.activeCategory
    ? STATE.categories.filter(c => c.id === STATE.activeCategory)
    : STATE.categories;

  categoriesToShow.forEach(cat => {
    const prodsInCat = filtered.filter(p => p.categoryId === cat.id);
    if (prodsInCat.length === 0) return;

    html += `
      <div class="category-section" id="section-${cat.id}">
        <!-- Pill Badge Header (Exato ao screenshot: ⭐ • Pulseira) -->
        <div class="category-header-pill">
          <span>${cat.icon || '⭐'}</span>
          <span>•</span>
          <span>${cat.name}</span>
        </div>

        <div class="products-grid">
          ${prodsInCat.map(prod => renderProductCard(prod)).join('')}
        </div>
      </div>
    `;
  });

  // Produtos sem categoria ou busca global
  const uncategorized = filtered.filter(p => !STATE.categories.some(c => c.id === p.categoryId));
  if (uncategorized.length > 0) {
    html += `
      <div class="category-section">
        <div class="category-header-pill">
          <span>🎁</span>
          <span>•</span>
          <span>Outros Produtos</span>
        </div>
        <div class="products-grid">
          ${uncategorized.map(prod => renderProductCard(prod)).join('')}
        </div>
      </div>
    `;
  }

  container.innerHTML = html;
  initLucide();
}

function renderProductCard(prod) {
  const isAdmin = Boolean(STATE.adminToken);
  const discountHtml = prod.discount > 0 
    ? `<span class="discount-badge">🔻 ${prod.discount}% OFF</span>`
    : '';

  const tagHtml = prod.tag 
    ? `<div class="product-tag-badge">${prod.tag}</div>`
    : '';

  const adminActionsHtml = isAdmin ? `
    <div class="card-admin-actions">
      <button class="btn-card-admin" title="Editar Produto" onclick="openEditProductModal('${prod.id}')">
        <i data-lucide="edit-3" style="width: 14px; height: 14px;"></i>
      </button>
      <button class="btn-card-admin" style="color: #ef4444;" title="Excluir Produto" onclick="deleteProduct('${prod.id}')">
        <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
      </button>
    </div>
  ` : '';

  return `
    <div class="product-card" id="card-${prod.id}">
      ${adminActionsHtml}

      <div class="product-image-container">
        ${tagHtml}
        <img class="product-image" src="${prod.imageUrl}?v=4" alt="${prod.name}" onerror="this.src='/assets/products/pulseira-realidade.jpg?v=4'">
      </div>

      <div class="product-card-body">
        <h4 class="product-title">${prod.name}</h4>

        <div class="product-price-wrapper">
          <div class="price-original-row">
            <span class="price-original">${formatMoney(prod.priceOriginal || prod.pricePix)}</span>
            ${discountHtml}
          </div>

          <div class="price-pix-row">
            <span class="price-pix">${formatMoney(prod.pricePix)}</span>
            <div class="pix-tag">
              <span class="pix-diamond"></span>
              <span>À vista no Pix</span>
            </div>
          </div>
        </div>

        <button class="btn-buy" onclick="handleBuyNow('${prod.id}')">
          <i data-lucide="shopping-cart" style="width: 16px; height: 16px;"></i>
          <span>Comprar agora</span>
        </button>
      </div>
    </div>
  `;
}

// ==========================================
// GERENCIAMENTO DO CARRINHO (DRAWER)
// ==========================================
function toggleCartDrawer(open) {
  const drawer = document.getElementById('cartDrawer');
  const backdrop = document.getElementById('drawerBackdrop');
  if (!drawer || !backdrop) return;

  if (open) {
    renderCart();
    drawer.classList.add('open');
    backdrop.classList.add('open');
    document.body.style.overflow = 'hidden';
  } else {
    drawer.classList.remove('open');
    backdrop.classList.remove('open');
    document.body.style.overflow = '';
  }
  initLucide();
}

function handleBuyNow(productId) {
  const prod = STATE.products.find(p => p.id === productId);
  if (!prod) return;

  addToCart(prod);
  toggleCartDrawer(true);
}

function addToCart(prod) {
  const existing = STATE.cart.find(item => item.id === prod.id);
  if (existing) {
    existing.quantity += 1;
  } else {
    STATE.cart.push({
      id: prod.id,
      name: prod.name,
      pricePix: prod.pricePix,
      priceOriginal: prod.priceOriginal,
      imageUrl: prod.imageUrl,
      quantity: 1
    });
  }

  saveCart();
  renderCart();
  showToast(`"${prod.name}" adicionado ao carrinho!`, 'success');
}

function updateCartQty(productId, delta) {
  const item = STATE.cart.find(i => i.id === productId);
  if (!item) return;

  item.quantity += delta;
  if (item.quantity <= 0) {
    STATE.cart = STATE.cart.filter(i => i.id !== productId);
  }

  saveCart();
  renderCart();
}

function removeCartItem(productId) {
  STATE.cart = STATE.cart.filter(i => i.id !== productId);
  saveCart();
  renderCart();
  showToast('Item removido do carrinho.', 'info');
}

function saveCart() {
  localStorage.setItem('rc_cart', JSON.stringify(STATE.cart));
  updateCartBadge();
}

function updateCartBadge() {
  const count = STATE.cart.reduce((acc, curr) => acc + curr.quantity, 0);
  const badge = document.getElementById('cartCountBadge');
  if (badge) badge.innerText = count;
}

function renderCart() {
  updateCartBadge();
  const bodyEl = document.getElementById('cartDrawerBody');
  const footerEl = document.getElementById('cartDrawerFooter');
  if (!bodyEl || !footerEl) return;

  if (STATE.cart.length === 0) {
    // ESTADO VAZIO EXATO AO SCREENSHOT (media_1795832725571_e443ee95.jpg)
    footerEl.style.display = 'none';
    bodyEl.innerHTML = `
      <div class="cart-empty-view">
        <svg class="cart-empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="8" cy="21" r="1"/>
          <circle cx="19" cy="21" r="1"/>
          <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>
        </svg>
        <h4 class="cart-empty-title">Seu carrinho está vazio.</h4>
        <p class="cart-empty-subtitle">Assim que você escolher um produto, ele aparecerá aqui!</p>
        <button class="btn-checkout-submit" style="max-width: 260px;" onclick="toggleCartDrawer(false)">
          Ir para a compra
        </button>
      </div>
    `;
    return;
  }

  // Itens no carrinho
  footerEl.style.display = 'block';

  let total = 0;
  let itemsHtml = '<div class="cart-items-list">';

  STATE.cart.forEach(item => {
    const itemSubtotal = item.pricePix * item.quantity;
    total += itemSubtotal;

    itemsHtml += `
      <div class="cart-item-card">
        <img class="cart-item-img" src="${item.imageUrl}?v=3" alt="${item.name}" onerror="this.src='/assets/products/pulseira-realidade.jpg?v=3'">
        <div class="cart-item-details">
          <div class="cart-item-title">${item.name}</div>
          <div class="cart-item-price">${formatMoney(itemSubtotal)}</div>
          
          <div class="cart-item-controls">
            <button class="btn-qty" onclick="updateCartQty('${item.id}', -1)">-</button>
            <span class="qty-val">${item.quantity}</span>
            <button class="btn-qty" onclick="updateCartQty('${item.id}', 1)">+</button>
            <button class="btn-remove-item" onclick="removeCartItem('${item.id}')">
              <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
            </button>
          </div>
        </div>
      </div>
    `;
  });

  itemsHtml += '</div>';
  bodyEl.innerHTML = itemsHtml;

  // Atualiza totais no rodapé
  const subtotalEl = document.getElementById('cartSubtotalText');
  const totalEl = document.getElementById('cartTotalText');
  if (subtotalEl) subtotalEl.innerText = formatMoney(total);
  if (totalEl) totalEl.innerText = formatMoney(total);

  initLucide();
}

// ==========================================
// CHECKOUT PIX & PAGAMENTO
// ==========================================
function openCheckoutModal() {
  if (STATE.cart.length === 0) {
    showToast('Adicione ao menos um produto no carrinho!', 'error');
    return;
  }

  // Preencher dados salvos do jogador
  const savedPlayer = JSON.parse(localStorage.getItem('rc_saved_player') || '{}');
  if (savedPlayer.email) document.getElementById('playerEmail').value = savedPlayer.email;
  if (savedPlayer.fivemId) document.getElementById('playerFivemId').value = savedPlayer.fivemId;
  if (savedPlayer.discord) document.getElementById('playerDiscord').value = savedPlayer.discord;
  if (savedPlayer.nickname) document.getElementById('playerNickname').value = savedPlayer.nickname;

  // Calcular totais
  const count = STATE.cart.reduce((a, b) => a + b.quantity, 0);
  let total = STATE.cart.reduce((a, b) => a + (b.pricePix * b.quantity), 0);
  if (STATE.appliedCoupon === 'CARIOCA10') {
    total = total * 0.90;
  }

  document.getElementById('checkoutItemsCount').innerText = `${count} ite${count > 1 ? 'ns' : 'm'}`;
  document.getElementById('checkoutTotalPrice').innerText = formatMoney(total);

  // Voltar para o passo 1
  document.getElementById('checkoutStep1').style.display = 'block';
  document.getElementById('checkoutStep2').style.display = 'none';
  document.getElementById('checkoutStep3').style.display = 'none';

  toggleCartDrawer(false);
  openModal('checkoutModal');
}

function applyCoupon() {
  const code = (document.getElementById('couponInput').value || '').trim().toUpperCase();
  if (code === 'CARIOCA10') {
    STATE.appliedCoupon = code;
    showToast('Cupom CARIOCA10 aplicado! 10% de Desconto extra.', 'success');
    let total = STATE.cart.reduce((a, b) => a + (b.pricePix * b.quantity), 0) * 0.90;
    document.getElementById('checkoutTotalPrice').innerText = formatMoney(total);
  } else {
    showToast('Cupom inválido ou expirado.', 'error');
  }
}

async function handleGeneratePix(event) {
  event.preventDefault();

  const customer = {
    email: document.getElementById('playerEmail').value.trim(),
    fivemId: document.getElementById('playerFivemId').value.trim(),
    discord: document.getElementById('playerDiscord').value.trim(),
    nickname: document.getElementById('playerNickname').value.trim()
  };

  // Salvar dados do jogador para conveniência
  localStorage.setItem('rc_saved_player', JSON.stringify(customer));

  const submitBtn = document.getElementById('btnGeneratePixSubmit');
  submitBtn.disabled = true;
  submitBtn.innerHTML = 'Gerando PIX Oficial...';

  try {
    const res = await fetch('/api/pix/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: STATE.cart,
        customer: customer,
        coupon: STATE.appliedCoupon
      })
    });

    const data = await res.json();
    submitBtn.disabled = false;
    submitBtn.innerHTML = '<i data-lucide="qr-code"></i> Gerar Pagamento PIX Instantâneo';
    initLucide();

    if (data.success) {
      STATE.currentOrderId = data.orderId;
      showPixStep(data);
    } else {
      showToast(data.message || 'Erro ao gerar PIX', 'error');
    }
  } catch (err) {
    console.error('Erro:', err);
    submitBtn.disabled = false;
    submitBtn.innerHTML = 'Tentar novamente';
    showToast('Erro de conexão ao gerar Pix.', 'error');
  }
}

function showPixStep(data) {
  document.getElementById('checkoutStep1').style.display = 'none';
  document.getElementById('checkoutStep2').style.display = 'block';

  // Preenche dados do Pix
  document.getElementById('pixQrImg').src = data.qrCodeUrl;
  document.getElementById('pixCodeInput').value = data.pixCode;
  document.getElementById('pixValueText').innerText = formatMoney(data.total);

  // Inicia contador regressivo de 15 minutos
  startPixCountdown(15 * 60);

  // Inicia checagem automática de pagamento a cada 3s
  startPixPolling(data.orderId);

  initLucide();
}

function startPixCountdown(durationSec) {
  clearInterval(STATE.pixCountdownInterval);
  let timer = durationSec;

  const timerEl = document.getElementById('pixCountdown');

  STATE.pixCountdownInterval = setInterval(() => {
    const mins = Math.floor(timer / 60);
    const secs = timer % 60;
    if (timerEl) {
      timerEl.innerText = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }

    if (--timer < 0) {
      clearInterval(STATE.pixCountdownInterval);
      if (timerEl) timerEl.innerText = 'EXPIRADO';
      showToast('O tempo deste Pix expirou. Gere um novo pedido.', 'error');
    }
  }, 1000);
}

function startPixPolling(orderId) {
  clearInterval(STATE.pixStatusInterval);

  STATE.pixStatusInterval = setInterval(async () => {
    try {
      const res = await fetch(`/api/pix/status/${orderId}`);
      const data = await res.json();

      if (data.success && data.status === 'approved') {
        clearInterval(STATE.pixStatusInterval);
        clearInterval(STATE.pixCountdownInterval);
        showPaymentApprovedStep(data.order);
      }
    } catch (e) {
      // Ignora falhas passageiras de rede
    }
  }, 3000);
}

async function simulatePixPayment() {
  if (!STATE.currentOrderId) return;

  try {
    const res = await fetch(`/api/pix/simulate-pay/${STATE.currentOrderId}`, {
      method: 'POST'
    });
    const data = await res.json();
    if (data.success) {
      clearInterval(STATE.pixStatusInterval);
      clearInterval(STATE.pixCountdownInterval);
      showPaymentApprovedStep(data.order);
    }
  } catch (err) {
    showToast('Erro ao simular pagamento.', 'error');
  }
}

function showPaymentApprovedStep(order) {
  document.getElementById('checkoutStep2').style.display = 'none';
  document.getElementById('checkoutStep3').style.display = 'block';

  document.getElementById('receiptOrderId').innerText = order.orderId;
  document.getElementById('receiptFivemId').innerText = order.customer.fivemId;
  document.getElementById('receiptDiscord').innerText = order.customer.discord;
  document.getElementById('receiptEmail').innerText = order.customer.email;
  document.getElementById('receiptTotal').innerText = formatMoney(order.total);

  // Limpa o carrinho
  STATE.cart = [];
  saveCart();
  renderCart();

  showToast('🎉 Pagamento Aprovado com Sucesso!', 'success');
  initLucide();
}

function copyPixCode() {
  const input = document.getElementById('pixCodeInput');
  if (!input) return;

  input.select();
  input.setSelectionRange(0, 99999);
  navigator.clipboard.writeText(input.value);

  const btnText = document.getElementById('copyPixBtnText');
  if (btnText) {
    btnText.innerText = 'Copiado! ✓';
    setTimeout(() => { btnText.innerText = 'Copiar'; }, 2500);
  }
  showToast('Código Pix Copia e Cola copiado para a área de transferência!', 'success');
}

// ==========================================
// AUTENTICAÇÃO E ÁREA DO DONO (ADMIN)
// ==========================================
function openLoginModal(tab = 'player') {
  const uField = document.getElementById('adminUserField');
  const pField = document.getElementById('adminPassField');
  if (uField) uField.value = '';
  if (pField) pField.value = '';
  switchLoginTab(tab);
  openModal('loginModal');
}

function switchLoginTab(tab) {
  const pBtn = document.getElementById('tabBtnPlayer');
  const aBtn = document.getElementById('tabBtnAdmin');
  const pCont = document.getElementById('loginPlayerContent');
  const aCont = document.getElementById('loginAdminContent');

  if (tab === 'admin') {
    pBtn.classList.remove('active');
    aBtn.classList.add('active');
    pCont.style.display = 'none';
    aCont.style.display = 'block';
  } else {
    aBtn.classList.remove('active');
    pBtn.classList.add('active');
    aCont.style.display = 'none';
    pCont.style.display = 'block';
  }
}

function handlePlayerLogin(event) {
  event.preventDefault();
  const fivemId = document.getElementById('loginPlayerIdInput').value.trim();
  const discord = document.getElementById('loginPlayerDiscordInput').value.trim();

  localStorage.setItem('rc_saved_player', JSON.stringify({ fivemId, discord }));
  showToast(`Dados salvos! ID: ${fivemId} | Discord: ${discord}`, 'success');
  closeModal('loginModal');

  const btnText = document.getElementById('loginBtnText');
  if (btnText) btnText.innerText = `ID #${fivemId}`;
}

async function handleAdminLogin(event) {
  event.preventDefault();
  const username = document.getElementById('adminUserField').value.trim();
  const password = document.getElementById('adminPassField').value.trim();

  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });

    const data = await res.json();
    if (data.success) {
      STATE.adminToken = data.token;
      STATE.adminUser = data.admin;
      localStorage.setItem('rc_admin_token', data.token);
      localStorage.setItem('rc_admin_user', JSON.stringify(data.admin));

      closeModal('loginModal');
      showToast('Bem-vindo, Dono do Servidor!', 'success');
      checkAdminSession();
      renderCatalog(); // Recarrega catálogo com botões de edição rápida
      openAdminPanel('stats');
    } else {
      showToast(data.message || 'Acesso negado!', 'error');
    }
  } catch (err) {
    showToast('Erro ao autenticar administrador.', 'error');
  }
}

function checkAdminSession() {
  const topBar = document.getElementById('adminTopBar');
  const sidebarBtn = document.getElementById('adminSidebarAddBtn');
  const loggedName = document.getElementById('adminLoggedName');

  if (STATE.adminToken && STATE.adminUser) {
    if (topBar) topBar.style.display = 'flex';
    if (sidebarBtn) sidebarBtn.style.display = 'block';
    if (loggedName) loggedName.innerText = STATE.adminUser.username || 'admin';
  } else {
    if (topBar) topBar.style.display = 'none';
    if (sidebarBtn) sidebarBtn.style.display = 'none';
  }
}

function logoutAdmin() {
  STATE.adminToken = null;
  STATE.adminUser = null;
  localStorage.removeItem('rc_admin_token');
  localStorage.removeItem('rc_admin_user');
  checkAdminSession();
  renderCatalog();
  showToast('Modo administrador desativado.', 'info');
}

// Atalho de Teclado secreto para Dono: Ctrl + Shift + A
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') {
    e.preventDefault();
    if (STATE.adminToken) {
      openAdminPanel('stats');
    } else {
      openLoginModal('admin');
    }
  }
});

// ==========================================
// PAINEL DE CONTROLE DO DONO (MODAL ADMIN)
// ==========================================
function openAdminPanel(tab = 'stats') {
  if (!STATE.adminToken) {
    openLoginModal('admin');
    return;
  }
  switchAdminTab(tab);
  openModal('adminPanelModal');
  refreshAdminData();
}

function switchAdminTab(tab) {
  const tabs = ['stats', 'orders', 'products', 'categories', 'settings'];
  tabs.forEach(t => {
    const btn = document.getElementById(`btnAdminTab${capitalize(t)}`);
    const content = document.getElementById(`adminTabContent${capitalize(t)}`);
    if (btn) btn.classList.toggle('active', t === tab);
    if (content) content.style.display = (t === tab) ? 'block' : 'none';
  });

  if (tab === 'orders') loadAdminOrders();
  if (tab === 'products') renderAdminProductsTable();
  if (tab === 'categories') renderAdminCategoriesTable();
  if (tab === 'settings') loadAdminSettings();
  initLucide();
}

async function refreshAdminData() {
  await Promise.all([
    fetchServerStats(),
    loadAdminOrders(),
    loadProducts(),
    loadCategories()
  ]);
  showToast('Dados do painel atualizados!', 'success');
}

// ==========================================
// GERENCIAMENTO DE PEDIDOS NO ADMIN
// ==========================================
let ALL_ADMIN_ORDERS = [];
let CURRENT_ORDER_FILTER = 'all';

async function loadAdminOrders() {
  try {
    const res = await fetch('/api/admin/orders');
    const data = await res.json();
    if (data.success) {
      ALL_ADMIN_ORDERS = data.orders || [];
      updateOrderCounts();
      renderOrdersTable();
    }
  } catch (err) {
    console.error('Erro ao carregar pedidos admin:', err);
  }
}

function updateOrderCounts() {
  const all = ALL_ADMIN_ORDERS.length;
  const approved = ALL_ADMIN_ORDERS.filter(o => o.status === 'approved').length;
  const pending = ALL_ADMIN_ORDERS.filter(o => o.status === 'pending').length;
  const delivered = ALL_ADMIN_ORDERS.filter(o => o.status === 'delivered').length;

  document.getElementById('countOrdersAll').innerText = all;
  document.getElementById('countOrdersApproved').innerText = approved;
  document.getElementById('countOrdersPending').innerText = pending;
  document.getElementById('countOrdersDelivered').innerText = delivered;
  document.getElementById('adminPendingCount').innerText = pending;
  document.getElementById('adminOrdersTabBadge').innerText = all;
}

function filterOrdersTable(status) {
  CURRENT_ORDER_FILTER = status;
  renderOrdersTable();
}

function renderOrdersTable() {
  const tbody = document.getElementById('adminOrdersTableBody');
  if (!tbody) return;

  let filtered = ALL_ADMIN_ORDERS;
  if (CURRENT_ORDER_FILTER !== 'all') {
    filtered = ALL_ADMIN_ORDERS.filter(o => o.status === CURRENT_ORDER_FILTER);
  }

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align: center; padding: 2.5rem; color: #9ca3af;">
          Nenhum pedido encontrado nesta categoria.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered.map(order => {
    let statusBadge = '';
    if (order.status === 'approved') {
      statusBadge = '<span style="background: rgba(16, 185, 129, 0.2); color: #10b981; padding: 0.2rem 0.5rem; border-radius: 4px; font-weight: bold;">🟢 PAGO</span>';
    } else if (order.status === 'delivered') {
      statusBadge = '<span style="background: rgba(59, 130, 246, 0.2); color: #3b82f6; padding: 0.2rem 0.5rem; border-radius: 4px; font-weight: bold;">📦 ENTREGUE</span>';
    } else if (order.status === 'pending') {
      statusBadge = '<span style="background: rgba(234, 179, 8, 0.2); color: #eab308; padding: 0.2rem 0.5rem; border-radius: 4px; font-weight: bold;">🟡 PENDENTE</span>';
    } else {
      statusBadge = '<span style="background: rgba(239, 68, 68, 0.2); color: #ef4444; padding: 0.2rem 0.5rem; border-radius: 4px; font-weight: bold;">❌ CANCELADO</span>';
    }

    const itemsSummary = (order.items || []).map(i => `${i.quantity}x ${i.name}`).join('<br>');
    const dateFormatted = new Date(order.createdAt).toLocaleString('pt-BR');

    return `
      <tr style="border-bottom: 1px solid #1c1e2b;">
        <td style="padding: 0.75rem 1rem;">
          <div style="font-weight: bold; color: #fff;">${order.orderId}</div>
          <div style="font-size: 0.75rem; color: #64748b;">${dateFormatted}</div>
        </td>
        <td style="padding: 0.75rem 1rem;">
          <div style="color: #fff; font-weight: bold;">ID: #${order.customer.fivemId}</div>
          <div style="font-size: 0.78rem; color: #9ca3af;">Discord: ${order.customer.discord}</div>
          <div style="font-size: 0.75rem; color: #64748b;">Nick: ${order.customer.nickname || '-'}</div>
        </td>
        <td style="padding: 0.75rem 1rem; color: #cbd5e1;">
          ${order.customer.email || 'Não informado'}
        </td>
        <td style="padding: 0.75rem 1rem; font-size: 0.8rem; color: #e2e8f0;">
          ${itemsSummary}
        </td>
        <td style="padding: 0.75rem 1rem; font-weight: bold; color: var(--green-pix);">
          ${formatMoney(order.total)}
        </td>
        <td style="padding: 0.75rem 1rem;">
          ${statusBadge}
        </td>
        <td style="padding: 0.75rem 1rem; text-align: right;">
          <div style="display: flex; gap: 0.35rem; justify-content: flex-end;">
            ${order.status === 'pending' ? `
              <button class="btn-card-admin" title="Aprovar Pagamento Manualmente" style="color: #10b981;" onclick="updateOrderStatus('${order.orderId}', 'approved')">
                <i data-lucide="check" style="width: 14px; height: 14px;"></i>
              </button>
            ` : ''}
            ${order.status === 'approved' ? `
              <button class="btn-card-admin" title="Marcar como Entregue no Servidor" style="color: #3b82f6; width: auto; padding: 0 0.5rem; font-size: 0.75rem;" onclick="updateOrderStatus('${order.orderId}', 'delivered')">
                Entregue
              </button>
            ` : ''}
            <button class="btn-card-admin" title="Cancelar Pedido" style="color: #ef4444;" onclick="updateOrderStatus('${order.orderId}', 'cancelled')">
              <i data-lucide="x" style="width: 14px; height: 14px;"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  initLucide();
}

async function updateOrderStatus(orderId, newStatus) {
  try {
    const res = await fetch(`/api/admin/orders/${orderId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus })
    });
    const data = await res.json();
    if (data.success) {
      showToast(data.message, 'success');
      loadAdminOrders();
      fetchServerStats();
    }
  } catch (err) {
    showToast('Erro ao atualizar status do pedido.', 'error');
  }
}

// ==========================================
// GERENCIAMENTO DE PRODUTOS & UPLOAD DE FOTOS
// ==========================================
function openAddProductModal() {
  document.getElementById('productModalTitle').innerText = 'Adicionar Novo Produto';
  document.getElementById('editProductId').value = '';
  document.getElementById('prodNameInput').value = '';
  document.getElementById('prodPriceOriginalInput').value = '';
  document.getElementById('prodPricePixInput').value = '';
  document.getElementById('prodDiscountInput').value = '';
  document.getElementById('prodImageUrlInput').value = '';
  document.getElementById('prodPhotoPreviewImg').src = '/assets/products/pulseira-realidade.jpg';
  document.getElementById('prodTagInput').value = 'NOVIDADE';
  document.getElementById('prodDescInput').value = '';

  populateCategorySelects();
  openModal('productModal');
}

function openEditProductModal(productId) {
  const prod = STATE.products.find(p => p.id === productId);
  if (!prod) return;

  document.getElementById('productModalTitle').innerText = 'Modificar Produto';
  document.getElementById('editProductId').value = prod.id;
  document.getElementById('prodNameInput').value = prod.name;
  document.getElementById('prodPriceOriginalInput').value = prod.priceOriginal || '';
  document.getElementById('prodPricePixInput').value = prod.pricePix || '';
  document.getElementById('prodDiscountInput').value = prod.discount || '';
  document.getElementById('prodImageUrlInput').value = prod.imageUrl || '';
  document.getElementById('prodPhotoPreviewImg').src = prod.imageUrl || '/assets/products/pulseira-realidade.jpg';
  document.getElementById('prodTagInput').value = prod.tag || '';
  document.getElementById('prodDescInput').value = prod.description || '';

  populateCategorySelects(prod.categoryId);
  openModal('productModal');
}

function populateCategorySelects(selectedId = null) {
  const select = document.getElementById('prodCategorySelect');
  if (!select) return;

  select.innerHTML = STATE.categories.map(cat => `
    <option value="${cat.id}" ${cat.id === selectedId ? 'selected' : ''}>
      ${cat.icon || '📦'} ${cat.name}
    </option>
  `).join('');
}

function calculateDiscountAuto() {
  const orig = parseFloat(document.getElementById('prodPriceOriginalInput').value);
  const pix = parseFloat(document.getElementById('prodPricePixInput').value);
  const discInput = document.getElementById('prodDiscountInput');

  if (orig && pix && orig > pix) {
    const pct = Math.round(((orig - pix) / orig) * 100);
    discInput.value = pct;
  }
}

// UPLOAD DE FOTO (DRAG & DROP E FILE INPUT)
async function handlePhotoUpload(file) {
  if (!file) return;

  const formData = new FormData();
  formData.append('photo', file);

  showToast('Enviando foto do produto...', 'info');

  try {
    const res = await fetch('/api/upload', {
      method: 'POST',
      body: formData
    });
    const data = await res.json();
    if (data.success) {
      document.getElementById('prodImageUrlInput').value = data.url;
      updatePhotoPreview(data.url);
      showToast('Foto enviada com sucesso!', 'success');
    } else {
      showToast(data.message || 'Erro no envio da foto', 'error');
    }
  } catch (err) {
    console.error('Erro no upload:', err);
    showToast('Falha no upload da foto.', 'error');
  }
}

function updatePhotoPreview(url) {
  const img = document.getElementById('prodPhotoPreviewImg');
  if (img) {
    img.src = url || '/assets/products/pulseira-realidade.jpg';
  }
}

function setupDragAndDrop() {
  const zone = document.getElementById('photoUploadZone');
  if (!zone) return;

  ['dragenter', 'dragover'].forEach(name => {
    zone.addEventListener(name, (e) => {
      e.preventDefault();
      zone.classList.add('dragover');
    });
  });

  ['dragleave', 'drop'].forEach(name => {
    zone.addEventListener(name, (e) => {
      e.preventDefault();
      zone.classList.remove('dragover');
    });
  });

  zone.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const files = dt.files;
    if (files && files.length > 0) {
      handlePhotoUpload(files[0]);
    }
  });
}

async function handleSaveProduct(event) {
  event.preventDefault();
  const editId = document.getElementById('editProductId').value;

  const productData = {
    name: document.getElementById('prodNameInput').value.trim(),
    categoryId: document.getElementById('prodCategorySelect').value,
    priceOriginal: parseFloat(document.getElementById('prodPriceOriginalInput').value) || 0,
    pricePix: parseFloat(document.getElementById('prodPricePixInput').value) || 0,
    discount: parseInt(document.getElementById('prodDiscountInput').value) || 0,
    imageUrl: document.getElementById('prodImageUrlInput').value.trim() || '/assets/products/pulseira-realidade.jpg',
    tag: document.getElementById('prodTagInput').value.trim(),
    description: document.getElementById('prodDescInput').value.trim()
  };

  const url = editId ? `/api/products/${editId}` : '/api/products';
  const method = editId ? 'PUT' : 'POST';

  try {
    const res = await fetch(url, {
      method: method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(productData)
    });
    const data = await res.json();
    if (data.success) {
      showToast(data.message, 'success');
      closeModal('productModal');
      await loadProducts();
      renderCategoriesNav();
    } else {
      showToast(data.message || 'Erro ao salvar produto.', 'error');
    }
  } catch (err) {
    showToast('Erro de comunicação com o servidor.', 'error');
  }
}

async function deleteProduct(productId) {
  if (!confirm('Tem certeza que deseja excluir este produto?')) return;

  try {
    const res = await fetch(`/api/products/${productId}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      showToast('Produto excluído!', 'success');
      await loadProducts();
      renderCategoriesNav();
    }
  } catch (err) {
    showToast('Erro ao excluir produto.', 'error');
  }
}

function renderAdminProductsTable() {
  const tbody = document.getElementById('adminProductsTableBody');
  if (!tbody) return;

  tbody.innerHTML = STATE.products.map(p => {
    const cat = STATE.categories.find(c => c.id === p.categoryId);
    return `
      <tr style="border-bottom: 1px solid #1c1e2b;">
        <td style="padding: 0.6rem 1rem;">
          <img src="${p.imageUrl}" style="width: 44px; height: 44px; object-fit: cover; border-radius: 6px; border: 1px solid #282a3c;" onerror="this.src='/assets/products/pulseira-realidade.jpg'">
        </td>
        <td style="padding: 0.6rem 1rem; font-weight: bold; color: #fff;">
          ${p.name}
          <div style="font-size: 0.75rem; color: #9ca3af;">Tag: ${p.tag || '-'}</div>
        </td>
        <td style="padding: 0.6rem 1rem; color: #cbd5e1;">
          ${cat ? `${cat.icon || ''} ${cat.name}` : 'Sem Aba'}
        </td>
        <td style="padding: 0.6rem 1rem; color: #64748b; text-decoration: line-through;">
          ${formatMoney(p.priceOriginal)}
        </td>
        <td style="padding: 0.6rem 1rem; font-weight: bold; color: var(--green-pix);">
          ${formatMoney(p.pricePix)}
        </td>
        <td style="padding: 0.6rem 1rem;">
          <span class="discount-badge">${p.discount}% OFF</span>
        </td>
        <td style="padding: 0.6rem 1rem; text-align: right;">
          <button class="btn-card-admin" title="Editar" onclick="openEditProductModal('${p.id}')">
            <i data-lucide="edit-3" style="width: 14px; height: 14px;"></i>
          </button>
          <button class="btn-card-admin" title="Excluir" style="color: #ef4444;" onclick="deleteProduct('${p.id}')">
            <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
          </button>
        </td>
      </tr>
    `;
  }).join('');

  initLucide();
}

// ==========================================
// GERENCIAMENTO DE ABAS (CATEGORIAS)
// ==========================================
function openAddCategoryModal() {
  document.getElementById('categoryModalTitle').innerText = 'Criar Nova Aba';
  document.getElementById('editCategoryId').value = '';
  document.getElementById('catNameInput').value = '';
  document.getElementById('catIconInput').value = '⭐';
  document.getElementById('catBadgeInput').value = '';
  openModal('categoryModal');
}

async function handleSaveCategory(event) {
  event.preventDefault();
  const editId = document.getElementById('editCategoryId').value;

  const catData = {
    name: document.getElementById('catNameInput').value.trim(),
    icon: document.getElementById('catIconInput').value.trim() || '⭐',
    badge: document.getElementById('catBadgeInput').value.trim()
  };

  const url = editId ? `/api/categories/${editId}` : '/api/categories';
  const method = editId ? 'PUT' : 'POST';

  try {
    const res = await fetch(url, {
      method: method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(catData)
    });
    const data = await res.json();
    if (data.success) {
      showToast(data.message, 'success');
      closeModal('categoryModal');
      await loadCategories();
      renderCatalog();
    } else {
      showToast(data.message || 'Erro ao salvar aba.', 'error');
    }
  } catch (err) {
    showToast('Erro ao comunicar com servidor.', 'error');
  }
}

async function deleteCategory(catId) {
  if (!confirm('Deseja excluir esta aba? Os produtos vinculados a ela permanecerão no banco.')) return;

  try {
    const res = await fetch(`/api/categories/${catId}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      showToast('Aba excluída!', 'success');
      await loadCategories();
      renderCatalog();
    }
  } catch (err) {
    showToast('Erro ao excluir aba.', 'error');
  }
}

function renderAdminCategoriesTable() {
  const tbody = document.getElementById('adminCategoriesTableBody');
  if (!tbody) return;

  tbody.innerHTML = STATE.categories.map(cat => `
    <tr style="border-bottom: 1px solid #1c1e2b;">
      <td style="padding: 0.75rem 1rem; font-size: 1.3rem;">
        ${cat.icon || '📦'}
      </td>
      <td style="padding: 0.75rem 1rem; font-weight: bold; color: #fff;">
        ${cat.name}
      </td>
      <td style="padding: 0.75rem 1rem; color: #9ca3af;">
        ${cat.badge || '-'}
      </td>
      <td style="padding: 0.75rem 1rem; text-align: right;">
        <button class="btn-card-admin" title="Excluir Aba" style="color: #ef4444;" onclick="deleteCategory('${cat.id}')">
          <i data-lucide="trash-2" style="width: 14px; height: 14px;"></i>
        </button>
      </td>
    </tr>
  `).join('');

  initLucide();
}

// ==========================================
// CONFIGURAÇÕES GERAIS E PIX NO ADMIN
// ==========================================
async function loadPublicSettings() {
  try {
    const res = await fetch('/api/settings');
    const data = await res.json();
    if (data.success) {
      applySettingsToUI(data);
    }
  } catch (err) {
    console.error('Erro ao carregar configurações públicas:', err);
  }
}

function applySettingsToUI(s) {
  if (s.storeName) {
    document.title = `${s.storeName} - Loja Oficial VIP`;
    const heroTitle = document.getElementById('storeHeroTitle');
    if (heroTitle) heroTitle.innerText = s.storeName;
    const logoText = document.getElementById('headerLogoText');
    if (logoText) logoText.innerText = s.storeName;
    const footerStore = document.getElementById('footerStoreName');
    if (footerStore) footerStore.innerText = s.storeName;
  }
  if (s.storeSubtitle) {
    const heroSub = document.getElementById('storeHeroSubtitle');
    if (heroSub) heroSub.innerText = s.storeSubtitle;
  }
  if (s.heroBanner) {
    const hero = document.getElementById('heroBanner');
    if (hero) hero.style.backgroundImage = `url('${s.heroBanner}')`;
  }
  if (s.discordUrl) {
    const discordLink = document.getElementById('headerDiscordLink');
    if (discordLink) discordLink.href = s.discordUrl;
  }
}

function updateBannerPreview(url) {
  const box = document.getElementById('bannerPreviewContainer');
  if (box) {
    if (url) {
      box.style.backgroundImage = `url('${url}')`;
    } else {
      box.style.backgroundImage = 'none';
    }
  }
}

async function handleBannerUpload(file) {
  if (!file) return;
  const formData = new FormData();
  formData.append('photo', file);
  showToast('Enviando novo banner...', 'info');

  try {
    const res = await fetch('/api/upload', {
      method: 'POST',
      body: formData
    });
    const data = await res.json();
    if (data.success) {
      const input = document.getElementById('settingHeroBanner');
      if (input) input.value = data.url;
      updateBannerPreview(data.url);
      showToast('Banner enviado com sucesso!', 'success');
    } else {
      showToast(data.message || 'Erro ao enviar banner.', 'error');
    }
  } catch (err) {
    showToast('Falha no upload do banner.', 'error');
  }
}

async function loadAdminSettings() {
  try {
    const res = await fetch('/api/admin/settings');
    const data = await res.json();
    if (data.success) {
      const s = data.settings;
      document.getElementById('settingStoreName').value = s.storeName || '';
      document.getElementById('settingStoreSubtitle').value = s.storeSubtitle || '';
      const bannerVal = s.heroBanner || '/assets/hero_bg.jpg?v=4';
      const bInput = document.getElementById('settingHeroBanner');
      if (bInput) bInput.value = bannerVal;
      updateBannerPreview(bannerVal);
      document.getElementById('settingPixKey').value = s.pixKey || '';
      document.getElementById('settingPixKeyType').value = s.pixKeyType || 'CPF';
      document.getElementById('settingPixReceiver').value = s.pixReceiver || '';
      document.getElementById('settingPixCity').value = s.pixCity || '';
      document.getElementById('settingFivemIp').value = s.fivemIp || '';
      document.getElementById('settingFivemPort').value = s.fivemPort || '';
      document.getElementById('settingDiscordUrl').value = s.discordUrl || '';
      const uField = document.getElementById('settingAdminUsername');
      if (uField) uField.value = s.adminUsername || 'santos';
    }
  } catch (err) {
    console.error('Erro ao ler configurações:', err);
  }
}

async function handleSaveSettings(event) {
  event.preventDefault();

  const settingsData = {
    storeName: document.getElementById('settingStoreName').value.trim(),
    storeSubtitle: document.getElementById('settingStoreSubtitle').value.trim(),
    heroBanner: document.getElementById('settingHeroBanner')?.value.trim() || '/assets/hero_bg.jpg?v=4',
    pixKey: document.getElementById('settingPixKey').value.trim(),
    pixKeyType: document.getElementById('settingPixKeyType').value,
    pixReceiver: document.getElementById('settingPixReceiver').value.trim(),
    pixCity: document.getElementById('settingPixCity').value.trim(),
    fivemIp: document.getElementById('settingFivemIp').value.trim(),
    fivemPort: document.getElementById('settingFivemPort').value.trim(),
    discordUrl: document.getElementById('settingDiscordUrl').value.trim()
  };

  const newPass = document.getElementById('settingAdminPassword').value.trim();
  if (newPass) {
    settingsData.adminPassword = newPass;
  }

  const newAdminUser = document.getElementById('settingAdminUsername')?.value.trim();
  if (newAdminUser) {
    settingsData.adminUsername = newAdminUser;
  }

  try {
    const res = await fetch('/api/admin/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settingsData)
    });
    const data = await res.json();
    if (data.success) {
      showToast('Configurações, Nome e Banner atualizados com sucesso!', 'success');
      applySettingsToUI(settingsData);
    }
  } catch (err) {
    showToast('Erro ao salvar configurações.', 'error');
  }
}

// ==========================================
// UTILITÁRIOS E HELPERS
// ==========================================
function handleSearch(query) {
  STATE.searchQuery = query;
  renderCatalog();
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openModal(modalId) {
  const m = document.getElementById(modalId);
  if (m) m.classList.add('open');
  initLucide();
}

function closeModal(modalId) {
  const m = document.getElementById(modalId);
  if (m) m.classList.remove('open');
}

function formatMoney(val) {
  return Number(val || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function capitalize(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span>${message}</span>
  `;

  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}
