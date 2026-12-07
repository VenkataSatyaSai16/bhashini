import { db } from '../db/db.js';

/**
 * Order Repository Interface with Supabase PostgreSQL Persistence
 */
export class IOrderRepository {
  async save(orderData, idempotencyKey) { throw new Error("Method 'save' must be implemented"); }
  async findById(id) { throw new Error("Method 'findById' must be implemented"); }
}

export class PostgresOrderRepository extends IOrderRepository {
  constructor() {
    super();
    this.memoryFallback = new Map();
    this.idempotencyFallback = new Map();
  }

  async ensureTable() {
    if (!db.pool) return;
    try {
      await db.pool.query(`
        CREATE TABLE IF NOT EXISTS orders (
          id VARCHAR(64) PRIMARY KEY,
          table_number INT DEFAULT 4,
          items JSONB NOT NULL DEFAULT '[]'::jsonb,
          totals JSONB NOT NULL DEFAULT '{}'::jsonb,
          status VARCHAR(32) NOT NULL DEFAULT 'CONFIRMED_PREPARING',
          idempotency_key VARCHAR(128) UNIQUE,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);
    } catch (e) {
      console.warn('[POSTGRES ORDERS TABLE WARN]:', e.message);
    }
  }

  async save(orderData, idempotencyKey = null) {
    if (idempotencyKey && this.idempotencyFallback.has(idempotencyKey)) {
      return this.idempotencyFallback.get(idempotencyKey);
    }

    const id = `DRISHTI-ORD-${Math.floor(1000 + Math.random() * 9000)}`;
    const nowIso = new Date().toISOString();

    const record = {
      id,
      ...orderData,
      status: 'CONFIRMED_PREPARING',
      createdAt: nowIso,
      updatedAt: nowIso
    };

    this.memoryFallback.set(id, record);
    if (idempotencyKey) {
      this.idempotencyFallback.set(idempotencyKey, record);
    }

    if (db.pool) {
      try {
        await this.ensureTable();
        const res = await db.pool.query(
          `INSERT INTO orders (id, table_number, items, totals, status, idempotency_key, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (idempotency_key) DO UPDATE SET updated_at = EXCLUDED.updated_at
           RETURNING *`,
          [
            id,
            orderData.tableNumber || 4,
            JSON.stringify(orderData.items || []),
            JSON.stringify(orderData.totals || {}),
            'CONFIRMED_PREPARING',
            idempotencyKey,
            nowIso,
            nowIso
          ]
        );

        if (res.rows[0]) {
          const r = res.rows[0];
          const dbRecord = {
            id: r.id,
            tableNumber: r.table_number,
            items: typeof r.items === 'string' ? JSON.parse(r.items) : r.items,
            totals: typeof r.totals === 'string' ? JSON.parse(r.totals) : r.totals,
            status: r.status,
            createdAt: r.created_at,
            updatedAt: r.updated_at
          };
          this.memoryFallback.set(dbRecord.id, dbRecord);
          return dbRecord;
        }
      } catch (err) {
        console.warn('[POSTGRES SAVE ORDER WARN]:', err.message);
      }
    }

    return record;
  }

  async findById(id) {
    if (db.pool) {
      try {
        const res = await db.pool.query('SELECT * FROM orders WHERE id = $1', [id]);
        if (res.rows[0]) {
          const r = res.rows[0];
          return {
            id: r.id,
            tableNumber: r.table_number,
            items: typeof r.items === 'string' ? JSON.parse(r.items) : r.items,
            totals: typeof r.totals === 'string' ? JSON.parse(r.totals) : r.totals,
            status: r.status,
            createdAt: r.created_at,
            updatedAt: r.updated_at
          };
        }
      } catch (err) {
        console.warn('[POSTGRES FIND ORDER WARN]:', err.message);
      }
    }

    return this.memoryFallback.get(id) || null;
  }
}

export const orderRepository = new PostgresOrderRepository();
