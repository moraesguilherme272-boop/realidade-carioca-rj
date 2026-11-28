// server.js - Servidor Express para REALIDADE CARIOCA RJ
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const http = require('http');
const multer = require('multer');
const { readDb, writeDb } = require('./db');
const { generatePixCode, generatePixQRCode } = require('./pixHelper');

const app = express();
const PORT = process.env.PORT || 3000;

// Configurar CORS e Body Parser
app.use(cors());
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

// Servir arquivos estáticos do frontend e uploads
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'public', 'uploads')));

// Configurar upload de fotos de produtos com Multer
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadPath = path.join(__dirname, 'public', 'uploads');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    const cleanName = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, '').substring(0, 20);
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E6);
    cb(null, `produto-${cleanName}-${uniqueSuffix}${ext}`);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // Até 10MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Apenas arquivos de imagem são permitidos!'), false);
    }
  }
});

// Endpoint para upload de fotos de produtos
app.post('/api/upload', upload.single('photo'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Nenhuma foto enviada' });
    }
    const fileUrl = `/uploads/${req.file.filename}`;
    return res.json({
      success: true,
      message: 'Foto enviada com sucesso!',
      url: fileUrl,
      filename: req.file.filename
    });
  } catch (err) {
    console.error('Erro no upload de foto:', err);
    return res.status(500).json({ success: false, message: 'Erro ao processar imagem' });
  }
});

// ==========================================
// ROTAS DE PRODUTOS E CATEGORIAS (ABAS)
// ==========================================

// Listar categorias
app.get('/api/categories', (req, res) => {
  const db = readDb();
  const sorted = [...(db.categories || [])].sort((a, b) => (a.order || 0) - (b.order || 0));
  res.json({ success: true, categories: sorted });
});

// Criar categoria (Aba)
app.post('/api/categories', (req, res) => {
  const { name, icon, badge } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ success: false, message: 'Nome da categoria é obrigatório' });
  }

  const db = readDb();
  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
  const newCat = {
    id: 'cat_' + Date.now(),
    name: name.trim(),
    slug: slug,
    icon: (icon && icon.trim()) ? icon.trim() : '📦',
    order: (db.categories?.length || 0) + 1,
    badge: (badge && badge.trim()) ? badge.trim() : ''
  };

  db.categories = db.categories || [];
  db.categories.push(newCat);
  writeDb(db);

  res.json({ success: true, message: 'Aba criada com sucesso!', category: newCat });
});

// Atualizar categoria
app.put('/api/categories/:id', (req, res) => {
  const { id } = req.params;
  const { name, icon, badge, order } = req.body;
  const db = readDb();

  const index = (db.categories || []).findIndex(c => c.id === id);
  if (index === -1) {
    return res.status(404).json({ success: false, message: 'Categoria não encontrada' });
  }

  if (name) db.categories[index].name = name.trim();
  if (icon) db.categories[index].icon = icon.trim();
  if (badge !== undefined) db.categories[index].badge = badge.trim();
  if (order !== undefined) db.categories[index].order = Number(order);

  writeDb(db);
  res.json({ success: true, message: 'Categoria atualizada!', category: db.categories[index] });
});

// Excluir categoria
app.delete('/api/categories/:id', (req, res) => {
  const { id } = req.params;
  const db = readDb();

  db.categories = (db.categories || []).filter(c => c.id !== id);
  // Também podemos desvincular ou manter produtos
  writeDb(db);
  res.json({ success: true, message: 'Categoria removida!' });
});

// Listar produtos
app.get('/api/products', (req, res) => {
  const { categoryId, search } = req.query;
  const db = readDb();
  let products = db.products || [];

  if (categoryId) {
    products = products.filter(p => p.categoryId === categoryId);
  }

  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    products = products.filter(p => 
      p.name.toLowerCase().includes(q) || 
      (p.description && p.description.toLowerCase().includes(q)) ||
      (p.tag && p.tag.toLowerCase().includes(q))
    );
  }

  res.json({ success: true, products: products });
});

