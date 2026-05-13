-- =============================================================================
-- Migration: Analytics Indexes + MRR RPC
-- PURPOSE
--   1. Add indexes used by admin analytics dashboard queries (profiles.last_active,
--      profiles.created_at, ai_sessions.created_at, subscriptions).
--   2. Add server-side MRR aggregation RPCs so the dashboard doesn't
--      fetch all subscription rows to sum in JavaScript.
-- =============================================================================

-- Analytics indexes for admin dashboard queries
CREATE INDEX IF NOT EXISTS profiles_last_active_idx
  ON profiles (last_active DESC) WHERE last_active IS NOT NULL;

CREATE INDEX IF NOT EXISTS profiles_created_at_idx
  ON profiles (created_at DESC);

CREATE INDEX IF NOT EXISTS ai_sessions_created_at_idx
  ON ai_sessions (created_at DESC);

CREATE INDEX IF NOT EXISTS subscriptions_status_created_idx
  ON subscriptions (status, created_at DESC);

-- RPC: sum active MRR (avoids fetching all rows client-side)
CREATE OR REPLACE FUNCTION sum_active_mrr()
RETURNS TABLE(total numeric) LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT COALESCE(SUM(amount), 0) AS total
  FROM subscriptions
  WHERE status = 'active';
$$;

-- RPC: sum active MRR for subscriptions created before a cutoff date
CREATE OR REPLACE FUNCTION sum_active_mrr_before(p_before timestamptz)
RETURNS TABLE(total numeric) LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT COALESCE(SUM(amount), 0) AS total
  FROM subscriptions
  WHERE status = 'active' AND created_at <= p_before;
$$;
