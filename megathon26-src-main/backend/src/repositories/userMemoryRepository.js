import { db } from '../db/db.js';

export class IUserMemoryRepository {
  async getMemories({ userId, domain, status, key }) { throw new Error("Method 'getMemories' must be implemented"); }
  async saveMemory(memoryData) { throw new Error("Method 'saveMemory' must be implemented"); }
  async updateMemory(memoryData) { throw new Error("Method 'updateMemory' must be implemented"); }
  async deleteMemory({ id, userId }) { throw new Error("Method 'deleteMemory' must be implemented"); }
  async clearMemories({ userId, domain }) { throw new Error("Method 'clearMemories' must be implemented"); }
  async getPersonalizationStatus(userId) { throw new Error("Method 'getPersonalizationStatus' must be implemented"); }
  async setPersonalizationStatus(userId, enabled) { throw new Error("Method 'setPersonalizationStatus' must be implemented"); }
}

export class PostgresUserMemoryRepository extends IUserMemoryRepository {
  constructor() {
    super();
    this.memoryFallback = new Map(); // key: `userId:id` -> memoryObj
    this.personalizationStatusFallback = new Map(); // key: userId -> boolean
  }

  async ensureTable() {
    if (!db.pool) return;
    try {
      await db.pool.query(`
        CREATE TABLE IF NOT EXISTS user_memories (
            id VARCHAR(64) PRIMARY KEY,
            user_id VARCHAR(128) NOT NULL,
            domain VARCHAR(64) NOT NULL DEFAULT 'general',
            key VARCHAR(128) NOT NULL,
            value JSONB NOT NULL DEFAULT '{}'::jsonb,
            source VARCHAR(32) NOT NULL DEFAULT 'EXPLICIT_USER',
            confidence NUMERIC(3,2) DEFAULT 1.0,
            status VARCHAR(32) NOT NULL DEFAULT 'CONFIRMED',
            provenance TEXT,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
            expires_at TIMESTAMP WITH TIME ZONE,
            CONSTRAINT unique_user_domain_key UNIQUE (user_id, domain, key)
        );
        CREATE INDEX IF NOT EXISTS idx_user_memories_lookup ON user_memories(user_id, domain, status);
        CREATE INDEX IF NOT EXISTS idx_user_memories_key ON user_memories(user_id, key);
      `);
    } catch (e) {
      console.warn('[POSTGRES USER MEMORIES TABLE WARN]:', e.message);
    }
  }

  async getMemories({ userId, domain, status, key }) {
    if (!userId) return [];
    await this.ensureTable();

    if (db.pool) {
      try {
        let query = 'SELECT * FROM user_memories WHERE user_id = $1';
        const params = [userId];

        if (domain && domain !== 'all') {
          params.push(domain);
          query += ` AND domain = $${params.length}`;
        }
        if (status) {
          params.push(status);
          query += ` AND status = $${params.length}`;
        }
        if (key) {
          params.push(key);
          query += ` AND key = $${params.length}`;
        }

        query += ' ORDER BY updated_at DESC';

        const res = await db.pool.query(query, params);
        if (res.rows) {
          return res.rows.map(r => ({
            id: r.id,
            userId: r.user_id,
            domain: r.domain,
            key: r.key,
            value: r.value,
            source: r.source,
            confidence: parseFloat(r.confidence || 1.0),
            status: r.status,
            provenance: r.provenance,
            createdAt: r.created_at,
            updatedAt: r.updated_at,
            expiresAt: r.expires_at
          }));
        }
      } catch (err) {
        console.warn('[POSTGRES GET MEMORIES WARN]:', err.message);
      }
    }

    // In-memory fallback
    const results = [];
    for (const item of this.memoryFallback.values()) {
      if (item.userId !== userId) continue;
      if (domain && domain !== 'all' && item.domain !== domain) continue;
      if (status && item.status !== status) continue;
      if (key && item.key !== key) continue;
      results.push({ ...item });
    }
    return results.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  }

