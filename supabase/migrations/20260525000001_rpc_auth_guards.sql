-- =============================================================================
-- Fix: Add auth.uid() guards to SECURITY DEFINER RPCs
-- Prevents authenticated users from querying other users' data.
-- Service-role callers (edge functions) bypass since auth.uid() is NULL for them.
-- =============================================================================

-- get_user_full_activity_summary
CREATE OR REPLACE FUNCTION get_user_full_activity_summary(p_user_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result json;
BEGIN
  IF auth.uid() IS NOT NULL AND auth.uid() != p_user_id THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  WITH base AS (
    SELECT
      COALESCE(ROUND(AVG(steps)), 0)                  AS avg_steps,
      COALESCE(ROUND(AVG(sleep_hours)::numeric, 1), 0) AS avg_sleep_hours,
      COALESCE(ROUND(AVG(water_ml)), 0)               AS avg_water_ml,
      COALESCE(MAX(steps), 0)                         AS max_steps,
      COUNT(*) FILTER (
        WHERE COALESCE(steps, 0) > 0
           OR COALESCE(sleep_hours, 0) > 0
           OR COALESCE(water_ml, 0) > 0
      )::integer                                      AS active_days
    FROM daily_activity
    WHERE user_id = p_user_id
      AND date >= CURRENT_DATE - INTERVAL '30 days'
  )
  SELECT json_build_object(
    'avg_steps',       COALESCE(avg_steps, 0),
    'avg_sleep_hours', COALESCE(avg_sleep_hours, 0),
    'avg_water_ml',    COALESCE(avg_water_ml, 0),
    'max_steps',       COALESCE(max_steps, 0),
    'active_days',     COALESCE(active_days, 0)
  )
  INTO v_result
  FROM base;

  RETURN COALESCE(v_result, '{}'::json);
END;
$$;

-- get_user_nutrition_summary
CREATE OR REPLACE FUNCTION get_user_nutrition_summary(p_user_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result json;
BEGIN
  IF auth.uid() IS NOT NULL AND auth.uid() != p_user_id THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  WITH daily_logs AS (
    SELECT
      fl.consumed_at::date AS day,
      SUM(f.calories_per_100g * fl.quantity_grams / 100.0) AS calories,
      SUM(f.protein_per_100g  * fl.quantity_grams / 100.0) AS protein,
      SUM(f.carbs_per_100g    * fl.quantity_grams / 100.0) AS carbs,
      SUM(f.fat_per_100g      * fl.quantity_grams / 100.0) AS fat
    FROM food_logs fl
    JOIN foods f ON f.id = fl.food_id
    WHERE fl.user_id = p_user_id
      AND fl.consumed_at >= now() - INTERVAL '30 days'
    GROUP BY fl.consumed_at::date
  ),
  recent_meals AS (
    SELECT json_agg(
      json_build_object(
        'date', meal_day::text,
        'meal_type', meal_type,
        'foods', foods
      )
      ORDER BY meal_day DESC
    ) AS items
    FROM (
      SELECT
        fl.consumed_at::date AS meal_day,
        fl.meal_type,
        string_agg(f.name, ', ' ORDER BY f.name) AS foods
      FROM food_logs fl
      JOIN foods f ON f.id = fl.food_id
      WHERE fl.user_id = p_user_id
        AND fl.consumed_at >= now() - INTERVAL '7 days'
      GROUP BY fl.consumed_at::date, fl.meal_type
      ORDER BY fl.consumed_at::date DESC, fl.meal_type
      LIMIT 12
    ) meal_rows
  ),
  latest_target AS (
    SELECT
      COALESCE(calorie_target, daily_calories, 2000) AS calorie_target,
      COALESCE(protein_target, 150)                  AS protein_target,
      COALESCE(carbs_target, 250)                    AS carbs_target,
      COALESCE(fat_target, 65)                       AS fat_target
    FROM calorie_targets
    WHERE user_id = p_user_id
    ORDER BY created_at DESC
    LIMIT 1
  )
  SELECT json_build_object(
    'avg_calories',         COALESCE(ROUND((SELECT AVG(calories) FROM daily_logs)), 0),
    'avg_protein_g',        COALESCE(ROUND((SELECT AVG(protein)  FROM daily_logs)), 0),
    'avg_carbs_g',          COALESCE(ROUND((SELECT AVG(carbs)    FROM daily_logs)), 0),
    'avg_fat_g',            COALESCE(ROUND((SELECT AVG(fat)      FROM daily_logs)), 0),
    'logged_days',          COALESCE((SELECT COUNT(*) FROM daily_logs), 0),
    'daily_calorie_target', COALESCE((SELECT calorie_target FROM latest_target), 2000),
    'protein_target',       COALESCE((SELECT protein_target FROM latest_target), 150),
    'carbs_target',         COALESCE((SELECT carbs_target   FROM latest_target), 250),
    'fat_target',           COALESCE((SELECT fat_target     FROM latest_target), 65),
    'recent_meals',         COALESCE((SELECT items FROM recent_meals), '[]'::json)
  )
  INTO v_result;

  RETURN COALESCE(v_result, '{}'::json);
END;
$$;

-- get_user_workout_summary — converted from SQL to plpgsql for auth guard
CREATE OR REPLACE FUNCTION get_user_workout_summary(p_user_id uuid)
RETURNS TABLE (
  started_at timestamptz,
  ended_at timestamptz,
  calories_burned integer,
  exercise_count integer,
  avg_posture_score numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND auth.uid() != p_user_id THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  RETURN QUERY
  SELECT
    ws.started_at,
    ws.ended_at,
    COALESCE(ws.calories_burned, 0)::integer AS calories_burned,
    COALESCE(ex.exercise_count, 0)::integer  AS exercise_count,
    NULL::numeric                            AS avg_posture_score
  FROM workout_sessions ws
  LEFT JOIN (
    SELECT workout_session_id, COUNT(*)::integer AS exercise_count
    FROM workout_exercises
    GROUP BY workout_session_id
  ) ex ON ex.workout_session_id = ws.id
  WHERE ws.user_id = p_user_id
    AND ws.ended_at IS NOT NULL
  ORDER BY ws.started_at DESC
  LIMIT 5;
END;
$$;

-- get_user_body_metrics_history — converted from SQL to plpgsql for auth guard
CREATE OR REPLACE FUNCTION get_user_body_metrics_history(p_user_id uuid)
RETURNS TABLE (
  logged_at timestamptz,
  weight_kg numeric,
  body_fat_pct numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND auth.uid() != p_user_id THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  RETURN QUERY
  SELECT
    bm.recorded_at AS logged_at,
    bm.weight_kg,
    bm.body_fat_pct
  FROM body_metrics bm
  WHERE bm.user_id = p_user_id
  ORDER BY bm.recorded_at DESC
  LIMIT 12;
END;
$$;

-- get_user_ai_history — converted from SQL to plpgsql for auth guard
CREATE OR REPLACE FUNCTION get_user_ai_history(p_user_id uuid)
RETURNS TABLE (
  created_at timestamptz,
  insight_type text,
  message text,
  source text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND auth.uid() != p_user_id THEN
    RAISE EXCEPTION 'Access denied';
  END IF;

  RETURN QUERY
  SELECT
    ai.created_at,
    ai.insight_type,
    ai.message,
    ai.source
  FROM ai_insights ai
  WHERE ai.user_id = p_user_id
  ORDER BY ai.created_at DESC
  LIMIT 12;
END;
$$;
