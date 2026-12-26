-- Run once in Supabase SQL Editor BEFORE deploying the updated Edge Function.
-- Non-destructive; creates independent private stores and an atomic quota RPC.
BEGIN;
CREATE TABLE IF NOT EXISTS public.hidedex_early_access_status_challenges (
 nonce uuid PRIMARY KEY,
 wallet_address text NOT NULL CHECK (wallet_address ~ '^0x[0-9a-f]{40}
 expires_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS hidedex_status_wallet_idx ON public.hidedex_early_access_status_challenges(wallet_address,expires_at);
CREATE TABLE IF NOT EXISTS public.hidedex_early_access_launch_challenges (
 nonce uuid PRIMARY KEY,
 wallet_address text NOT NULL CHECK (wallet_address ~ '^0x[0-9a-f]{40}
 token_hash text PRIMARY KEY CHECK (token_hash ~ '^[0-9a-f]{64}$'),
 wallet_address text NOT NULL CHECK (wallet_address ~ '^0x[0-9a-f]{40}$'),
 expires_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS hidedex_status_session_expiry_idx
 ON public.hidedex_early_access_status_sessions (expires_at);
CREATE TABLE IF NOT EXISTS public.hidedex_api_rate_limit (
 bucket_hash text PRIMARY KEY CHECK (bucket_hash ~ '^[0-9a-f]{64}$'),
 window_started_at timestamptz NOT NULL DEFAULT now(),
 hit_count bigint NOT NULL DEFAULT 0 CHECK (hit_count >= 0)
);
CREATE INDEX IF NOT EXISTS hidedex_api_rate_window_idx ON public.hidedex_api_rate_limit(window_started_at);
ALTER TABLE public.hidedex_early_access_status_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hidedex_early_access_launch_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hidedex_early_access_status_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hidedex_api_rate_limit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.hidedex_early_access_status_challenges FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.hidedex_early_access_launch_challenges FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.hidedex_early_access_status_sessions FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.hidedex_api_rate_limit FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.hidedex_early_access_status_challenges TO service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.hidedex_early_access_launch_challenges TO service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.hidedex_early_access_status_sessions TO service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.hidedex_api_rate_limit TO service_role;
CREATE OR REPLACE FUNCTION public.hidedex_check_rate_limit(
 p_bucket text,p_max integer,p_window_seconds integer)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE v_hits bigint; v_now timestamptz := now();
BEGIN
 IF p_bucket IS NULL OR p_bucket !~ '^[0-9a-f]{64}$' OR
    p_max NOT BETWEEN 1 AND 1000 OR p_window_seconds NOT BETWEEN 1 AND 3600 THEN
   RETURN false;
 END IF;
 INSERT INTO public.hidedex_api_rate_limit AS r(bucket_hash,window_started_at,hit_count)
 VALUES (p_bucket,v_now,1)
 ON CONFLICT (bucket_hash) DO UPDATE SET
  hit_count = CASE WHEN r.window_started_at <= v_now-(p_window_seconds*interval '1 second')
    THEN 1 ELSE r.hit_count+1 END,
  window_started_at = CASE WHEN r.window_started_at <= v_now-(p_window_seconds*interval '1 second')
    THEN v_now ELSE r.window_started_at END
 RETURNING hit_count INTO v_hits;
 RETURN v_hits<=p_max;
END;
$$;
REVOKE ALL ON FUNCTION public.hidedex_check_rate_limit(text,integer,integer)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.hidedex_check_rate_limit(text,integer,integer) TO service_role;
COMMIT;
-- Manual retention (run occasionally, after verifying no legitimate records are needed):
-- DELETE FROM public.hidedex_early_access_status_challenges WHERE expires_at < now()-interval '1 day';
-- DELETE FROM public.hidedex_early_access_launch_challenges WHERE expires_at < now()-interval '1 day';
-- DELETE FROM public.hidedex_early_access_status_sessions WHERE expires_at < now()-interval '1 day';
-- DELETE FROM public.hidedex_api_rate_limit WHERE window_started_at < now()-interval '2 hours';
),
 expires_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.hidedex_early_access_status_sessions (
 token_hash text PRIMARY KEY CHECK (token_hash ~ '^[0-9a-f]{64}$'),
 wallet_address text NOT NULL CHECK (wallet_address ~ '^0x[0-9a-f]{40}$'),
 expires_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS hidedex_status_session_expiry_idx
 ON public.hidedex_early_access_status_sessions (expires_at);
CREATE TABLE IF NOT EXISTS public.hidedex_api_rate_limit (
 bucket_hash text PRIMARY KEY CHECK (bucket_hash ~ '^[0-9a-f]{64}$'),
 window_started_at timestamptz NOT NULL DEFAULT now(),
 hit_count bigint NOT NULL DEFAULT 0 CHECK (hit_count >= 0)
);
CREATE INDEX IF NOT EXISTS hidedex_api_rate_window_idx ON public.hidedex_api_rate_limit(window_started_at);
ALTER TABLE public.hidedex_early_access_status_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hidedex_early_access_status_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hidedex_api_rate_limit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.hidedex_early_access_status_challenges FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.hidedex_early_access_status_sessions FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.hidedex_api_rate_limit FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.hidedex_early_access_status_challenges TO service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.hidedex_early_access_status_sessions TO service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.hidedex_api_rate_limit TO service_role;
CREATE OR REPLACE FUNCTION public.hidedex_check_rate_limit(
 p_bucket text,p_max integer,p_window_seconds integer)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE v_hits bigint; v_now timestamptz := now();
BEGIN
 IF p_bucket IS NULL OR p_bucket !~ '^[0-9a-f]{64}$' OR
    p_max NOT BETWEEN 1 AND 1000 OR p_window_seconds NOT BETWEEN 1 AND 3600 THEN
   RETURN false;
 END IF;
 INSERT INTO public.hidedex_api_rate_limit AS r(bucket_hash,window_started_at,hit_count)
 VALUES (p_bucket,v_now,1)
 ON CONFLICT (bucket_hash) DO UPDATE SET
  hit_count = CASE WHEN r.window_started_at <= v_now-(p_window_seconds*interval '1 second')
    THEN 1 ELSE r.hit_count+1 END,
  window_started_at = CASE WHEN r.window_started_at <= v_now-(p_window_seconds*interval '1 second')
    THEN v_now ELSE r.window_started_at END
 RETURNING hit_count INTO v_hits;
 RETURN v_hits<=p_max;
END;
$$;
REVOKE ALL ON FUNCTION public.hidedex_check_rate_limit(text,integer,integer)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.hidedex_check_rate_limit(text,integer,integer) TO service_role;
COMMIT;
-- Manual retention (run occasionally, after verifying no legitimate records are needed):
-- DELETE FROM public.hidedex_early_access_status_challenges WHERE expires_at < now()-interval '1 day';
-- DELETE FROM public.hidedex_early_access_status_sessions WHERE expires_at < now()-interval '1 day';
-- DELETE FROM public.hidedex_api_rate_limit WHERE window_started_at < now()-interval '2 hours';
),
 expires_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS hidedex_launch_wallet_idx ON public.hidedex_early_access_launch_challenges(wallet_address,expires_at);
CREATE TABLE IF NOT EXISTS public.hidedex_early_access_status_sessions (
 token_hash text PRIMARY KEY CHECK (token_hash ~ '^[0-9a-f]{64}$'),
 wallet_address text NOT NULL CHECK (wallet_address ~ '^0x[0-9a-f]{40}$'),
 expires_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS hidedex_status_session_expiry_idx
 ON public.hidedex_early_access_status_sessions (expires_at);
CREATE TABLE IF NOT EXISTS public.hidedex_api_rate_limit (
 bucket_hash text PRIMARY KEY CHECK (bucket_hash ~ '^[0-9a-f]{64}$'),
 window_started_at timestamptz NOT NULL DEFAULT now(),
 hit_count bigint NOT NULL DEFAULT 0 CHECK (hit_count >= 0)
);
CREATE INDEX IF NOT EXISTS hidedex_api_rate_window_idx ON public.hidedex_api_rate_limit(window_started_at);
ALTER TABLE public.hidedex_early_access_status_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hidedex_early_access_status_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hidedex_api_rate_limit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.hidedex_early_access_status_challenges FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.hidedex_early_access_status_sessions FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.hidedex_api_rate_limit FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.hidedex_early_access_status_challenges TO service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.hidedex_early_access_status_sessions TO service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.hidedex_api_rate_limit TO service_role;
CREATE OR REPLACE FUNCTION public.hidedex_check_rate_limit(
 p_bucket text,p_max integer,p_window_seconds integer)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE v_hits bigint; v_now timestamptz := now();
BEGIN
 IF p_bucket IS NULL OR p_bucket !~ '^[0-9a-f]{64}$' OR
    p_max NOT BETWEEN 1 AND 1000 OR p_window_seconds NOT BETWEEN 1 AND 3600 THEN
   RETURN false;
 END IF;
 INSERT INTO public.hidedex_api_rate_limit AS r(bucket_hash,window_started_at,hit_count)
 VALUES (p_bucket,v_now,1)
 ON CONFLICT (bucket_hash) DO UPDATE SET
  hit_count = CASE WHEN r.window_started_at <= v_now-(p_window_seconds*interval '1 second')
    THEN 1 ELSE r.hit_count+1 END,
  window_started_at = CASE WHEN r.window_started_at <= v_now-(p_window_seconds*interval '1 second')
    THEN v_now ELSE r.window_started_at END
 RETURNING hit_count INTO v_hits;
 RETURN v_hits<=p_max;
END;
$$;
REVOKE ALL ON FUNCTION public.hidedex_check_rate_limit(text,integer,integer)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.hidedex_check_rate_limit(text,integer,integer) TO service_role;
COMMIT;
-- Manual retention (run occasionally, after verifying no legitimate records are needed):
-- DELETE FROM public.hidedex_early_access_status_challenges WHERE expires_at < now()-interval '1 day';
-- DELETE FROM public.hidedex_early_access_status_sessions WHERE expires_at < now()-interval '1 day';
-- DELETE FROM public.hidedex_api_rate_limit WHERE window_started_at < now()-interval '2 hours';
),
 expires_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.hidedex_early_access_status_sessions (
 token_hash text PRIMARY KEY CHECK (token_hash ~ '^[0-9a-f]{64}$'),
 wallet_address text NOT NULL CHECK (wallet_address ~ '^0x[0-9a-f]{40}$'),
 expires_at timestamptz NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS hidedex_status_session_expiry_idx
 ON public.hidedex_early_access_status_sessions (expires_at);
CREATE TABLE IF NOT EXISTS public.hidedex_api_rate_limit (
 bucket_hash text PRIMARY KEY CHECK (bucket_hash ~ '^[0-9a-f]{64}$'),
 window_started_at timestamptz NOT NULL DEFAULT now(),
 hit_count bigint NOT NULL DEFAULT 0 CHECK (hit_count >= 0)
);
CREATE INDEX IF NOT EXISTS hidedex_api_rate_window_idx ON public.hidedex_api_rate_limit(window_started_at);
ALTER TABLE public.hidedex_early_access_status_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hidedex_early_access_status_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hidedex_api_rate_limit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.hidedex_early_access_status_challenges FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.hidedex_early_access_status_sessions FROM PUBLIC,anon,authenticated;
REVOKE ALL ON public.hidedex_api_rate_limit FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.hidedex_early_access_status_challenges TO service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.hidedex_early_access_status_sessions TO service_role;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.hidedex_api_rate_limit TO service_role;
CREATE OR REPLACE FUNCTION public.hidedex_check_rate_limit(
 p_bucket text,p_max integer,p_window_seconds integer)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE v_hits bigint; v_now timestamptz := now();
BEGIN
 IF p_bucket IS NULL OR p_bucket !~ '^[0-9a-f]{64}$' OR
    p_max NOT BETWEEN 1 AND 1000 OR p_window_seconds NOT BETWEEN 1 AND 3600 THEN
   RETURN false;
 END IF;
 INSERT INTO public.hidedex_api_rate_limit AS r(bucket_hash,window_started_at,hit_count)
 VALUES (p_bucket,v_now,1)
 ON CONFLICT (bucket_hash) DO UPDATE SET
  hit_count = CASE WHEN r.window_started_at <= v_now-(p_window_seconds*interval '1 second')
    THEN 1 ELSE r.hit_count+1 END,
  window_started_at = CASE WHEN r.window_started_at <= v_now-(p_window_seconds*interval '1 second')
    THEN v_now ELSE r.window_started_at END
 RETURNING hit_count INTO v_hits;
 RETURN v_hits<=p_max;
END;
$$;
REVOKE ALL ON FUNCTION public.hidedex_check_rate_limit(text,integer,integer)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.hidedex_check_rate_limit(text,integer,integer) TO service_role;
COMMIT;
-- Manual retention (run occasionally, after verifying no legitimate records are needed):
-- DELETE FROM public.hidedex_early_access_status_challenges WHERE expires_at < now()-interval '1 day';
-- DELETE FROM public.hidedex_early_access_status_sessions WHERE expires_at < now()-interval '1 day';
-- DELETE FROM public.hidedex_api_rate_limit WHERE window_started_at < now()-interval '2 hours';
