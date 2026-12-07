import { db } from '../db/db.js';

/**
 * Service Request Repository with Supabase PostgreSQL Persistence
 */
export class IServiceRequestRepository {
  async create(data) { throw new Error("Method 'create' must be implemented"); }
  async findById(id) { throw new Error("Method 'findById' must be implemented"); }
  async updateStatus(id, newStatus) { throw new Error("Method 'updateStatus' must be implemented"); }
}

export class PostgresServiceRequestRepository extends IServiceRequestRepository {
  constructor() {
    super();
    this.memoryFallback = new Map();
  }

  async ensureTable() {
    if (!db.pool) return;
    try {
      await db.pool.query(`
        CREATE TABLE IF NOT EXISTS service_requests (
          id VARCHAR(64) PRIMARY KEY,
          table_number INT DEFAULT 4,
          request_type VARCHAR(64) NOT NULL DEFAULT 'WAITER_CALL',
          details TEXT,
          status VARCHAR(32) NOT NULL DEFAULT 'SUBMITTED',
          assigned_staff VARCHAR(128) DEFAULT 'Ramu (Staff ID #12)',
          estimated_arrival VARCHAR(32) DEFAULT '2 mins',
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);
    } catch (e) {
      console.warn('[POSTGRES SERVICE REQUESTS TABLE WARN]:', e.message);
    }
  }

  async create(data) {
    const id = `REQ-${Math.floor(100 + Math.random() * 900)}`;
    const nowIso = new Date().toISOString();

    const record = {
      id,
      tableNumber: data.tableNumber || 4,
      requestType: data.requestType || 'WAITER_CALL',
      details: data.details || 'General assistance requested',
      status: 'SUBMITTED',
      assignedStaff: 'Ramu (Staff ID #12)',
      estimatedArrival: '2 mins',
      createdAt: nowIso,
      updatedAt: nowIso
    };

    this.memoryFallback.set(id, record);

    if (db.pool) {
      try {
        await this.ensureTable();
        const res = await db.pool.query(
          `INSERT INTO service_requests (id, table_number, request_type, details, status, assigned_staff, estimated_arrival, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           RETURNING *`,
          [
            id,
            record.tableNumber,
            record.requestType,
            record.details,
            record.status,
            record.assignedStaff,
            record.estimatedArrival,
            nowIso,
            nowIso
          ]
        );

        if (res.rows[0]) {
          const r = res.rows[0];
          const dbRecord = {
            id: r.id,
            tableNumber: r.table_number,
            requestType: r.request_type,
            details: r.details,
            status: r.status,
            assignedStaff: r.assigned_staff,
            estimatedArrival: r.estimated_arrival,
            createdAt: r.created_at,
            updatedAt: r.updated_at
          };
          this.memoryFallback.set(dbRecord.id, dbRecord);
          return dbRecord;
        }
      } catch (err) {
        console.warn('[POSTGRES CREATE SERVICE REQUEST WARN]:', err.message);
      }
    }

    return record;
  }

  async findById(id) {
    if (db.pool) {
      try {
        const res = await db.pool.query('SELECT * FROM service_requests WHERE id = $1', [id]);
        if (res.rows[0]) {
          const r = res.rows[0];
          return {
            id: r.id,
            tableNumber: r.table_number,
            requestType: r.request_type,
            details: r.details,
            status: r.status,
            assignedStaff: r.assigned_staff,
            estimatedArrival: r.estimated_arrival,
            createdAt: r.created_at,
            updatedAt: r.updated_at
          };
        }
      } catch (err) {
        console.warn('[POSTGRES FIND SERVICE REQUEST WARN]:', err.message);
      }
    }

    return this.memoryFallback.get(id) || null;
  }

  async updateStatus(id, newStatus) {
    const existing = await this.findById(id);
    if (!existing) return null;

    const allowedTransitions = {
      SUBMITTED: ['ACKNOWLEDGED', 'COMPLETED'],
      ACKNOWLEDGED: ['IN_PROGRESS', 'COMPLETED'],
      IN_PROGRESS: ['COMPLETED'],
      COMPLETED: []
    };

    if (!allowedTransitions[existing.status]?.includes(newStatus)) {
      throw new Error(`Invalid status transition from ${existing.status} to ${newStatus}`);
    }

    const nowIso = new Date().toISOString();
    existing.status = newStatus;
    existing.updatedAt = nowIso;

    this.memoryFallback.set(id, existing);

    if (db.pool) {
      try {
        await db.pool.query(
          'UPDATE service_requests SET status = $1, updated_at = $2 WHERE id = $3',
          [newStatus, nowIso, id]
        );
      } catch (err) {
        console.warn('[POSTGRES UPDATE SERVICE REQUEST STATUS WARN]:', err.message);
      }
    }

    return existing;
  }
}

export const serviceRequestRepository = new PostgresServiceRequestRepository();
