# HideDex security branch: rollout and rollback (manual; no production action)
 
Branch: `hidedex-security-fixes`. Do not merge or deploy production without owner approval.
 
## Breaking API contract
The `status_challenge` and `launch_challenge` responses now include a new `nonce` (UUID).
Callers must send that exact `nonce` **plus** the wallet's signed `signature` to
`status_authenticate` and `verify_launch`, respectively. The signed message
must match the originally received message; no client-generated nonce is accepted.
The existing HideDex points frontend sends the nonce. Verify any external/native
launch client against this contract before deploying; the repo has no such caller.
 
## Deployment order
1. Review this branch, CI and preview; test against a local mock (no user funds).
2. Inspect real Supabase tables/RPC grants and back up schema/data using admin tools.
3. In Supabase SQL Editor, run `supabase/hidedex_security_status_sessions_and_rate_limit.sql`.
   Existing `hidedex_security_check_quota` RPC is **not** modified or required
   by the new early-access Edge code. The new code uses only
   `hidedex_check_rate_limit`, which is created by this SQL.
4. Check tables `hidedex_early_access_status_challenges`,
   `hidedex_early_access_launch_challenges`,
   `hidedex_early_access_status_sessions` and `hidedex_api_rate_limit`.
   Confirm RLS is enabled, and anonymous/authenticated roles have no direct
   access to the new tables or RPC. Test concurrent quota in staging.
5. Deploy the reviewed `hidedex-early-access` Edge function **only after**
   SQL; ensure gateway supplies a trusted client-IP header and test actual
   `status_challenge` and `launch_challenge` on staging first.
6. Run the new frontend in Vercel preview. Test matching wallet-signature
   login, two concurrent challenges for the same wallet, wrong signature,
   expiry, replay and wallet switching, plus charts/orders read-only.
7. Only after explicit owner approval, merge/deploy production. Report-Only
   CSP must remain report-only until observed hosts are accounted for.
 
## Rollback
- Before any live release, record the existing Edge function version, Vercel
  production deployment and DB schema revision.
- If status/launch verification fails, immediately restore the **previous
  `hidedex-early-access` Edge function version** (via Supabase deployment
  history or redeploy saved source), and restore the **previous frontend
  deployment** if it was promoted. Re-enable only after both agree on
  challenge contract; do not restore one side and leave the other incompatible.
- The additive migration tables/RPC can remain installed after rollback.
  Do NOT truncate or drop tables/sessions during incident response.
- If rate-limit/metadata issues occur, inspect and correct trusted IP headers,
  grants and RPC while remaining on the previous Edge version.
- Vercel rollback: use an authorized admin `vercel rollback <last-known-good-deployment>`
  or Vercel dashboard; verify domains after rollback. Not performed in this task.
- Rollback requires coordination for any newly issued sessions; they expire after
  15 minutes and should not be treated as trading authorization.
 
## Limits and expected caveats
- Client IP determination depends on trusted reverse-proxy forwarding headers;
  verify actual Supabase Edge headers. A missing IP fails closed (503).
- IP-based limits can affect users sharing a NAT; IP+wallet quotas reduce false
  wallet-specific lockouts, but do not replace gateway WAF or account protection.
- Nonces are unique per request and independent of other requests.
- Enrollment's older `challenge`/`join` path still uses its legacy shared
  challenge store; this task intentionally focuses on status and launch.
- Browser CSP may reveal additional runtime-only hosts in Report-Only telemetry;
  review violations before considering enforcement.
