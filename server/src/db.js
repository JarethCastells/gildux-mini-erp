import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import crypto from 'node:crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const dbPath = path.join(dataDir, 'gildux_erp.sqlite');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA busy_timeout = 5000;');
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, key] = String(stored || '').split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), Buffer.from(derived, 'hex'));
}

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS branches (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      address TEXT NOT NULL,
      phone TEXT NOT NULL,
      whatsapp TEXT NOT NULL DEFAULT '',
      hours TEXT NOT NULL,
      has_workshop INTEGER NOT NULL DEFAULT 0,
      receives_shipments INTEGER NOT NULL DEFAULT 0,
      manager_name TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      folio TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_email TEXT NOT NULL DEFAULT '',
      customer_instagram TEXT NOT NULL DEFAULT '',
      origin_branch_id TEXT NOT NULL,
      pickup_branch_id TEXT NOT NULL,
      due_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'abierto',
      priority TEXT NOT NULL DEFAULT 'normal',
      source TEXT NOT NULL DEFAULT 'mostrador',
      notes TEXT NOT NULL DEFAULT '',
      total_amount REAL NOT NULL DEFAULT 0,
      paid_amount REAL NOT NULL DEFAULT 0,
      last_activity_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      closed_at TEXT,
      FOREIGN KEY (origin_branch_id) REFERENCES branches(id),
      FOREIGN KEY (pickup_branch_id) REFERENCES branches(id)
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      category TEXT NOT NULL,
      item_name TEXT NOT NULL,
      brand TEXT NOT NULL DEFAULT '',
      service_type TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'recibido_sucursal',
      current_branch_id TEXT NOT NULL,
      price REAL NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      delivered_at TEXT,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (current_branch_id) REFERENCES branches(id)
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      channel TEXT NOT NULL DEFAULT 'general',
      from_branch_id TEXT NOT NULL,
      sender_name TEXT NOT NULL,
      order_folio TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (from_branch_id) REFERENCES branches(id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER,
      order_folio TEXT NOT NULL DEFAULT '',
      recipient_type TEXT NOT NULL DEFAULT 'cliente',
      recipient_name TEXT NOT NULL,
      channel TEXT NOT NULL,
      destination TEXT NOT NULL,
      template_key TEXT NOT NULL DEFAULT 'custom',
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'enviado',
      provider TEXT NOT NULL DEFAULT 'simulado',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS item_photos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL,
      order_id INTEGER NOT NULL,
      stage TEXT NOT NULL DEFAULT 'antes',
      data_url TEXT NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      uploaded_by_branch TEXT NOT NULL DEFAULT 'juriquilla',
      created_at TEXT NOT NULL,
      FOREIGN KEY (item_id) REFERENCES order_items(id) ON DELETE CASCADE,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      method TEXT NOT NULL DEFAULT 'tarjeta',
      reference TEXT NOT NULL DEFAULT '',
      received_branch_id TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (received_branch_id) REFERENCES branches(id)
    );

    CREATE TABLE IF NOT EXISTS shipments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER,
      order_folio TEXT NOT NULL DEFAULT '',
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL DEFAULT '',
      customer_instagram TEXT NOT NULL DEFAULT '',
      direction TEXT NOT NULL DEFAULT 'entrante',
      carrier TEXT NOT NULL DEFAULT 'DHL',
      tracking_number TEXT NOT NULL,
      origin_city TEXT NOT NULL DEFAULT '',
      destination_city TEXT NOT NULL DEFAULT 'Querétaro (Taller Juriquilla)',
      status TEXT NOT NULL DEFAULT 'guia_registrada',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      price REAL NOT NULL,
      stock INTEGER NOT NULL DEFAULT 10,
      min_stock INTEGER NOT NULL DEFAULT 4,
      description TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS product_sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      unit_price REAL NOT NULL,
      total_amount REAL NOT NULL,
      branch_id TEXT NOT NULL,
      order_folio TEXT NOT NULL DEFAULT '',
      customer_name TEXT NOT NULL DEFAULT 'Venta en Mostrador',
      payment_method TEXT NOT NULL DEFAULT 'tarjeta',
      created_at TEXT NOT NULL,
      FOREIGN KEY (product_id) REFERENCES products(id),
      FOREIGN KEY (branch_id) REFERENCES branches(id)
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_role TEXT NOT NULL DEFAULT 'administrador',
      actor_name TEXT NOT NULL DEFAULT 'Sistema GILDUX',
      branch_id TEXT NOT NULL DEFAULT 'juriquilla',
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_ref TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS appointments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      branch_id TEXT NOT NULL,
      date TEXT NOT NULL,
      time_slot TEXT NOT NULL DEFAULT '11:00',
      service_interest TEXT NOT NULL DEFAULT 'Valoración y recepción de piezas',
      status TEXT NOT NULL DEFAULT 'confirmada',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (branch_id) REFERENCES branches(id)
    );

    CREATE TABLE IF NOT EXISTS cash_closings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      branch_id TEXT NOT NULL,
      closing_date TEXT NOT NULL,
      expected_cash REAL NOT NULL DEFAULT 0,
      counted_cash REAL NOT NULL DEFAULT 0,
      difference REAL NOT NULL DEFAULT 0,
      card_total REAL NOT NULL DEFAULT 0,
      transfer_total REAL NOT NULL DEFAULT 0,
      grand_total REAL NOT NULL DEFAULT 0,
      closed_by TEXT NOT NULL DEFAULT 'Administrador GILDUX',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (branch_id) REFERENCES branches(id)
    );

    CREATE TABLE IF NOT EXISTS preloved_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      brand TEXT NOT NULL,
      category TEXT NOT NULL,
      condition_grade TEXT NOT NULL DEFAULT 'Excelente',
      price REAL NOT NULL,
      branch_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'disponible',
      authenticity_cert TEXT NOT NULL DEFAULT 'Verificado GILDUX',
      buyer_name TEXT NOT NULL DEFAULT '',
      payment_method TEXT NOT NULL DEFAULT '',
      sold_at TEXT,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (branch_id) REFERENCES branches(id)
    );

    CREATE TABLE IF NOT EXISTS transfer_bags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      from_branch_id TEXT NOT NULL,
      to_branch_id TEXT NOT NULL,
      courier_name TEXT NOT NULL DEFAULT 'Mensajero Interno GILDUX',
      status TEXT NOT NULL DEFAULT 'en_transito',
      item_ids_json TEXT NOT NULL DEFAULT '[]',
      items_count INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      received_at TEXT,
      FOREIGN KEY (from_branch_id) REFERENCES branches(id),
      FOREIGN KEY (to_branch_id) REFERENCES branches(id)
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'recepcion',
      branch_id TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      FOREIGN KEY (branch_id) REFERENCES branches(id)
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  const branchCount = db.prepare('SELECT COUNT(*) as count FROM branches').get().count;
  if (branchCount === 0) {
    seedInitialData();
  }

  // Safe migration: warranty tracking columns on order_items
  const itemCols = db.prepare('PRAGMA table_info(order_items)').all().map((c) => c.name);
  if (!itemCols.includes('warranty_count')) {
    db.exec('ALTER TABLE order_items ADD COLUMN warranty_count INTEGER NOT NULL DEFAULT 0');
  }
  if (!itemCols.includes('warranty_reason')) {
    db.exec("ALTER TABLE order_items ADD COLUMN warranty_reason TEXT NOT NULL DEFAULT ''");
  }
  if (!itemCols.includes('qc_checks_json')) {
    db.exec("ALTER TABLE order_items ADD COLUMN qc_checks_json TEXT NOT NULL DEFAULT '{}'");
  }

  // Seed default authenticated staff accounts for the 3 Querétaro branches
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
  if (userCount === 0) {
    const now = new Date().toISOString();
    const insUser = db.prepare(`
      INSERT INTO users (email, name, role, branch_id, password_hash, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    insUser.run('admin@gildux.mx', 'Dirección GILDUX', 'administrador', 'juriquilla', hashPassword('gildux2026'), now);
    insUser.run('taller@gildux.mx', 'Maestro Ricardo Salgado', 'taller', 'juriquilla', hashPassword('taller2026'), now);
    insUser.run('puente@gildux.mx', 'Fernanda Castillo', 'recepcion', 'plaza-el-puente', hashPassword('puente2026'), now);
    insUser.run('antea@gildux.mx', 'Mariana Domínguez', 'recepcion', 'antea', hashPassword('antea2026'), now);
  }

  // Backfill initial payments for existing seeded orders if payments table is empty
  const payCount = db.prepare('SELECT COUNT(*) as count FROM payments').get().count;
  if (payCount === 0) {
    const ordersWithPaid = db.prepare('SELECT id, paid_amount, origin_branch_id, created_at FROM orders WHERE paid_amount > 0').all();
    const insertPay = db.prepare(`
      INSERT INTO payments (order_id, amount, method, reference, received_branch_id, note, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const o of ordersWithPaid) {
      insertPay.run(o.id, o.paid_amount, 'tarjeta', 'ANT-INICIAL', o.origin_branch_id, 'Anticipo inicial al dejar pedido', o.created_at);
    }
  }

  // Seed sample nationwide shipments (all incoming parcels go to Taller Juriquilla per gildux.mx)
  const shipCount = db.prepare('SELECT COUNT(*) as count FROM shipments').get().count;
  if (shipCount === 0) {
    const now = new Date();
    const hrsAgo = (h) => new Date(now.getTime() - h * 3600 * 1000).toISOString();
    const order49 = db.prepare("SELECT id FROM orders WHERE folio = '0049'").get();
    const insertShip = db.prepare(`
      INSERT INTO shipments (
        order_id, order_folio, customer_name, customer_phone, customer_instagram,
        direction, carrier, tracking_number, origin_city, destination_city, status, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertShip.run(
      null,
      'NAC-01',
      'Mariana Elizondo',
      '525548901122',
      '@mariana.elizondo',
      'entrante',
      'DHL',
      'DHL-8849201945MX',
      'Ciudad de México (Polanco)',
      'Querétaro — Sucursal Juriquilla (Taller Central)',
      'en_camino_taller',
      'Envío nacional con nota interior (Nombre, Teléfono e Instagram). Bolso Chanel Classic Flap para hidratación y retoque.',
      hrsAgo(14),
      hrsAgo(6)
    );
    insertShip.run(
      order49?.id || null,
      order49 ? '0049' : 'NAC-02',
      'Patricio Garza',
      '528119204455',
      '@patricio_mty',
      'retorno',
      'Estafeta',
      'EST-7701928374MX',
      'Querétaro — Sucursal Juriquilla (Taller Central)',
      'Monterrey, N.L. (San Pedro Garza García)',
      'enviado_retorno',
      'Sneakers Golden Goose restaurados y empacados con cubrepolvo GILDUX. Guía compartida por WhatsApp.',
      hrsAgo(36),
      hrsAgo(3)
    );
  }

  // Seed Ledernov care products catalog (from gildux.mx/tienda/)
  const prodCount = db.prepare('SELECT COUNT(*) as count FROM products').get().count;
  if (prodCount === 0) {
    const insertProd = db.prepare(`
      INSERT INTO products (sku, name, category, price, stock, min_stock, description)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const ledernCatalog = [
      ['LED-CRN-01', 'Crema Renovadora Neutra', 'Cremas y Bálsamos', 200, 14, 4, 'Nutre y devuelve el brillo natural a pieles lisas de lujo.'],
      ['LED-BAL-02', 'Leather Protective Balm', 'Cremas y Bálsamos', 240, 9, 4, 'Bálsamo protector e hidratante para bolsos y chamarras de piel.'],
      ['LED-ECO-03', 'Renovador ECO para Gamuza', 'Gamuza y Nobuk', 250, 7, 4, 'Revive el color y protege ante, gamuza y nobuk sin siliconas.'],
      ['LED-SHS-04', 'Shampoo Limpiador para Sneakers', 'Limpiadores', 200, 18, 5, 'Fórmula suave para lavado profundo de tenis y medias suelas.'],
      ['LED-SHP-05', 'Shampoo Limpiador Piel y Sintético', 'Limpiadores', 200, 12, 4, 'Limpieza profunda segura para piel fina y materiales sintéticos.'],
      ['LED-JAB-06', 'Jabón Paste Soap', 'Limpiadores', 200, 8, 4, 'Jabón artesanal para desmanchado de calzado y marroquinería.'],
      ['LED-GEL-07', 'Gel Limpiador para Charol', 'Limpiadores', 200, 6, 3, 'Limpia y mantiene el acabado espejo en piezas de charol.'],
      ['LED-GRA-08', 'Grasa de Caballo', 'Cremas y Bálsamos', 190, 11, 4, 'Hidratación intensiva e impermeabilización para pieles gruesas.'],
      ['LED-AUT-09', 'Crema Autobrillante', 'Cremas y Bálsamos', 180, 10, 4, 'Brillo inmediato y protección diaria para calzado formal.'],
      ['LED-ESP-10', 'Esponja Lustradora', 'Accesorios y Cepillos', 100, 22, 6, 'Esponja portátil para lustrado rápido en piel lisa.'],
      ['LED-CEP-11', 'Cepillo de Crin de Caballo', 'Accesorios y Cepillos', 220, 5, 4, 'Cerdas naturales suaves para pulido sin rayar pieles delicadas.'],
      ['LED-CGN-12', 'Cepillo para Gamuza y Nobuk', 'Accesorios y Cepillos', 180, 3, 4, 'Cepillo especializado para levantar el pelo de ante y nobuk.']
    ];
    for (const p of ledernCatalog) {
      insertProd.run(...p);
    }

    const now = new Date();
    const hrsAgo = (h) => new Date(now.getTime() - h * 3600 * 1000).toISOString();
    const firstProd = db.prepare("SELECT id, name, price FROM products WHERE sku = 'LED-BAL-02'").get();
    const secondProd = db.prepare("SELECT id, name, price FROM products WHERE sku = 'LED-SHS-04'").get();
    const insertSale = db.prepare(`
      INSERT INTO product_sales (product_id, product_name, quantity, unit_price, total_amount, branch_id, order_folio, customer_name, payment_method, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    if (firstProd) {
      insertSale.run(firstProd.id, firstProd.name, 1, firstProd.price, firstProd.price, 'plaza-el-puente', '0047', 'Alejandro Mendoza', 'tarjeta', hrsAgo(19));
    }
    if (secondProd) {
      insertSale.run(secondProd.id, secondProd.name, 2, secondProd.price, secondProd.price * 2, 'juriquilla', '0046', 'Diego Morales', 'efectivo', hrsAgo(16));
    }
  }

  // Seed initial audit log entries
  const auditCount = db.prepare('SELECT COUNT(*) as count FROM audit_logs').get().count;
  if (auditCount === 0) {
    const now = new Date();
    const hrsAgo = (h) => new Date(now.getTime() - h * 3600 * 1000).toISOString();
    const insAudit = db.prepare(`
      INSERT INTO audit_logs (actor_role, actor_name, branch_id, action, entity_type, entity_ref, summary, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insAudit.run('recepcion', 'Fernanda Castillo', 'plaza-el-puente', 'entrega_parcial', 'pedido', '#0047', 'Entregó Zapatos Oxford Ferragamo a Alejandro Mendoza (ticket sigue abierto con 2 piezas pendientes).', hrsAgo(20));
    insAudit.run('taller', 'Maestro Ricardo Salgado', 'juriquilla', 'estatus_taller', 'pedido', '#0047', 'Chamarra de piel Massimo Dutti ingresada a cabina de retoque de color en Taller Central.', hrsAgo(4));
    insAudit.run('recepcion', 'Fernanda Castillo', 'plaza-el-puente', 'venta_pos', 'producto', 'LED-BAL-02', 'Vendió 1x Leather Protective Balm ($240) vinculado al pedido #0047.', hrsAgo(19));
    insAudit.run('administrador', 'Dirección GILDUX', 'juriquilla', 'guia_paqueteria', 'envio', 'EST-7701928374MX', 'Registró guía de retorno Estafeta para Patricio Garza hacia Monterrey, N.L.', hrsAgo(3));
  }

  // Seed sample branch appointments
  const apptCount = db.prepare('SELECT COUNT(*) as count FROM appointments').get().count;
  if (apptCount === 0) {
    const now = new Date();
    const dayStr = (d) => new Date(now.getTime() + d * 24 * 3600 * 1000).toISOString().slice(0, 10);
    const insAppt = db.prepare(`
      INSERT INTO appointments (customer_name, customer_phone, branch_id, date, time_slot, service_interest, status, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insAppt.run('Gabriela Navarro', '524423441900', 'plaza-el-puente', dayStr(1), '11:30', 'Restauración de bolso Gucci Marmont', 'confirmada', 'Cita agendada desde web para valoración de pintura en esquinas.', now.toISOString());
    insAppt.run('Eduardo Salinas', '524428110234', 'juriquilla', dayStr(2), '16:00', 'Limpieza de 3 pares de sneakers + chamarra', 'confirmada', 'Entrega directa en Taller Central Juriquilla.', now.toISOString());
  }

  // Seed GILDUX PreLoved luxury curated items (from gildux.mx FAQ)
  const preCount = db.prepare('SELECT COUNT(*) as count FROM preloved_items').get().count;
  if (preCount === 0) {
    const now = new Date().toISOString();
    const insPre = db.prepare(`
      INSERT INTO preloved_items (code, title, brand, category, condition_grade, price, branch_id, status, authenticity_cert, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'disponible', ?, ?, ?)
    `);
    insPre.run('PLV-001', 'Bolso Speedy 30 Monogram Canvas', 'Louis Vuitton', 'bolso', 'Excelente (9.5/10)', 18900, 'juriquilla', 'Certificado GILDUX #A-882', 'Restauración completa de vachetta e hidratación profesional en Taller Central.', now);
    insPre.run('PLV-002', 'Sneakers Ace Embroidered Bee (Talla 27 MX)', 'Gucci', 'calzado', 'Como Nuevo (9.8/10)', 8400, 'plaza-el-puente', 'Certificado GILDUX #A-891', 'Lavado profundo artesanal, suela impecable y cubrepolvo original.', now);
    insPre.run('PLV-003', 'Chamarra Biker Balfern Piel Cordero (M)', 'AllSaints', 'chamarra', 'Excelente (9.4/10)', 6200, 'antea', 'Certificado GILDUX #A-904', 'Nutrición completa con Leather Protective Balm Ledernov.', now);
    insPre.run('PLV-004', 'Cinturón Reversible Gancini Negro/Café', 'Salvatore Ferragamo', 'piel', 'Como Nuevo (9.7/10)', 4950, 'plaza-el-puente', 'Certificado GILDUX #A-910', 'Hebilla pulida a espejo y piel hidratada.', now);
  }
}

function seedInitialData() {
  const now = new Date();
  const hoursAgo = (h) => new Date(now.getTime() - h * 3600 * 1000).toISOString();
  const daysFromNow = (d) => {
    const dt = new Date(now.getTime() + d * 24 * 3600 * 1000);
    return dt.toISOString().slice(0, 10);
  };

  // 3 Sucursales en Querétaro (solo Juriquilla cuenta con Taller Central)
  const insertBranch = db.prepare(`
    INSERT INTO branches (id, code, name, short_name, address, phone, whatsapp, hours, has_workshop, receives_shipments, manager_name)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertBranch.run(
    'juriquilla',
    'QRO-JUR',
    'Sucursal Juriquilla — Taller Central',
    'Juriquilla (Taller)',
    'Shopping Center Juriquilla, Blvd. Universitario 540-Local 9, Jurica Acueducto, 76230 Juriquilla, Qro.',
    '+52 (442) 780 3878',
    '524427803878',
    'Lun–Vie 9:30–19:00 · Sáb 9:30–16:00',
    1,
    1,
    'Maestro Ricardo Salgado'
  );

  insertBranch.run(
    'plaza-el-puente',
    'QRO-PTE',
    'Sucursal Plaza El Puente',
    'Plaza El Puente',
    'Manufactura 1-Local 17, Quinta la Laborcilla, 76168 Santiago de Querétaro, Qro.',
    '+52 (442) 824 1763',
    '524428241763',
    'Lun–Vie 9:30–19:00 · Sáb 9:30–16:00',
    0,
    0,
    'Fernanda Castillo'
  );

  insertBranch.run(
    'antea',
    'QRO-ANT',
    'Sucursal Antea / Jurica',
    'Antea',
    'Paseo de la República 12401, Local B-14, Jurica, 76100 Santiago de Querétaro, Qro.',
    '+52 (442) 310 4420',
    '524423104420',
    'Lun–Vie 10:00–20:00 · Sáb 10:00–18:00',
    0,
    0,
    'Mariana Domínguez'
  );

  // Settings (OpenWA & Email config)
  const insertSetting = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)');
  const defaultSettings = {
    openwa_enabled: 'false',
    openwa_url: 'http://localhost:8002',
    openwa_api_key: '',
    openwa_session: 'gildux-qro-main',
    email_from: 'info@gildux.mx',
    stale_hours_threshold: '24',
    auto_alert_due_days: '1',
    brand_name: 'GILDUX Restoration Gallery'
  };
  for (const [k, v] of Object.entries(defaultSettings)) {
    insertSetting.run(k, v);
  }

  // Orders & Multi-item tickets
  const insertOrder = db.prepare(`
    INSERT INTO orders (
      folio, customer_name, customer_phone, customer_email, customer_instagram,
      origin_branch_id, pickup_branch_id, due_date, status, priority, source,
      notes, total_amount, paid_amount, last_activity_at, created_at, closed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertItem = db.prepare(`
    INSERT INTO order_items (
      order_id, category, item_name, brand, service_type, status,
      current_branch_id, price, notes, updated_at, delivered_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Ticket #0046 - Cerrado (ejemplo de ticket ya completado)
  const o46 = insertOrder.run(
    '0046',
    'Diego Morales',
    '524421982231',
    'diego.morales@ejemplo.mx',
    '@diegomorales_qro',
    'juriquilla',
    'juriquilla',
    daysFromNow(-2),
    'cerrado',
    'normal',
    'mostrador',
    'Cliente frecuente. Todo entregado conforme.',
    1450,
    1450,
    hoursAgo(18),
    hoursAgo(96),
    hoursAgo(18)
  ).lastInsertRowid;

  insertItem.run(o46, 'calzado', 'Sneakers Air Jordan 1 High', 'Nike', 'Lavado profundo y blanqueo de media suela', 'entregado', 'juriquilla', 550, 'Suela restaurada 100%', hoursAgo(18), hoursAgo(18));
  insertItem.run(o46, 'chamarra', 'Chamarra biker de piel negra', 'AllSaints', 'Limpieza, hidratación y retoque de color', 'entregado', 'juriquilla', 900, 'Hidratación con bálsamo Ledernov', hoursAgo(18), hoursAgo(18));

  // Ticket #0047 - Entrega Parcial (ejemplo exacto del usuario: chamarra, zapatos y camisa; ya recogió zapatos pero ticket sigue ABIERTO)
  const o47 = insertOrder.run(
    '0047',
    'Alejandro Mendoza',
    '524425119044',
    'alejandro.mendoza@ejemplo.mx',
    '@alemendoza',
    'plaza-el-puente',
    'plaza-el-puente',
    daysFromNow(1),
    'entrega_parcial',
    'vip',
    'mostrador',
    'Recogió los zapatos el día de ayer. Chamarra aún en taller Juriquilla; camisa ya lista en Plaza El Puente.',
    2180,
    1200,
    hoursAgo(4),
    hoursAgo(52),
    null
  ).lastInsertRowid;

  insertItem.run(o47, 'calzado', 'Zapatos Oxford de piel café', 'Salvatore Ferragamo', 'Lustrado artesanal y cambio de tapas', 'entregado', 'plaza-el-puente', 680, 'Entregado al cliente el día 1', hoursAgo(20), hoursAgo(20));
  insertItem.run(o47, 'chamarra', 'Chamarra de piel napa negra', 'Massimo Dutti', 'Restauración de manga y pintura localizada', 'en_taller', 'juriquilla', 1150, 'En cabina de retoque de color en Taller Juriquilla', hoursAgo(4), null);
  insertItem.run(o47, 'prenda', 'Camisa de lino blanca', 'Hugo Boss', 'Desmanchado fino y planchado artesanal', 'listo_entrega', 'plaza-el-puente', 350, 'Lista en sucursal Plaza El Puente', hoursAgo(6), null);

  // Ticket #0048 - Sin atender (>30 horas sin moverse de sucursal recepción -> dispara alerta automática)
  const o48 = insertOrder.run(
    '0048',
    'Sofía Ramírez',
    '524427043312',
    'sofia.ramirez@ejemplo.mx',
    '@sofiaramirez.mx',
    'antea',
    'antea',
    daysFromNow(0),
    'abierto',
    'urgente',
    'mostrador',
    'Requiere envío urgente a Taller Juriquilla para hidratación y pintura en asas.',
    2400,
    1000,
    hoursAgo(32),
    hoursAgo(32),
    null
  ).lastInsertRowid;

  insertItem.run(o48, 'bolso', 'Bolso Neverfull MM Damier', 'Louis Vuitton', 'Restauración de asas, ribetes y limpieza interior', 'recibido_sucursal', 'antea', 1850, 'Pendiente de recolección para traslado a Taller Juriquilla', hoursAgo(32), null);
  insertItem.run(o48, 'piel', 'Cartera Zippy de piel', 'Louis Vuitton', 'Limpieza e hidratación de piel', 'recibido_sucursal', 'antea', 550, 'Dejada junto con el bolso', hoursAgo(32), null);

  // Ticket #0049 - En Taller, fecha de entrega vencida ayer (dispara alerta de retraso -> pedir más tiempo o terminar)
  const o49 = insertOrder.run(
    '0049',
    'Carlos Vega',
    '524423889120',
    'carlos.vega@ejemplo.mx',
    '@cvega_qro',
    'plaza-el-puente',
    'plaza-el-puente',
    daysFromNow(-1),
    'abierto',
    'urgente',
    'web',
    'Pedido ingresado desde portal web y dejado en Plaza El Puente. Requiere segunda mano de pintura.',
    1620,
    800,
    hoursAgo(28),
    hoursAgo(74),
    null
  ).lastInsertRowid;

  insertItem.run(o49, 'calzado', 'Sneakers Triple S Blancos', 'Balenciaga', 'Lavado profundo + restauración de puntera', 'en_taller', 'juriquilla', 980, 'Secado especial en proceso', hoursAgo(28), null);
  insertItem.run(o49, 'piel', 'Cinturón reversible H', 'Hermès', 'Hidratación de piel y pulido de hebilla', 'listo_taller', 'juriquilla', 640, 'Terminado en taller, esperando ruta a Plaza El Puente', hoursAgo(12), null);

  // Ticket #0050 - Listo para entrega en Plaza El Puente (para probar notificación "Tu pedido ya está listo")
  const o50 = insertOrder.run(
    '0050',
    'Valeria Torres',
    '524426221890',
    'valeria.torres@ejemplo.mx',
    '@valeriatorres',
    'plaza-el-puente',
    'plaza-el-puente',
    daysFromNow(2),
    'abierto',
    'normal',
    'mostrador',
    'Avisar por WhatsApp en cuanto esté disponible para recolección.',
    1950,
    1950,
    hoursAgo(3),
    hoursAgo(48),
    null
  ).lastInsertRowid;

  insertItem.run(o50, 'calzado', 'Botines de gamuza camel', 'Prada', 'Texturizado de gamuza y protección impermeable', 'listo_entrega', 'plaza-el-puente', 850, 'Empacado con cubrepolvo Gildux', hoursAgo(3), null);
  insertItem.run(o50, 'bolso', 'Bolsa tote de piel negra', 'Michael Kors', 'Limpieza general y retoque de esquinas', 'listo_entrega', 'plaza-el-puente', 1100, 'Control de calidad aprobado', hoursAgo(3), null);

  // Ticket #0051 - En tránsito de Antea hacia Taller Central Juriquilla
  const o51 = insertOrder.run(
    '0051',
    'Roberto Gutiérrez',
    '524429150411',
    'roberto.gtz@ejemplo.mx',
    '@rob_gtz',
    'antea',
    'antea',
    daysFromNow(4),
    'abierto',
    'normal',
    'web',
    'Solicitado en web. Entregado en Sucursal Antea esta mañana.',
    1320,
    500,
    hoursAgo(2),
    hoursAgo(5),
    null
  ).lastInsertRowid;

  insertItem.run(o51, 'chamarra', 'Chamarra de ante tabaco', 'Zara Studio', 'Limpieza en seco artesanal y revividor de ante', 'en_transito_taller', 'antea', 820, 'En valija de traslado 14:00 hrs hacia Juriquilla', hoursAgo(2), null);
  insertItem.run(o51, 'calzado', 'Mocasines de ante azul', 'Tod’s', 'Limpieza y cepillado de nobuk', 'en_transito_taller', 'antea', 500, 'En valija de traslado 14:00 hrs hacia Juriquilla', hoursAgo(2), null);

  // Chat interno inicial entre sucursales
  const insertChat = db.prepare(`
    INSERT INTO chat_messages (channel, from_branch_id, sender_name, order_folio, message, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  insertChat.run('general', 'plaza-el-puente', 'Fernanda Castillo', '0047', 'Hola taller! El cliente Alejandro ya recogió sus zapatos Ferragamo del pedido #0047. ¿Cómo va la chamarra Massimo Dutti?', hoursAgo(5));
  insertChat.run('general', 'juriquilla', 'Maestro Ricardo Salgado', '0047', 'Recibido Fernanda. La chamarra del #0047 está en cabina de retoque, sale mañana en la ruta de las 11:00 a Plaza El Puente.', hoursAgo(4));
  insertChat.run('general', 'antea', 'Mariana Domínguez', '0048', 'Equipo Juriquilla, tenemos el bolso Louis Vuitton del #0048 listo para que pase el mensajero hoy sin falta.', hoursAgo(2));

  // Notificaciones de ejemplo
  const insertNotif = db.prepare(`
    INSERT INTO notifications (order_id, order_folio, recipient_type, recipient_name, channel, destination, template_key, message, status, provider, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertNotif.run(
    o47,
    '0047',
    'cliente',
    'Alejandro Mendoza',
    'whatsapp',
    '524425119044',
    'entrega_parcial',
    'Hola Alejandro, registramos la entrega parcial de tus Zapatos Oxford Ferragamo (Pedido #0047). Tu ticket permanece abierto mientras finalizamos tu chamarra en Taller Central. ¡Gracias por tu preferencia en GILDUX!',
    'enviado',
    'openwa_ready',
    hoursAgo(20)
  );

  insertNotif.run(
    o46,
    '0046',
    'cliente',
    'Diego Morales',
    'email',
    'diego.morales@ejemplo.mx',
    'gracias_preferencia',
    'Estimado Diego, tu pedido #0046 ha sido entregado por completo y cerrado. Gracias por confiar tus piezas a GILDUX Restoration Gallery.',
    'enviado',
    'email_log',
    hoursAgo(18)
  );
}

export function recalcOrderStatus(orderId) {
  const items = db.prepare('SELECT status FROM order_items WHERE order_id = ?').all(orderId);
  if (items.length === 0) return 'abierto';

  const deliveredCount = items.filter((i) => i.status === 'entregado').length;
  let newStatus = 'abierto';
  let closedAt = null;

  if (deliveredCount === items.length) {
    newStatus = 'cerrado';
    closedAt = new Date().toISOString();
  } else if (deliveredCount > 0) {
    newStatus = 'entrega_parcial';
  }

  db.prepare(`
    UPDATE orders
    SET status = ?, last_activity_at = ?, closed_at = COALESCE(?, closed_at)
    WHERE id = ?
  `).run(newStatus, new Date().toISOString(), closedAt, orderId);

  if (newStatus !== 'cerrado') {
    db.prepare('UPDATE orders SET closed_at = NULL WHERE id = ?').run(orderId);
  }

  return newStatus;
}

export function getNextFolio() {
  const row = db.prepare('SELECT folio FROM orders ORDER BY id DESC LIMIT 1').get();
  if (!row) return '0001';
  const num = parseInt(row.folio, 10);
  if (Number.isNaN(num)) return String(Date.now()).slice(-4);
  return String(num + 1).padStart(4, '0');
}