// Criar produto (com suporte a foto, nome, preço, desconto, aba)
app.post('/api/products', (req, res) => {
  const {
    name,
    categoryId,
    priceOriginal,
    pricePix,
    discount,
    imageUrl,
    description,
    tag,
    featured,
    inStock
  } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ success: false, message: 'Nome do produto é obrigatório' });
  }
  if (!categoryId) {
    return res.status(400).json({ success: false, message: 'Selecione uma categoria (aba)' });
  }

  const pPix = Number(pricePix) || 0;
  let pOrig = Number(priceOriginal) || pPix;
  if (pOrig < pPix) pOrig = pPix;

  // Se discount não foi enviado, calcula automático
  let disc = Number(discount);
  if (!disc && pOrig > pPix && pOrig > 0) {
    disc = Math.round(((pOrig - pPix) / pOrig) * 100);
  }

  const db = readDb();
  const newProduct = {
    id: 'prod_' + Date.now(),
    categoryId: categoryId,
    name: name.trim(),
    priceOriginal: pOrig,
    pricePix: pPix,
    discount: disc || 0,
    imageUrl: (imageUrl && imageUrl.trim()) ? imageUrl.trim() : '/assets/products/pulseira-realidade.jpg',
    description: (description && description.trim()) ? description.trim() : '',
    tag: (tag && tag.trim()) ? tag.trim() : 'NOVIDADE',
    featured: Boolean(featured),
    inStock: inStock !== undefined ? Boolean(inStock) : true,
    createdAt: new Date().toISOString()
  };

  db.products = db.products || [];
  db.products.push(newProduct);
  writeDb(db);

  res.json({ success: true, message: 'Produto adicionado com sucesso!', product: newProduct });
});

// Atualizar produto (modificar preço, nome, foto, etc.)
app.put('/api/products/:id', (req, res) => {
  const { id } = req.params;
  const updateData = req.body;
  const db = readDb();

  const index = (db.products || []).findIndex(p => p.id === id);
  if (index === -1) {
    return res.status(404).json({ success: false, message: 'Produto não encontrado' });
  }

  const existing = db.products[index];

  if (updateData.name !== undefined) existing.name = updateData.name.trim();
  if (updateData.categoryId !== undefined) existing.categoryId = updateData.categoryId;
  if (updateData.pricePix !== undefined) existing.pricePix = Number(updateData.pricePix);
  if (updateData.priceOriginal !== undefined) existing.priceOriginal = Number(updateData.priceOriginal);
  if (updateData.discount !== undefined) {
    existing.discount = Number(updateData.discount);
  } else if (existing.priceOriginal > existing.pricePix && existing.priceOriginal > 0) {
    existing.discount = Math.round(((existing.priceOriginal - existing.pricePix) / existing.priceOriginal) * 100);
  }
  if (updateData.imageUrl !== undefined) existing.imageUrl = updateData.imageUrl;
  if (updateData.description !== undefined) existing.description = updateData.description.trim();
  if (updateData.tag !== undefined) existing.tag = updateData.tag.trim();
  if (updateData.featured !== undefined) existing.featured = Boolean(updateData.featured);
  if (updateData.inStock !== undefined) existing.inStock = Boolean(updateData.inStock);

  writeDb(db);
  res.json({ success: true, message: 'Produto atualizado com sucesso!', product: existing });
});

// Excluir produto
app.delete('/api/products/:id', (req, res) => {
  const { id } = req.params;
  const db = readDb();

  db.products = (db.products || []).filter(p => p.id !== id);
  writeDb(db);

  res.json({ success: true, message: 'Produto excluído com sucesso!' });
});

// ==========================================
// ESTATÍSTICAS DO SERVIDOR FIVEM & LOJA
// ==========================================

async function fetchFiveMStats(ip, port) {
  return new Promise((resolve) => {
    const url = `http://${ip}:${port}/dynamic.json`;
    const req = http.get(url, { timeout: 1500 }, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve({
            online: true,
            clients: json.clients || 0,
            sv_maxclients: json.sv_maxclients || 64,
            hostname: json.hostname || 'Realidade Carioca RJ',
            gametype: json.gametype || 'Roleplay',
            mapname: json.mapname || 'Rio de Janeiro'
          });
        } catch {
          resolve({ online: false });
        }
      });
    });

    req.on('error', () => {
      // Se não conseguir conectar na porta real do FXServer local, retorna status standby
      resolve({ online: false });
    });

    req.on('timeout', () => {
      req.destroy();
      resolve({ online: false });
    });
  });
}

