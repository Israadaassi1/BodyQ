-- =============================================================================
-- Lock down SECURITY DEFINER functions
--
-- Problem: these functions bypass RLS and trust the p_user_id they are given,
-- and every one of them could be called without logging in (anon key).
--
-- Fix:
--   1. Only the server (service_role) can call them by default.
--   2. Signed-in users get back only the functions the apps call directly.
--   3. Those functions check that p_user_id is the caller. Level and
--      achievements can also be read by accepted friends (FriendProfile screen).
--   4. The migration fails, changing nothing, if any function is left exposed.
--
-- Guards are added to the function bodies already in the database rather than
-- by pasting copies here, because some live bodies differ from older migrations.
-- Triggers and pg_cron jobs are unaffected: they run as the function owner.
--
-- NOTE: a new function is callable by everyone by default. After creating a
-- SECURITY DEFINER function: REVOKE EXECUTE ... FROM PUBLIC, anon, authenticated;
-- =============================================================================

-- ── Guards ───────────────────────────────────────────────────────────────────
-- Requests from the API always carry a role. The server (service_role) and
-- database-internal work such as cron (no role) are allowed through.

CREATE OR REPLACE FUNCTION public.assert_self(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
BEGIN
  IF auth.role() IN ('anon', 'authenticated')
     AND auth.uid() IS DISTINCT FROM p_user_id THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.assert_self_or_friend(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
BEGIN
  IF auth.role() IN ('anon', 'authenticated')
     AND auth.uid() IS DISTINCT FROM p_user_id
     AND NOT EXISTS (
       SELECT 1
       FROM friend_requests fr
       WHERE fr.status = 'accepted'
         AND ((fr.inviter_id = auth.uid() AND fr.invitee_id = p_user_id)
           OR (fr.invitee_id = auth.uid() AND fr.inviter_id = p_user_id))
     ) THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.assert_self(uuid)           FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.assert_self_or_friend(uuid) FROM PUBLIC, anon, authenticated;

-- ── get_user_ai_history ──────────────────────────────────────────────────────
-- Plain SQL function in the live database, so it is rewritten to hold a guard.

CREATE OR REPLACE FUNCTION public.get_user_ai_history(p_user_id uuid)
RETURNS TABLE (created_at timestamptz, insight_type text, message text, source text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.assert_self(p_user_id);

  RETURN QUERY
  SELECT ai.created_at, ai.insight_type, ai.message, ai.source
  FROM ai_insights ai
  WHERE ai.user_id = p_user_id
  ORDER BY ai.created_at DESC
  LIMIT 12;
END;
$$;

-- ── Add the guard as the first statement of each user-facing function ────────

DO $migration$
DECLARE
  r     record;
  v_fn  regprocedure;
  v_def text;
  v_new text;
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      ('public.award_xp(uuid,integer,text,text)',     'assert_self'),
      ('public.check_achievements(uuid)',             'assert_self'),
      ('public.check_achievements(uuid,text)',        'assert_self'),
      ('public.get_insights_data(uuid,text)',         'assert_self'),
      ('public.get_user_friends(uuid)',               'assert_self'),
      ('public.increment_steps(uuid,integer,date)',   'assert_self'),
      ('public.sync_step_total(uuid,integer,date)',   'assert_self'),
      ('public.log_water_ml(uuid,integer,date)',      'assert_self'),
      ('public.log_sleep_data(uuid,numeric,integer,date)', 'assert_self'),
      ('public.record_user_visit(uuid)',              'assert_self'),
      ('public.get_user_level_info(uuid)',            'assert_self_or_friend'),
      ('public.get_all_achievements(uuid)',           'assert_self_or_friend')
    ) AS t(signature, guard)
  LOOP
    v_fn := to_regprocedure(r.signature);
    IF v_fn IS NULL THEN
      RAISE NOTICE 'Skipping %, it does not exist here', r.signature;
      CONTINUE;
    END IF;

    v_def := pg_get_functiondef(v_fn);
    CONTINUE WHEN v_def LIKE '%public.assert_self%';

    -- First BEGIN on its own line = start of the function's main block.
    v_new := regexp_replace(
      v_def,
      '(\n[ \t]*begin)([ \t]*\r?\n)',
      format(E'\\1\\2  PERFORM public.%s(p_user_id);\n', r.guard),
      'i'
    );
    IF v_new = v_def THEN
      RAISE EXCEPTION 'Could not add a guard to %', r.signature;
    END IF;
    EXECUTE v_new;
  END LOOP;

  IF to_regprocedure('public.get_user_friends(uuid)') IS NOT NULL THEN
    ALTER FUNCTION public.get_user_friends(uuid) SET search_path = public;
  END IF;
END;
$migration$;

-- ── Permissions ──────────────────────────────────────────────────────────────

DO $migration$
DECLARE
  v_fn       regprocedure;
  v_sig      text;
  v_exposed  text;
  v_client   text[] := ARRAY[
    -- guarded above
    'public.award_xp(uuid,integer,text,text)',
    'public.check_achievements(uuid)',
    'public.check_achievements(uuid,text)',
    'public.get_insights_data(uuid,text)',
    'public.get_user_ai_history(uuid)',
    'public.get_user_friends(uuid)',
    'public.increment_steps(uuid,integer,date)',
    'public.sync_step_total(uuid,integer,date)',
    'public.log_water_ml(uuid,integer,date)',
    'public.log_sleep_data(uuid,numeric,integer,date)',
    'public.record_user_visit(uuid)',
    'public.get_user_level_info(uuid)',
    'public.get_all_achievements(uuid)',
    -- already check auth.uid() themselves
    'public.check_milestone_unlocks(uuid)',
    'public.claim_milestone(uuid,text,boolean)',
    'public.get_or_create_conversation(uuid,uuid)',
    'public.list_inbox_threads(uuid)',
    -- shared food catalogue, no user data
    'public.search_foods(text,integer)'
  ];
BEGIN
  -- Server only, for every SECURITY DEFINER function we own.
  FOR v_fn IN
    SELECT p.oid::regprocedure
    FROM pg_proc p
    WHERE p.pronamespace = 'public'::regnamespace
      AND p.prokind = 'f'
      AND p.prosecdef
      AND NOT EXISTS (
        SELECT 1 FROM pg_depend d
        WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid AND d.deptype = 'e'
      )
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', v_fn);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', v_fn);
  END LOOP;

  -- Signed-in users: only what the apps call.
  FOREACH v_sig IN ARRAY v_client LOOP
    v_fn := to_regprocedure(v_sig);
    IF v_fn IS NULL THEN
      RAISE NOTICE 'Skipping %, it does not exist here', v_sig;
    ELSE
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', v_fn);
    END IF;
  END LOOP;

  -- Safety check: abort everything if something is still exposed.
  SELECT string_agg(p.oid::regprocedure::text, ', ')
  INTO v_exposed
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND p.prokind = 'f'
    AND p.prosecdef
    AND (
      has_function_privilege('anon', p.oid, 'EXECUTE')
      OR (
        has_function_privilege('authenticated', p.oid, 'EXECUTE')
        AND p.proname <> 'search_foods'
        AND p.prosrc NOT LIKE '%assert_self%'
        AND p.prosrc NOT LIKE '%auth.uid()%'
      )
    );
  IF v_exposed IS NOT NULL THEN
    RAISE EXCEPTION 'Functions still exposed: %', v_exposed;
  END IF;
END;
$migration$;

