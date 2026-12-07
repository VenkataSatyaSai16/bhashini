-- Migration: 002_user_memories.sql
-- Description: Adds user_memories table for persistent user memory and context-aware learning in Drishti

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

-- Enable RLS for user memories if RLS is enabled in Supabase
ALTER TABLE user_memories ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can only read and write their own memories
CREATE POLICY IF NOT EXISTS user_memories_owner_policy ON user_memories
    FOR ALL
    USING (user_id = current_setting('app.current_user_id', true) OR current_user = 'postgres');

