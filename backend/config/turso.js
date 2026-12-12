import { randomBytes } from 'node:crypto';
import { createClient } from '@libsql/client';

let tursoClient = null;
let tablesInitialized = false;

const TABLES = [
  'users',
  'addresses',
  'products',
  'categories',
  'collections',
  'carts',
  'wishlists',
  'orders',
  'payments',
  'coupons',
  'reviews',
  'store_settings',
  'inventory_movements',
  'newsletter_subscribers',
  'return_requests',
];

// Apply a production password rotation once, atomically, across cold starts.
async function recoverAdmin(client) {
  const hash = process.env.DULIA_ADMIN_HASH_V1;
  if (!hash || !/^\$2[aby]\$12\$[./A-Za-z0-9]{53}$/.test(hash)) return;
  const email = 'admin@duliatrendz.com';
  const id = randomBytes(12).toString('hex');
  const now = new Date().toISOString();
  const account = { _id: id, id, email, name: 'Dulia Administrator', role: 'admin',
    provider: 'local', authProvider: 'local', isActive: true, isVerified: true,
    password: hash, createdAt: now, updatedAt: now };
  const match = "lower(json_extract(data,'$.email')) IN ('admin@duliatrendz.com','admin@duliatrenz.com')";
  const pending = "NOT EXISTS (SELECT 1 FROM dulia_migrations WHERE name='admin_v1')";
  await client.batch([
    "CREATE TABLE IF NOT EXISTS dulia_migrations (name TEXT PRIMARY KEY)",
    { sql: `UPDATE users SET data=json_set(json_remove(data,'$.refreshToken','$.resetPasswordToken','$.resetPasswordExpire'),
          '$.password', ?, '$.updatedAt', ?), updatedAt=?
        WHERE ${pending} AND ${match} AND (SELECT count(*) FROM users WHERE ${match})=1
        AND json_extract(data,'$.role')='admin' AND coalesce(json_extract(data,'$.isActive'),1)=1
        AND coalesce(json_extract(data,'$.provider'),'local')='local'`,
      args: [hash, now, now] },
    { sql: `INSERT INTO users (id,data,createdAt,updatedAt)
        SELECT ?,?,?,? WHERE ${pending} AND NOT EXISTS (SELECT 1 FROM users WHERE ${match}
          OR json_extract(data,'$.role')='admin')
        AND NOT EXISTS (SELECT 1 FROM sqlite_master WHERE type='table' AND name='admins')`,
      args: [id, JSON.stringify(account), now, now] },
    "INSERT OR IGNORE INTO dulia_migrations(name) VALUES ('admin_v1')"
  ], 'write');
  // Report only the outcome. Never log account details or credentials.
  const result = await client.execute({
    sql: `SELECT count(*) AS verified FROM users WHERE ${match}
          AND json_extract(data,'$.role')='admin'
          AND coalesce(json_extract(data,'$.isActive'),1)=1
          AND json_extract(data,'$.password')=?`,
    args: [hash],
  });
  console.info('Admin rotation v1:', Number(result.rows[0].verified) === 1 ? 'verified' : 'skipped or superseded');
}

export const initTables = async (client) => {
  if (tablesInitialized) return;

  const stmts = TABLES.map((table) => `
    CREATE TABLE IF NOT EXISTS ${table} (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      createdAt TEXT,
      updatedAt TEXT
    )
  `);

  const indexes = [
    `CREATE INDEX IF NOT EXISTS idx_users_email ON users(json_extract(data, '$.email'))`,
    `CREATE INDEX IF NOT EXISTS idx_users_googleId ON users(json_extract(data, '$.googleId'))`,
    `CREATE INDEX IF NOT EXISTS idx_products_slug ON products(json_extract(data, '$.slug'))`,
    `CREATE INDEX IF NOT EXISTS idx_products_sku ON products(json_extract(data, '$.sku'))`,
    `CREATE INDEX IF NOT EXISTS idx_products_category ON products(json_extract(data, '$.category'))`,
    `CREATE INDEX IF NOT EXISTS idx_orders_orderNumber ON orders(json_extract(data, '$.orderNumber'))`,
    `CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(json_extract(data, '$.customer'))`,
    `CREATE INDEX IF NOT EXISTS idx_categories_slug ON categories(json_extract(data, '$.slug'))`,
    `CREATE INDEX IF NOT EXISTS idx_collections_slug ON collections(json_extract(data, '$.slug'))`,
    `CREATE INDEX IF NOT EXISTS idx_coupons_code ON coupons(json_extract(data, '$.code'))`,
    `CREATE INDEX IF NOT EXISTS idx_carts_user ON carts(json_extract(data, '$.user'))`,
    `CREATE INDEX IF NOT EXISTS idx_wishlists_user ON wishlists(json_extract(data, '$.user'))`,
  ];

  try {
    await client.batch([...stmts, ...indexes]);
  } catch (err) {
    // Fallback to sequential execution if batch has a syntax variant
    for (const s of stmts) {
      await client.execute(s).catch(() => {});
    }
    for (const idx of indexes) {
      await client.execute(idx).catch(() => {});
    }
  }

  await recoverAdmin(client);
  tablesInitialized = true;
};

export const connectTurso = async () => {
  if (tursoClient) return tursoClient;

  const url = process.env.TURSO_DATABASE_URL || 'file:dulia.db';
  const authToken = process.env.TURSO_AUTH_TOKEN || undefined;

  tursoClient = createClient({
    url,
    authToken,
  });

  await tursoClient.execute('SELECT 1');
  await initTables(tursoClient);
  console.log(`✓ Turso Database Connected (${url.startsWith('libsql://') ? 'Cloud Edge' : 'Local'})`);

  return tursoClient;
};

export const getTurso = () => {
  if (!tursoClient) {
    return connectTurso();
  }
  return tursoClient;
};

export const closeTurso = async () => {
  if (tursoClient) {
    tursoClient = null;
    tablesInitialized = false;
  }
};

export default { connectTurso, getTurso, closeTurso, initTables };
