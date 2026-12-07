-- Incremental Ingestion, Deduplication, and Vector Store Schema
-- Compatible with Supabase & PostgreSQL 15+ & pgvector extension

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

-- 1. Knowledge Records Table with Source-Specific Unique Identity Constraints
CREATE TABLE IF NOT EXISTS knowledge_records (
    id VARCHAR(128) PRIMARY KEY,
    source_type VARCHAR(64) NOT NULL,
    identity_key VARCHAR(256) NOT NULL UNIQUE,
    content_hash CHAR(64) NOT NULL,
    content TEXT NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    embedding vector(1536),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for efficient retrieval and deduplication
CREATE INDEX IF NOT EXISTS idx_knowledge_identity ON knowledge_records(source_type, identity_key);
CREATE INDEX IF NOT EXISTS idx_knowledge_content_hash ON knowledge_records(content_hash);
CREATE INDEX IF NOT EXISTS idx_knowledge_metadata ON knowledge_records USING gin (metadata);
CREATE INDEX IF NOT EXISTS idx_knowledge_fulltext ON knowledge_records USING gin (to_tsvector('english', content));

-- 2. Consented User Preferences Store
CREATE TABLE IF NOT EXISTS user_preferences (
    user_id VARCHAR(128) PRIMARY KEY,
    consent_given BOOLEAN NOT NULL DEFAULT FALSE,
    preferences JSONB DEFAULT '{}'::jsonb,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Orders Persistence Store (Supabase PostgreSQL)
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

-- 4. Service Requests Persistence Store (Supabase PostgreSQL)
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

-- 5. Ingestion Audit Logs
CREATE TABLE IF NOT EXISTS ingestion_audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source_type VARCHAR(64) NOT NULL,
    status VARCHAR(32) NOT NULL,
    record_id VARCHAR(128),
    identity_key VARCHAR(256),
    content_hash CHAR(64),
    ingested_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. Persistent User Memory & Context-Aware Learning Store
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

