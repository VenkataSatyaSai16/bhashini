import { db } from '../db/db.js';

export class IUserPreferenceRepository {
  async getPreferences(userId) { throw new Error("Method 'getPreferences' must be implemented"); }
  async updatePreferences(userId, data) { throw new Error("Method 'updatePreferences' must be implemented"); }
  async clearPreferences(userId) { throw new Error("Method 'clearPreferences' must be implemented"); }
  async deletePreferences(userId) { throw new Error("Method 'deletePreferences' must be implemented"); }
}

export class PostgresUserPreferenceRepository extends IUserPreferenceRepository {
  constructor() {
    super();
    this.memoryFallback = new Map();
  }

  async ensureTable() {
    if (!db.pool) return;
    try {
      await db.pool.query(`
        CREATE TABLE IF NOT EXISTS user_preferences (
          user_id VARCHAR(128) PRIMARY KEY,
          consent_given BOOLEAN NOT NULL DEFAULT FALSE,
          preferences JSONB DEFAULT '{}'::jsonb,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);
    } catch (e) {
      console.warn('[POSTGRES USER PREFERENCES TABLE WARN]:', e.message);
    }
  }

  async getPreferences(userId) {
    if (!userId) return null;

    if (db.pool) {
      try {
        await this.ensureTable();
        const res = await db.pool.query('SELECT * FROM user_preferences WHERE user_id = $1', [userId]);
        if (res.rows[0]) {
          const r = res.rows[0];
          if (!r.consent_given) return null;
          return {
            userId: r.user_id,
            consentGiven: Boolean(r.consent_given),
            preferences: typeof r.preferences === 'string' ? JSON.parse(r.preferences) : (r.preferences || {}),
            updatedAt: r.updated_at
          };
        }
      } catch (err) {
        console.warn('[POSTGRES GET PREFERENCES WARN]:', err.message);
      }
    }

    const record = this.memoryFallback.get(userId);
    if (!record || !record.consentGiven) return null;
    return record;
  }

  async updatePreferences(userId, { consentGiven = true, preferences = {} }) {
    if (!userId) throw new Error("userId is required to update preferences");

    const existing = (await this.getPreferences(userId)) || { preferences: {} };
    const nowIso = new Date().toISOString();

    const updatedRecord = {
      userId,
      consentGiven: Boolean(consentGiven),
      preferences: consentGiven ? { ...(existing.preferences || {}), ...preferences } : {},
      updatedAt: nowIso
    };

    this.memoryFallback.set(userId, updatedRecord);

    if (db.pool) {
      try {
        await this.ensureTable();
        await db.pool.query(
          `INSERT INTO user_preferences (user_id, consent_given, preferences, updated_at)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (user_id) DO UPDATE SET
             consent_given = EXCLUDED.consent_given,
             preferences = EXCLUDED.preferences,
             updated_at = EXCLUDED.updated_at`,
          [
            userId,
            updatedRecord.consentGiven,
            JSON.stringify(updatedRecord.preferences),
            nowIso
          ]
        );
      } catch (err) {
        console.warn('[POSTGRES UPDATE PREFERENCES WARN]:', err.message);
      }
    }

    return updatedRecord;
  }

  async clearPreferences(userId) {
    if (!userId) return false;
    this.memoryFallback.delete(userId);

    if (db.pool) {
      try {
        await db.pool.query("UPDATE user_preferences SET preferences = '{}'::jsonb WHERE user_id = $1", [userId]);
        return true;
      } catch (err) {
        console.warn('[POSTGRES CLEAR PREFERENCES WARN]:', err.message);
      }
    }
    return true;
  }

  async deletePreferences(userId) {
    if (!userId) return false;
    this.memoryFallback.delete(userId);

    if (db.pool) {
      try {
        const res = await db.pool.query('DELETE FROM user_preferences WHERE user_id = $1', [userId]);
        return (res.rowCount || 0) > 0;
      } catch (err) {
        console.warn('[POSTGRES DELETE PREFERENCES WARN]:', err.message);
      }
    }
    return true;
  }

  async clear() {
    this.memoryFallback.clear();
  }
}

export { PostgresUserPreferenceRepository as InMemoryUserPreferenceRepository };
export const userPreferenceRepository = new PostgresUserPreferenceRepository();

