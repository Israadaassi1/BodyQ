-- =============================================================================
-- Migration: Add Performance Indexes
-- File: supabase/migrations/20260507000100_add_performance_indexes.sql
--
-- PURPOSE
--   Adds composite indexes on tables frequently queried by
--   get_insights_data(), dashboard RPCs, and mobile screens.
--   Without these, user_id + date range queries do full table scans.
-- =============================================================================

CREATE INDEX IF NOT EXISTS daily_activity_user_date_idx
  ON daily_activity (user_id, date DESC);

CREATE INDEX IF NOT EXISTS food_logs_user_consumed_idx
  ON food_logs (user_id, consumed_at DESC);

CREATE INDEX IF NOT EXISTS workout_sessions_user_started_idx
  ON workout_sessions (user_id, started_at DESC);

CREATE INDEX IF NOT EXISTS body_metrics_user_recorded_idx
  ON body_metrics (user_id, recorded_at DESC);
