-- =============================================================================
-- Migration: Fix Critical Achievement Issues
-- File: supabase/migrations/20260507000000_fix_critical_achievements.sql
--
-- PURPOSE
--   1. Creates the missing award_achievement() function that
--      increment_steps() depends on (lines 79, 83).
--   2. Locks down the achievements RLS policy so users can only
--      SELECT their own rows — INSERT is restricted to server-side
--      SECURITY DEFINER functions (check_achievements, award_achievement).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Create the missing award_achievement() function
--    Called by increment_steps() when step milestones are reached.
--    Uses ON CONFLICT to avoid duplicates (matches existing UNIQUE constraint).
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION award_achievement(
  p_user_id uuid,
  p_achievement_id text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_def record;
BEGIN
  -- Achievement catalog: maps achievement_id to display metadata.
  -- Only step-based achievements are triggered here; the full catalog
  -- lives in check_achievements().
  SELECT name, description, icon, xp_reward
  INTO v_def
  FROM (VALUES
    ('first_10k_steps', 'Step Master',     'Walked 10,000 steps in a day!', '🚶', 75),
    ('tough_walker',    'Marathon Walker',  'Walked 20,000 steps in a day!', '🏃', 150)
  ) AS t(aid, name, description, icon, xp_reward)
  WHERE t.aid = p_achievement_id;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  INSERT INTO achievements (user_id, achievement_id, name, description, icon, xp_reward)
  VALUES (p_user_id, p_achievement_id, v_def.name, v_def.description, v_def.icon, v_def.xp_reward)
  ON CONFLICT (user_id, achievement_id) DO NOTHING;

  -- Award XP only if the achievement was actually inserted (not a duplicate)
  IF FOUND THEN
    PERFORM award_xp(p_user_id, v_def.xp_reward, 'achievement', v_def.name);
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION award_achievement(uuid, text) TO authenticated;

COMMENT ON FUNCTION award_achievement(uuid, text) IS
  'Awards a specific achievement to a user if not already earned. Called by increment_steps() for step milestones.';

-- -----------------------------------------------------------------------------
-- 2. Lock down achievements RLS: users can only read their own rows.
--    INSERT/UPDATE/DELETE are denied via RLS — only SECURITY DEFINER
--    functions (check_achievements, award_achievement) can write.
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "users_manage_own_achievements" ON achievements;

CREATE POLICY "users_read_own_achievements"
  ON achievements FOR SELECT
  USING (auth.uid() = user_id);
