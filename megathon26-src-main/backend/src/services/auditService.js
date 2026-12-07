import { db } from '../db/db.js';

class AuditService {
  constructor() {
    this.auditLogsMemory = [];
  }

  async ensureTable() {
    if (!db.pool) return;
    try {
      await db.pool.query(`
        CREATE TABLE IF NOT EXISTS audit_logs (
            id VARCHAR(64) PRIMARY KEY,
            user_id VARCHAR(128) NOT NULL,
            action VARCHAR(128) NOT NULL,
            risk_level VARCHAR(32) NOT NULL,
            decision VARCHAR(32) NOT NULL,
            reason_code VARCHAR(64),
            correlation_id VARCHAR(128),
            metadata JSONB DEFAULT '{}'::jsonb,
            timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS idx_audit_user_time ON audit_logs(user_id, timestamp DESC);
      `);
    } catch (err) {
      console.warn('[AUDIT SERVICE TABLE WARN]:', err.message);
    }
  }

  /**
   * Records a security or action event in the audit trail
   */
  async logEvent({ userId = 'guest_user', action, riskLevel = 'LOW', decision = 'ALLOWED', reasonCode = 'POLICY_OK', correlationId = '', metadata = {} }) {
    await this.ensureTable();

    const logId = `audit_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();

    // Sanitize metadata to never record raw tokens or secrets
    const sanitizedMetadata = { ...metadata };
    delete sanitizedMetadata.token;
    delete sanitizedMetadata.password;
    delete sanitizedMetadata.apiKey;
    delete sanitizedMetadata.creditCard;

    const logItem = {
      id: logId,
      userId,
      action,
      riskLevel,
      decision,
      reasonCode,
      correlationId: correlationId || logId,
      metadata: sanitizedMetadata,
      timestamp: now
    };

    // Store in memory buffer
    this.auditLogsMemory.unshift(logItem);
    if (this.auditLogsMemory.length > 500) {
      this.auditLogsMemory.pop();
    }

    // Store in Postgres if available
    if (db.pool) {
      try {
        await db.pool.query(
          `INSERT INTO audit_logs (id, user_id, action, risk_level, decision, reason_code, correlation_id, metadata, timestamp)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())`,
          [logId, userId, action, riskLevel, decision, reasonCode, correlationId || logId, JSON.stringify(sanitizedMetadata)]
        );
      } catch (err) {
        console.warn('[AUDIT SERVICE LOG WARN]:', err.message);
      }
    }

    return logItem;
  }

  /**
   * Retrieves audit trail for a specific user
   */
  async getAuditLogs(userId = 'guest_user', limit = 50) {
    await this.ensureTable();

    if (db.pool) {
      try {
        const res = await db.pool.query(
          'SELECT * FROM audit_logs WHERE user_id = $1 ORDER BY timestamp DESC LIMIT $2',
          [userId, limit]
        );
        if (res.rows) {
          return res.rows.map(r => ({
            id: r.id,
            userId: r.user_id,
            action: r.action,
            riskLevel: r.risk_level,
            decision: r.decision,
            reasonCode: r.reason_code,
            correlationId: r.correlation_id,
            metadata: r.metadata,
            timestamp: r.timestamp
          }));
        }
      } catch (err) {
        console.warn('[AUDIT SERVICE GET WARN]:', err.message);
      }
    }

    return this.auditLogsMemory.filter(l => l.userId === userId).slice(0, limit);
  }
}

export const auditService = new AuditService();

