-- =============================================================================
-- Remove duplicate versions of five functions
--
-- Problem: each of these exists twice, as f(p_user_id) and as
-- f(p_user_id, <optional argument>). The apps and Yara send only p_user_id,
-- which matches both, so Postgres rejects the call as ambiguous. As a result
-- achievements were never awarded and Yara got no activity, nutrition, workout
-- or chat history.
--
-- Fix: keep one version of each.
--   * Summaries and AI history: keep f(p_user_id). It returns the fields the
--     ai-assistant function and the Insights screen read.
--   * check_achievements: keep (p_user_id, p_context). Its rules are newer
--     (protein is counted in grams, unfinished workouts are ignored). It lacked
--     "form_perfectionist", which the app still lists, so that is added.
--
-- Safe on a database that only ever had one version: nothing is dropped unless
-- the version being kept exists.
-- =============================================================================

DO $migration$
DECLARE
  r     record;
  v_def text;
  v_new text;
  v_dup text;
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      ('public.get_user_full_activity_summary(uuid)', 'public.get_user_full_activity_summary(uuid,integer)'),
      ('public.get_user_nutrition_summary(uuid)',     'public.get_user_nutrition_summary(uuid,integer)'),
      ('public.get_user_workout_summary(uuid)',       'public.get_user_workout_summary(uuid,integer)'),
      ('public.get_user_ai_history(uuid)',            'public.get_user_ai_history(uuid,integer)'),
      ('public.check_achievements(uuid,text)',        'public.check_achievements(uuid)')
    ) AS t(keep, remove)
  LOOP
    IF to_regprocedure(r.keep) IS NOT NULL AND to_regprocedure(r.remove) IS NOT NULL THEN
      EXECUTE 'DROP FUNCTION ' || r.remove;
    END IF;
  END LOOP;

  -- Add form_perfectionist just before ultimate_champion, which counts the
  -- achievements earned so far and so must stay last.
  IF to_regprocedure('public.check_achievements(uuid,text)') IS NOT NULL THEN
    v_def := pg_get_functiondef('public.check_achievements(uuid,text)'::regprocedure);
    IF v_def NOT LIKE '%form_perfectionist%' THEN
      v_new := regexp_replace(
        v_def,
        '(\n[ \t]*IF NOT EXISTS \(SELECT 1 FROM achievements WHERE user_id = p_user_id AND achievement_id = ''ultimate_champion''\))',
        $form$
  IF p_context IN ('workout', 'any')
     AND NOT EXISTS (SELECT 1 FROM achievements WHERE user_id = p_user_id AND achievement_id = 'form_perfectionist') THEN
    IF EXISTS (
      SELECT 1 FROM workout_sessions
      WHERE user_id = p_user_id
        -- notes look like "Squat · 12 reps · 95% form"
        AND notes ~ '(^|[^0-9.])(9[0-9]([.][0-9]+)?|100)% form'
    ) THEN
      SELECT award_xp(p_user_id, 75, 'achievement', 'Perfect form!') INTO v_awarded;
      INSERT INTO achievements (user_id, achievement_id, name, description, icon, xp_reward)
      VALUES (p_user_id, 'form_perfectionist', 'Form Perfectionist', 'Achieved 90%+ form score!', '🎯', 75)
      ON CONFLICT (user_id, achievement_id) DO NOTHING;
      v_result := array_append(v_result, json_build_object('achievement', 'form_perfectionist', 'xp_awarded', v_awarded));
    END IF;
  END IF;
$form$ || '\1'
      );
      IF v_new = v_def THEN
        RAISE EXCEPTION 'Could not add form_perfectionist to check_achievements';
      END IF;
      EXECUTE v_new;
    END IF;
  END IF;

  -- Safety check: abort everything if a duplicate is left.
  SELECT string_agg(proname, ', ') INTO v_dup
  FROM (
    SELECT proname FROM pg_proc
    WHERE pronamespace = 'public'::regnamespace AND prokind = 'f' AND prosecdef
    GROUP BY proname HAVING count(*) > 1
  ) d;
  IF v_dup IS NOT NULL THEN
    RAISE EXCEPTION 'Duplicate functions left: %', v_dup;
  END IF;
END;
$migration$;
