DO $test$
DECLARE w text:='0x1111111111111111111111111111111111111111';
        n1 uuid:='11111111-1111-4111-8111-111111111111';
        n2 uuid:='22222222-2222-4222-8222-222222222222';
        n3 uuid:='33333333-3333-4333-8333-333333333333';
        i integer; count_remaining integer;
BEGIN
 IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid='public.hidedex_early_access_enrollment_challenges'::regclass)
 THEN RAISE EXCEPTION 'Enrollment RLS is not enabled'; END IF;
 IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid='public.hidedex_early_access_launch_challenges'::regclass)
 THEN RAISE EXCEPTION 'Launch RLS is not enabled'; END IF;
 IF has_table_privilege('anon','public.hidedex_early_access_enrollment_challenges','SELECT')
 OR has_table_privilege('authenticated','public.hidedex_early_access_enrollment_challenges','INSERT')
 OR has_table_privilege('anon','public.hidedex_early_access_launch_challenges','SELECT')
 OR has_table_privilege('authenticated','public.hidedex_early_access_status_challenges','SELECT')
 OR has_function_privilege('anon','public.hidedex_check_rate_limit(text,integer,integer)','EXECUTE')
 THEN RAISE EXCEPTION 'Public table/RPC privileges were not revoked'; END IF;
 -- Two concurrent enrollment requests for the same wallet must persist independently.
 INSERT INTO public.hidedex_early_access_enrollment_challenges(nonce,wallet_address,expires_at)
 VALUES(n1,w,now()+interval '5 minutes'),(n2,w,now()+interval '5 minutes');
 SELECT count(*) INTO count_remaining FROM public.hidedex_early_access_enrollment_challenges WHERE wallet_address=w;
 IF count_remaining<>2 THEN RAISE EXCEPTION 'Enrollment nonce overwritten'; END IF;
 DELETE FROM public.hidedex_early_access_enrollment_challenges WHERE nonce=n1
  AND wallet_address=w AND expires_at>now();
 SELECT count(*) INTO count_remaining FROM public.hidedex_early_access_enrollment_challenges WHERE wallet_address=w;
 IF count_remaining<>1 THEN RAISE EXCEPTION 'Other enrollment nonce was lost'; END IF;
  INSERT INTO public.hidedex_early_access_status_challenges(nonce,wallet_address,expires_at)
 VALUES(n1,w,now()+interval '5 minutes'),(n2,w,now()+interval '5 minutes');
 SELECT count(*) INTO count_remaining FROM public.hidedex_early_access_status_challenges WHERE wallet_address=w;
 IF count_remaining<>2 THEN RAISE EXCEPTION 'Status nonce overwritten'; END IF;
 DELETE FROM public.hidedex_early_access_status_challenges WHERE nonce=n1;
 SELECT count(*) INTO count_remaining FROM public.hidedex_early_access_status_challenges WHERE wallet_address=w;
 IF count_remaining<>1 THEN RAISE EXCEPTION 'Other status nonce was lost'; END IF;
 INSERT INTO public.hidedex_early_access_launch_challenges(nonce,wallet_address,expires_at)
 VALUES(n1,w,now()+interval '5 minutes'),(n3,w,now()+interval '5 minutes');
 DELETE FROM public.hidedex_early_access_launch_challenges WHERE nonce=n1;
 SELECT count(*) INTO count_remaining FROM public.hidedex_early_access_launch_challenges WHERE wallet_address=w;
 IF count_remaining<>1 THEN RAISE EXCEPTION 'Other launch nonce was lost'; END IF;
 FOR i IN 1..3 LOOP
  IF public.hidedex_check_rate_limit(repeat('a',64),2,600) IS DISTINCT FROM (i<=2)
  THEN RAISE EXCEPTION 'Unexpected atomic quota result on step %',i; END IF;
 END LOOP;
 IF NOT public.hidedex_check_rate_limit(repeat('b',64),2,600)
 THEN RAISE EXCEPTION 'Independent IP+wallet bucket was blocked'; END IF;
END $test$;
SELECT 'Postgres migration behavior and permissions PASS' AS result;
