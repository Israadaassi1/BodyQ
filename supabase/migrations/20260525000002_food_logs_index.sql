-- =============================================================================
-- Fix: Add composite index on food_logs for nutrition summary queries
-- =============================================================================

CREATE INDEX IF NOT EXISTS food_logs_user_consumed_idx
  ON food_logs (user_id, consumed_at DESC);
