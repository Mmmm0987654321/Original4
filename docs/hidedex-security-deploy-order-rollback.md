# HideDex security branch: SAFE rollout / rollback (not deployed)

Scope: `hidedex-security-fixes` ONLY. No authorization to touch `main`,
production Vercel domains, existing live Supabase functions or live database.
**Every command below is a future manual step, NOT an action completed here.**

## Verified deployment collision — do not overwrite the existing Edge function

- `src/App.tsx` on both `main` and this branch contains the same hardcoded
  Supabase base: `https://nqlzjregtvjspescfqcn.supabase.co`.
  **By default, a Vercel branch preview contacts the LIVE Supabase project.**
  Vercel Preview vs Production alone does NOT provide database isolation.
  The `original4` project's visible Vercel variables do not configure a separate
  Supabase backend; check dashboard branch overrides and the resulting built URL
  before ever using a preview. Do not assume the chart-lab Vercel project is isolated.
- The referral client `src/lib/hidedexReferralClient.ts` ALSO hardcodes the
  same live project for `hidedex-referrals`. The new
  `VITE_HIDEDEX_EARLY_ACCESS_API` override isolates ONLY the Early Access
  endpoint, NOT every backend request on the entire preview website. Therefore
  do not treat a Vercel preview as fully isolated or perform end-to-end browser
  tests against it until *all* live service routes have been identified and
  redirected/blocked. CI mocks and a separate local/staging harness are safer.
- The old `main` points frontend POSTs `{action:"status",wallet}` without
  signing. New v2 Edge requires a short-lived wallet-bound signed session
  `{action:"status",wallet,token}`. In-place deployment to
  `/functions/v1/hidedex-early-access` **BREAKS old clients** (401).
  Do NOT weaken the new `status` security contract to support unsigned reads.
- New v2 `challenge` returns `{wallet,nonce,message,expires_at}`.
  `join` must submit `{wallet,nonce,signature,x_username,gmail,...}`.
  Older third-party enrollment clients that do not forward `nonce` must be updated
  **before** using v2; no wallet-keyed fallback is enabled.
- `status_challenge`, `launch_challenge`, and `challenge` all INSERT
  independently generated UUID challenge rows; signed confirmation looks up and
  consumes the **exact wallet+nonce**. Timeouts and replay are tested.
- Only this branch's code and additive SQL migration are prepared.
  No SQL was executed against the live project and no Edge function was deployed.

## Stage 0: Safety checks (read-only)

1. Preserve the exact last-known-good Vercel deployment ID/URL, Git SHA,
   original Edge function source/version ID, and existing DB schema backup.
   Record which clients still use unsigned `status` or nonce-less `join`.
2. Confirm target projects by project ref, not displayed project name. Check
   `main` and preview built URLs, branch-scoped environment variables, and
   which Supabase project and Edge endpoint they actually reach.
3. Keep the production function `hidedex-early-access` and its old tables
   untouched. A rollback of Vercel alone cannot fix an overwritten shared Edge
   function, hence production must remain on v1 during the v2 migration.

## Stage 1: Isolated staging (safe now, with separately approved staging resources)

1. Create/select a **separate non-production Supabase project**, with its own
   test data and the required preexisting Early Access supporting schemas/RPCs
   (including `hidedex_reserve_x_proof_code`, referral tables and grants).
   If no isolated staging project exists, stop after CI/offline mocks; do not
   validate the new Edge code against live Supabase.
2. Run `supabase/hidedex_security_status_sessions_and_rate_limit.sql` against
   the *staging project only*. It adds tables for enrollment/status/launch nonces,
   status sessions and the durable quota RPC; no existing rows are deleted.
   `hidedex_security_check_quota` is not referenced by the new Edge handler.
3. Verify SQL grants, RLS, duplicate per-wallet nonces, atomic challenge consume
   and fail-closed rate limit against staging/test fixtures. Verify the trusted
   client-IP header as actually forwarded by the Supabase gateway; unsigned
   requests cannot be identified by an untrusted wallet-only limiter.
4. Deploy only the **versioned** `hidedex-early-access-v2` function to staging
   using `supabase/functions/hidedex-early-access-v2/index.ts`; do not deploy
   the original `hidedex-early-access` function. Versioned entrypoint imports
   the exact reviewed handler (bundler must include the imported source).
   Validate Edge JWT/gateway settings on staging explicitly.
