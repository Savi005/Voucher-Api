import Database from "better-sqlite3";

const db = new Database("database.sqlite");

db.exec(`
    CREATE TABLE IF NOT EXISTS vouchers(
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    totalQty INTEGER NOT NULL,
    availableQty INTEGER NOT NULL,
    createdAt TEXT NOT NULL
    )`
);
db.exec(`
  CREATE TABLE IF NOT EXISTS claims (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    voucherId TEXT NOT NULL,
    qty INTEGER NOT NULL,
    status TEXT NOT NULL,
    expiresAt TEXT,
    createdAt TEXT NOT NULL,
    updatedAt TEXT NOT NULL
  );
`);
db.exec(`
  CREATE TABLE IF NOT EXISTS idempotency (
    key TEXT PRIMARY KEY,
    method TEXT NOT NULL,
    path TEXT NOT NULL,
    requestHash TEXT NOT NULL,
    statusCode INTEGER NOT NULL,
    responseBody TEXT NOT NULL,
    createdAt TEXT NOT NULL
  );
`);



export default db;

const count = db
    .prepare("SELECT COUNT(*) as count FROM vouchers")
    .get() as { count: number };

if (count.count === 0) {
    const now = new Date().toDateString();
    const insert = db.prepare(`
    INSERT INTO vouchers (id, title, totalQty, availableQty, createdAt)
    VALUES (?, ?, ?, ?, ?)
  `);
    insert.run("voucher_1", "10% OFF", 5, 5, now);
    insert.run("voucher_2", "20% OFF", 2, 2, now);
    insert.run("voucher_3", "Free Shipping", 10, 10, now);
}
