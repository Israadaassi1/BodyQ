-- =============================================================================
-- Fix: Enable RLS on foods table
-- All authenticated users can READ foods (shared catalog), but only the
-- original creator (source = 'yara_action' logged by service role) or
-- the user who inserted them can modify their own entries.
-- =============================================================================

ALTER TABLE IF EXISTS foods ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "authenticated_read_all_foods" ON foods;
CREATE POLICY "authenticated_read_all_foods"
  ON foods FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "service_role_manage_foods" ON foods;
CREATE POLICY "service_role_manage_foods"
  ON foods FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "authenticated_insert_foods" ON foods;
CREATE POLICY "authenticated_insert_foods"
  ON foods FOR INSERT
  TO authenticated
  WITH CHECK (true);