5. On Vercel **preview only**, set branch-scoped
   `VITE_HIDEDEX_EARLY_ACCESS_API=https://<STAGING_REF>.supabase.co/functions/v1/hidedex-early-access-v2`
   for `hidedex-security-fixes`. This branch's `src/App.tsx` supports that
   override while keeping the old default for backwards compatibility.
   Verify the built preview bundle points at STAGING before opening the page;
   otherwise cancel the preview check. Never paste a service-role key into
   `VITE_` variables (public client bundle).
6. Run the real Edge-handler tests and separate Postgres SQL integration tests
   from `.github/workflows/hidedex-security-branch-ci.yml`. On staging test:
   two challenges for the same wallet, join nonce mismatch, foreign signer,
   expiry, replay, status auth, old v1 clients, and browser updates.
   No live wallets, customer data, or real trading orders in tests.
   The preview cannot be considered safely isolated simply by setting the
   Early Access URL: other features (e.g. referrals) remain wired to live
   Supabase. Stub/disallow these network calls in staging until isolated.

## Stage 2: Production release (blocked pending owner's separate approval)

**Do not carry out any step in this section as part of this branch task.**
Only after a verified staging pass, backed-up live resources, and explicit
owner approval:

1. On live Supabase, review schema compatibility and apply ONLY the reviewed
   additive migration. Check RLS/grants and previous function history.
2. Deploy **only** `hidedex-early-access-v2` as a second, separate Edge function.
   Leave existing `hidedex-early-access` v1 fully unchanged so older cached JS
   and external legacy users still work.
3. Create a production-targeted frontend build with
   `VITE_HIDEDEX_EARLY_ACCESS_API=https://nqlzjregtvjspescfqcn.supabase.co/functions/v1/hidedex-early-access-v2`.
   Stage without assigning live domains; confirm the baked endpoint is v2 and
   test that exact staged production build against approved non-customer fixtures.
4. Once the staged build passes and the owner approves promotion, switch Vercel
   aliases/domains. New JS uses v2 signed status, old cached JS keeps v1 status.
   Keep both functions running during the measured client migration period.
5. **Residual risk:** v1 keeps unsigned private points lookup until it is retired.
   Do not claim that private-status security is fully hardened while v1 remains
   publicly reachable. Plan a separately approved sunset with client-traffic
   evidence and user migration notices; do not silently break older clients.
6. Keep CSP `connect-src` Report-Only while examining real runtime violations.

## Rollback (manual only, never executed by this task)

- **Before frontend promotion:** no user-facing rollback required; leave old
  function and domains alone. Fix staging or v2 independently.
- **After new frontend promotion:** roll Vercel back to the saved known-good v1
  deployment and verify `hidedex.com` and `www.hidedex.com`. Old frontend calls
  the still-intact v1 endpoint. A CLI rollback may suspend automatic alias
  assignment; verify/promote deliberately through the authorized operator.
- If v2 fails while new frontend is live, roll back frontend first or repair the
  isolated v2 function. Do not point old frontend to v2; do not replace or roll
  back the old v1 Edge function because it was never modified.
- Leave additive challenge/session/rate-limit tables in place after rollback.
  Do NOT truncate or drop them in incident response. Preserve short-lived
  sessions and audit data; expire naturally. Do not restore old live DB snapshots
  over newer user registrations.
- Incident checklist: compare active endpoint URL, Vercel deployment SHA,
  actual staging/production project refs, Edge gateway client-IP header, SQL
  permissions/RLS, 401/409/429/503 rates, and browser logs. Avoid logging
  signed messages, tokens, access keys or customer wallet details.

## Release gates (must all pass)

- [ ] Staging Supabase project verified DIFFERENT from live project.
- [ ] Preview compiled API URL verified to be staging v2 (not live v1).
- [ ] Legacy main frontend keeps using old v1 unchanged.
- [ ] Runtime tests execute Edge handler, two signed independent challenges,
      expiry, wrong signer, wrong nonce and replay; SQL integration tests pass.
- [ ] No prod Edge deployment / DB migration happened before explicit approval.
- [ ] v2 endpoint / staged production build passes all authentication tests.
- [ ] Written backup, documented traffic-drain plan, rollback owner and window.