  async saveMemory({ id, userId, domain = 'general', key, value, source = 'EXPLICIT_USER', confidence = 1.0, status = 'CONFIRMED', provenance = '', expiresAt = null }) {
    if (!userId || !key) return null;
    await this.ensureTable();

    const memId = id || `mem_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();

    const memoryObj = {
      id: memId,
      userId,
      domain,
      key,
      value: typeof value === 'object' ? value : { data: value },
      source,
      confidence,
      status,
      provenance,
      createdAt: now,
      updatedAt: now,
      expiresAt
    };

    if (db.pool) {
      try {
        const query = `
          INSERT INTO user_memories (id, user_id, domain, key, value, source, confidence, status, provenance, created_at, updated_at, expires_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW(), $10)
          ON CONFLICT (user_id, domain, key) DO UPDATE SET
            value = EXCLUDED.value,
            source = EXCLUDED.source,
            confidence = EXCLUDED.confidence,
            status = EXCLUDED.status,
            provenance = EXCLUDED.provenance,
            updated_at = NOW(),
            expires_at = EXCLUDED.expires_at
          RETURNING *;
        `;
        const params = [
          memId,
          userId,
          domain,
          key,
          JSON.stringify(memoryObj.value),
          source,
          confidence,
          status,
          provenance,
          expiresAt
        ];
        const res = await db.pool.query(query, params);
        if (res.rows && res.rows[0]) {
          const r = res.rows[0];
          const savedObj = {
            id: r.id,
            userId: r.user_id,
            domain: r.domain,
            key: r.key,
            value: r.value,
            source: r.source,
            confidence: parseFloat(r.confidence || 1.0),
            status: r.status,
            provenance: r.provenance,
            createdAt: r.created_at,
            updatedAt: r.updated_at,
            expiresAt: r.expires_at
          };
          this.memoryFallback.set(`${userId}:${savedObj.id}`, savedObj);
          return savedObj;
        }
      } catch (err) {
        console.warn('[POSTGRES SAVE MEMORY WARN]:', err.message);
      }
    }

    // In-memory fallback upsert by user_id + domain + key
    let existingKey = null;
    for (const [fk, item] of this.memoryFallback.entries()) {
      if (item.userId === userId && item.domain === domain && item.key === key) {
        existingKey = fk;
        memoryObj.id = item.id;
        break;
      }
    }
    const storeKey = existingKey || `${userId}:${memId}`;
    this.memoryFallback.set(storeKey, memoryObj);
    return memoryObj;
  }

  async updateMemory({ id, userId, value, status, confidence, provenance }) {
    if (!id || !userId) return null;
    await this.ensureTable();

    if (db.pool) {
      try {
        const updates = [];
        const params = [id, userId];

        if (value !== undefined) {
          params.push(JSON.stringify(typeof value === 'object' ? value : { data: value }));
          updates.push(`value = $${params.length}`);
        }
        if (status !== undefined) {
          params.push(status);
          updates.push(`status = $${params.length}`);
        }
        if (confidence !== undefined) {
          params.push(confidence);
          updates.push(`confidence = $${params.length}`);
        }
        if (provenance !== undefined) {
          params.push(provenance);
          updates.push(`provenance = $${params.length}`);
        }

        if (updates.length > 0) {
          updates.push('updated_at = NOW()');
          const query = `UPDATE user_memories SET ${updates.join(', ')} WHERE id = $1 AND user_id = $2 RETURNING *`;
          const res = await db.pool.query(query, params);
          if (res.rows && res.rows[0]) {
            const r = res.rows[0];
            const updated = {
              id: r.id,
              userId: r.user_id,
              domain: r.domain,
              key: r.key,
              value: r.value,
              source: r.source,
              confidence: parseFloat(r.confidence || 1.0),
              status: r.status,
              provenance: r.provenance,
              createdAt: r.created_at,
              updatedAt: r.updated_at,
              expiresAt: r.expires_at
            };
            this.memoryFallback.set(`${userId}:${id}`, updated);
            return updated;
          }
        }
      } catch (err) {
        console.warn('[POSTGRES UPDATE MEMORY WARN]:', err.message);
      }
    }

    const item = this.memoryFallback.get(`${userId}:${id}`);
    if (!item) return null;

    if (value !== undefined) item.value = typeof value === 'object' ? value : { data: value };
    if (status !== undefined) item.status = status;
    if (confidence !== undefined) item.confidence = confidence;
    if (provenance !== undefined) item.provenance = provenance;
    item.updatedAt = new Date().toISOString();

    this.memoryFallback.set(`${userId}:${id}`, item);
    return item;
  }

  async deleteMemory({ id, userId }) {
    if (!id || !userId) return false;
    await this.ensureTable();

    this.memoryFallback.delete(`${userId}:${id}`);

    if (db.pool) {
      try {
        const res = await db.pool.query('DELETE FROM user_memories WHERE id = $1 AND user_id = $2', [id, userId]);
        return (res.rowCount || 0) > 0;
      } catch (err) {
        console.warn('[POSTGRES DELETE MEMORY WARN]:', err.message);
      }
    }
    return true;
  }

  async clearMemories({ userId, domain }) {
    if (!userId) return false;
    await this.ensureTable();

    for (const [fk, item] of Array.from(this.memoryFallback.entries())) {
      if (item.userId === userId) {
        if (!domain || domain === 'all' || item.domain === domain) {
          this.memoryFallback.delete(fk);
        }
      }
    }

    if (db.pool) {
      try {
        let query = 'DELETE FROM user_memories WHERE user_id = $1';
        const params = [userId];
        if (domain && domain !== 'all') {
          query += ' AND domain = $2';
          params.push(domain);
        }
        await db.pool.query(query, params);
        return true;
      } catch (err) {
        console.warn('[POSTGRES CLEAR MEMORIES WARN]:', err.message);
      }
    }
    return true;
  }

  async getPersonalizationStatus(userId) {
    if (!userId) return true;
    if (this.personalizationStatusFallback.has(userId)) {
      return this.personalizationStatusFallback.get(userId);
    }
    return true;
  }

  async setPersonalizationStatus(userId, enabled) {
    if (!userId) return false;
    const isEnabled = Boolean(enabled);
    this.personalizationStatusFallback.set(userId, isEnabled);
    return isEnabled;
  }
}

export const userMemoryRepository = new PostgresUserMemoryRepository();