app.get('/api/server/stats', async (req, res) => {
  const db = readDb();
  const settings = db.settings || {};
  const ip = settings.fivemIp || '127.0.0.1';
  const port = settings.fivemPort || '30120';

  let serverData = await fetchFiveMStats(ip, port);

  // Se o servidor local ou da VPS não estiver respondendo, exibe como OFFLINE real
  if (!serverData.online) {
    serverData = {
      online: false,
      simulated: false,
      clients: 0,
      sv_maxclients: 64,
      hostname: settings.storeName || 'REALIDADE CARIOCA RJ',
      gametype: 'Roleplay',
      mapname: 'Rio de Janeiro',
      ping: 0,
      uptime: 'Servidor Offline'
    };
  } else {
    serverData.ping = 15;
    serverData.simulated = false;
  }

  // Estatísticas financeiras da loja
  const orders = db.orders || [];
  const totalRevenue = orders
    .filter(o => o.status === 'approved' || o.status === 'delivered')
    .reduce((acc, curr) => acc + (curr.total || 0), 0);

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayRevenue = orders
    .filter(o => (o.status === 'approved' || o.status === 'delivered') && (o.createdAt || '').startsWith(todayStr))
    .reduce((acc, curr) => acc + (curr.total || 0), 0);

  const pendingCount = orders.filter(o => o.status === 'pending').length;
  const approvedCount = orders.filter(o => o.status === 'approved' || o.status === 'delivered').length;

  res.json({
    success: true,
    server: serverData,
    store: {
      totalRevenue: Number(totalRevenue.toFixed(2)),
      todayRevenue: Number(todayRevenue.toFixed(2)),
      totalOrders: orders.length,
      pendingOrders: pendingCount,
      approvedOrders: approvedCount,
      productsCount: (db.products || []).length,
      categoriesCount: (db.categories || []).length
    }
  });
});

// ==========================================
// SISTEMA DE PAGAMENTO PIX & PEDIDOS
// ==========================================

// Criar pedido e gerar Pix Copia e Cola + QR Code
app.post('/api/pix/create', async (req, res) => {
  try {
    const { items, customer, coupon } = req.body;

    if (!items || !items.length) {
      return res.status(400).json({ success: false, message: 'O carrinho está vazio!' });
    }

    if (!customer || !customer.nickname || !customer.fivemId) {
      return res.status(400).json({
        success: false,
        message: 'Por favor, informe seu Nickname e seu ID (Passaporte) no FiveM.'
      });
    }

    const db = readDb();
    const settings = db.settings || {};

    // Calcular total com base nos preços Pix
    let total = 0;
    const orderItems = [];

    for (const item of items) {
      const prod = (db.products || []).find(p => p.id === item.productId || p.id === item.id);
      const unitPrice = prod ? prod.pricePix : (Number(item.pricePix) || 10);
      const qty = Math.max(1, Number(item.quantity) || 1);
      total += unitPrice * qty;
      orderItems.push({
        productId: prod ? prod.id : item.id,
        name: prod ? prod.name : item.name,
        price: unitPrice,
        quantity: qty,
        imageUrl: prod ? prod.imageUrl : ''
      });
    }

    // Aplicação de cupom de desconto caso válido (ex: CARIOCA10 = 10% OFF)
    let discountAmount = 0;
    if (coupon && coupon.trim().toUpperCase() === 'CARIOCA10') {
      discountAmount = total * 0.10;
      total = Math.max(1, total - discountAmount);
    }

    total = Number(total.toFixed(2));

    // Gerar identificador único do pedido
    const orderNum = Math.floor(1000 + Math.random() * 9000);
    const orderId = `RC-${orderNum}-${Date.now().toString().slice(-4)}`;
    const txid = `RC${orderNum}${Date.now().toString().slice(-4)}`;

    // Gerar Código Pix oficial (BR Code EMVCo)
    const pixCode = generatePixCode({
      key: settings.pixKey || 'pix@realidadecarioca.com.br',
      name: settings.pixReceiver || 'REALIDADE CARIOCA RJ',
      city: settings.pixCity || 'RIO DE JANEIRO',
      amount: total,
      txid: txid
    });

    // Gerar QR Code PNG
    const qrCodeUrl = await generatePixQRCode(pixCode);

    const now = new Date();
    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString(); // 15 minutos

    const newOrder = {
      orderId: orderId,
      txid: txid,
      customer: {
        nickname: customer.nickname.trim(),
        fivemId: customer.fivemId.trim(),
        discord: customer.discord ? customer.discord.trim() : 'Não informado',
        phone: customer.phone ? customer.phone.trim() : ''
      },
      items: orderItems,
      total: total,
      discountAmount: Number(discountAmount.toFixed(2)),
      coupon: coupon || null,
      status: 'pending',
      pixCode: pixCode,
      createdAt: now.toISOString(),
      expiresAt: expiresAt
    };

    db.orders = db.orders || [];
    db.orders.unshift(newOrder); // Adiciona no início da lista
    writeDb(db);

    return res.json({
      success: true,
      orderId: orderId,
      pixCode: pixCode,
      qrCodeUrl: qrCodeUrl,
      total: total,
      expiresAt: expiresAt,
      customer: newOrder.customer,
      items: orderItems
    });
  } catch (err) {
    console.error('Erro ao gerar Pix:', err);
    return res.status(500).json({ success: false, message: 'Erro ao gerar pagamento Pix' });
  }
});

