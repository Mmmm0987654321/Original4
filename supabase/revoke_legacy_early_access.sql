-- Legacy RPC review. This file was ABSENT in the baseline repository.
-- Review grants before executing. Never drop tables or delete user data.
-- Current working table: public.hidedex_early_access (not public.early_access).
BEGIN;
DO $migration$
DECLARE f record;
BEGIN
 FOR f IN SELECT p.oid::regprocedure AS signature
   FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
   WHERE n.nspname='public'
   AND p.proname IN ('get_early_access_status','join_early_access')
 LOOP
   EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated',
     f.signature);
 END LOOP;
 IF to_regclass('public.early_access') IS NOT NULL THEN
   EXECUTE 'ALTER TABLE public.early_access ENABLE ROW LEVEL SECURITY';
   EXECUTE 'REVOKE ALL ON public.early_access FROM PUBLIC,anon,authenticated';
 END IF;
END $migration$;
COMMIT;
-- VERIFY with pg_proc/has_function_privilege and pg_class/has_table_privilege.
-- Existing verified wallet-owned Edge Function still uses service-role access.
