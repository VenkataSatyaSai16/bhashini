import pkg from 'pg';
const { Pool } = pkg;
import dns from 'dns';
import { config } from '../config/env.js';

// Enable IPv6 dual-stack resolution for Supabase direct connections
if (dns.setDefaultResultOrder) {
  dns.setDefaultResultOrder('ipv6first');
}

class Database {
  constructor() {
    this.databaseUrl = config.databaseUrl;
    this.pool = null;

    if (this.databaseUrl) {
      const isRemoteOrSupabase = 
        this.databaseUrl.includes('supabase') || 
        this.databaseUrl.includes('sslmode=require') || 
        process.env.PGSSLMODE === 'require' ||
        (!this.databaseUrl.includes('localhost') && !this.databaseUrl.includes('127.0.0.1'));

      const poolConfig = {
        connectionString: this.databaseUrl,
        connectionTimeoutMillis: 10000
      };

      if (isRemoteOrSupabase) {
        poolConfig.ssl = { rejectUnauthorized: false };
      }

      this.pool = new Pool(poolConfig);

      this.pool.on('error', (err) => {
        console.error('[POSTGRESQL POOL ERROR]:', err.message);
      });
    }
  }

  /**
   * Safe Health Check: Executes SELECT 1 ping query against PostgreSQL
   */
  async checkConnection() {
    if (!this.pool) {
      return {
        status: 'DOWN',
        isConfigured: false,
        message: 'DATABASE_URL environment variable is not configured.'
      };
    }

    const start = Date.now();
    try {
      const client = await this.pool.connect();
      try {
        const res = await client.query('SELECT 1 as ping, NOW() as now, current_database() as db_name');
        const latencyMs = Date.now() - start;
        return {
          status: 'UP',
          isConfigured: true,
          ping: res.rows[0]?.ping === 1,
          latencyMs,
          databaseName: res.rows[0]?.db_name || 'postgres',
          timestamp: res.rows[0]?.now
        };
      } finally {
        client.release();
      }
    } catch (err) {
      return {
        status: 'DOWN',
        isConfigured: true,
        error: 'CONNECTION_FAILED',
        message: err.message
      };
    }
  }

  /**
   * Verifies an isolated temporary write followed by a read (Persists & Cleans up)
   */
  async verifyReadWrite() {
    if (!this.pool) {
      return {
        success: false,
        isConfigured: false,
        message: 'DATABASE_URL is missing.'
      };
    }

    const testId = `test_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const testKey = `test_key_${testId}`;
    let client;

    try {
      client = await this.pool.connect();
      await client.query('BEGIN');

      // Create isolated health test table if missing
      await client.query(`
        CREATE TABLE IF NOT EXISTS pg_health_test (
          id VARCHAR(64) PRIMARY KEY,
          test_key VARCHAR(128) NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);

      // 1. Write Test
      await client.query(
        'INSERT INTO pg_health_test (id, test_key) VALUES ($1, $2)',
        [testId, testKey]
      );

      // 2. Read Test
      const readRes = await client.query(
        'SELECT id, test_key FROM pg_health_test WHERE id = $1',
        [testId]
      );

      const readItem = readRes.rows[0];
      const readSuccess = Boolean(readItem && readItem.test_key === testKey);

      // Clean up isolated test record
      await client.query('DELETE FROM pg_health_test WHERE id = $1', [testId]);

      await client.query('COMMIT');

      return {
        success: readSuccess,
        isConfigured: true,
        writeVerified: true,
        readVerified: readSuccess,
        testId
      };
    } catch (err) {
      if (client) {
        try { await client.query('ROLLBACK'); } catch (_) {}
      }
      return {
        success: false,
        isConfigured: true,
        error: 'READ_WRITE_VERIFICATION_FAILED',
        message: err.message
      };
    } finally {
      if (client) {
        client.release();
      }
    }
  }

  async close() {
    if (this.pool) {
      await this.pool.end();
    }
  }
}

export const db = new Database();