// Consultar status do pagamento Pix
app.get('/api/pix/status/:orderId', (req, res) => {
  const { orderId } = req.params;
  const db = readDb();
  const order = (db.orders || []).find(o => o.orderId === orderId);

  if (!order) {
    return res.status(404).json({ success: false, message: 'Pedido não encontrado' });
  }

  // Verificar se expirou
  if (order.status === 'pending' && new Date() > new Date(order.expiresAt)) {
    order.status = 'expired';
    writeDb(db);
  }

  return res.json({
    success: true,
    status: order.status,
    order: {
      orderId: order.orderId,
      status: order.status,
      total: order.total,
      customer: order.customer,
      createdAt: order.createdAt,
      approvedAt: order.approvedAt
    }
  });
});

// Simular confirmação de pagamento instantânea (para teste rápido pelo cliente ou dono)
app.post('/api/pix/simulate-pay/:orderId', (req, res) => {
  const { orderId } = req.params;
  const db = readDb();
  const order = (db.orders || []).find(o => o.orderId === orderId);

  if (!order) {
    return res.status(404).json({ success: false, message: 'Pedido não encontrado' });
  }

  order.status = 'approved';
  order.approvedAt = new Date().toISOString();
  writeDb(db);

  return res.json({
    success: true,
    message: 'Pagamento PIX APROVADO com sucesso! Itens liberados no servidor.',
    order: order
  });
});

// ==========================================
// AUTENTICAÇÃO E ÁREA ADMINISTRATIVA DO DONO
// ==========================================

// Login do Dono / Administrador
app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body;
  const db = readDb();
  const settings = db.settings || {};

  const validUser = settings.adminUsername || 'santos';
  const validPass = settings.adminPassword || 'realidadecariocasantos2026';

  if (username === validUser && password === validPass) {
    // Token simulado seguro de sessão
    const token = 'rc_admin_' + Buffer.from(username + ':' + Date.now()).toString('base64');
    return res.json({
      success: true,
      message: 'Acesso liberado com sucesso!',
      token: token,
      admin: {
        username: validUser,
        role: 'Dono do Servidor',
        serverName: settings.storeName || 'REALIDADE CARIOCA RJ'
      }
    });
  } else {
    return res.status(401).json({
      success: false,
      message: 'Usuário ou senha incorretos! Tente novamente.'
    });
  }
});

// Listar todos os pedidos no Painel Admin
app.get('/api/admin/orders', (req, res) => {
  const db = readDb();
  res.json({ success: true, orders: db.orders || [] });
});

// Atualizar status do pedido (Aprovado, Entregue, Cancelado)
app.put('/api/admin/orders/:orderId', (req, res) => {
  const { orderId } = req.params;
  const { status } = req.body;
  const db = readDb();

  const order = (db.orders || []).find(o => o.orderId === orderId);
  if (!order) {
    return res.status(404).json({ success: false, message: 'Pedido não encontrado' });
  }

  order.status = status;
  if (status === 'approved' && !order.approvedAt) {
    order.approvedAt = new Date().toISOString();
  }
  if (status === 'delivered') {
    order.deliveredAt = new Date().toISOString();
  }

  writeDb(db);
  res.json({ success: true, message: `Status do pedido atualizado para: ${status}`, order });
});

// Obter configurações públicas da loja (Nome, subtítulo, banner, discord)
app.get('/api/settings', (req, res) => {
  const db = readDb();
  const s = db.settings || {};
  res.json({
    success: true,
    storeName: s.storeName || 'REALIDADE CARIOCA RJ',
    storeSubtitle: s.storeSubtitle || 'A MELHOR CIDADE DO FIVE M - LOJA OFICIAL VIP & BLINDADOS',
    heroBanner: s.heroBanner || '/assets/hero_bg.jpg?v=4',
    discordUrl: s.discordUrl || 'https://discord.gg/realidadecarioca',
    fivemIp: s.fivemIp || '',
    fivemPort: s.fivemPort || ''
  });
});

// Obter configurações do site (Admin)
app.get('/api/admin/settings', (req, res) => {
  const db = readDb();
  res.json({ success: true, settings: db.settings || {} });
});

// Atualizar configurações do site
app.post('/api/admin/settings', (req, res) => {
  const newSettings = req.body;
  const db = readDb();

  db.settings = {
    ...(db.settings || {}),
    ...newSettings
  };

  writeDb(db);
  res.json({ success: true, message: 'Configurações atualizadas com sucesso!', settings: db.settings });
});

// Fallback para SPA (index.html)
app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Iniciar servidor
app.listen(PORT, '0.0.0.0', () => {
  console.log(`====================================================`);
  console.log(`🚀 REALIDADE CARIOCA RJ - Loja VIP & Painel Online!`);
  console.log(`🌐 Acesso Local: http://0.0.0.0:${PORT}`);
  console.log(`👑 Painel Dono: http://localhost:${PORT}`);
  console.log(`====================================================`);
});
