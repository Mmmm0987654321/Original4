# HideDex — exchange data provenance and security assessment
Date: 2026-11-19
Scope: Review of the current GitHub source for Hyperliquid, Lighter and Aster connectors, Time Machine, browser signing, client authorization, server candle route, security headers and selected XSS sinks. This is NOT a penetration test, production attestation or certification.

## Confirmed sources (code inspection)
| Feature | Trading/data source | Meaning |
|---|---|---|
| Hyperliquid market ticker, mark price, orderbook | `wss://api.hyperliquid.xyz/ws`, `https://api.hyperliquid.xyz/info` | Public real-time exchange data, subject to latency |
| Hyperliquid Spot and Perp order submission | `https://api.hyperliquid.xyz/exchange` via signed agent SDK exchange.order | Real signed exchange orders; on-chain/exchange receipts determine fills |
| Hyperliquid account/positions/open orders | Public info API keyed to connected wallet | Exchange reported, not locally fabricated, if wallet is valid |
| Lighter market feed / candles / order data | `https://mainnet.zklighter.elliot.ai` and official websocket | Separate mainnet data |
| Lighter orders | Lighter signer and `createMarketOrder`/`createLimitOrder` | Real signed venue submission; confirmation/status still required |
| Aster markets and fills | `https://fapi.asterdex.com`, `https://sapi.asterdex.com` | Aster exchange endpoints and signed owner/agent requests |
| Time Machine history | Coinbase USD spot public candles | Historical research only, NOT actual Perp price/fills |

These are architecture facts from source, **not evidence that every individual live browser message or order fill was independently validated**.

## Findings and fixes in this change
1. **HIGH, fixed in UI order preparation:** Hyperliquid Perp market/trigger orders previously trusted a provided browser `referencePx` and skipped a fresh exchange read. Now require a fresh official metadata/asset-context quote for the exact market; stale or materially divergent UI quotes stop before the order request.
2. **HIGH, fixed in UI order preparation:** Hyperliquid Spot market orders previously fell back to caller-supplied price when quote refresh failed and matched context using a potentially missing `coin` property. Now match the official spot universe/context, require a fresh valid price and compare against displayed quote.
3. **MEDIUM, fixed in UI order preparation:** Lighter market orders now compare user-visible reference with the fresh official catalog price; stale or missing references reject. Explicit Limit orders remain user-priced.
4. **MEDIUM, fixed in API validation:** Candle `limit` now must be an integer in [1, 5000] to reduce abuse/accidental huge queries.
6. **HIGH, deployment gap addressed:** Baseline production returned HTTP 404 for `/api/candles/BTC` even though `server.ts` defined an Express handler. Vercel's Vite build did not publish that Express route. A separate `/api/candles/[coin].ts` Vercel Function now validates market identity via official Hyperliquid metadata and returns real OHLC; it never calls an order endpoint. Preview endpoint and production routing must be checked before marking this live. Main trading charts may still use direct upstream endpoints.
5. **MEDIUM, partially mitigated:** Content Security Policy now disallows inline HTML event attributes via `script-src-attr 'none'`. This is **not a full script-src allowlist** and does not alone stop all XSS attacks.

## Remaining risks / future follow-up (not fixed)
- **HIGH: Browser agent key and same-origin XSS risk.** Hyperliquid device-agent signing key is AES-GCM encrypted but the decrypting WebCrypto key and ciphertext live in the same browser origin. A malicious same-origin script/browser extension can abuse the session; client-only key storage is not an isolation boundary.
- **HIGH: Missing strict script-src CSP.** Current CSP blocks frames/objects but has no enforced nonce/hash-based script allowlist. Need a wallet/Web3-compatible CSP and tests on Android/Reown/Aster/Lighter before deployment.
- **HIGH: UI prices are never a trust boundary.** Local DevTools/extension can alter page output, and a compromised upstream origin can return false data. Exchange order signing, independent live market quotes and per-market metadata checks limit accidental stale-price execution; cannot prevent all same-origin script attacks.
- **HIGH: Bulk close at up to 4.5% price deviation.** Existing aggressive cap and partial-fill ambiguity need a separate risk-policy and real-liquidity review. Do not silently narrow it: trapped liquidation/close orders could be worse.
- **HIGH: Browser key lifecycle.** Hyperliquid key storage uses generic record IDs rather than owner-specific keys; setup validation currently checks the stored agent against the active wallet's authorized agents on Hyperliquid. Wallet switching, agent revocation and credential cleanup need dedicated tests.
- **MEDIUM: Public candle API throttling.** An in-memory rate limiter exists but is not mounted, and it would not be reliable across Vercel instances. Use provider-level WAF/distributed rate limiting with correct trusted IP strategy.
- **MEDIUM: Old Supabase signup service is still in the repository;** UI registration is disabled, but deployment and historical data access/RLS need a separate authenticated review. Referral services may rely on legacy records.
- **MEDIUM: Price updates could briefly be stale during network disconnects.** UI must show source/feed freshness and refuse new market orders when exchange confirmation is unavailable; current guard blocks unverified quotes but browser resume E2E is pending.
- **MEDIUM: Dependencies are pinned loosely for many packages.** Audit lockfile and transitive dependencies in CI and protect production branch.
- **MEDIUM: Weak/untrusted public analytics signals.** Displayed account data and marketing traffic are not proof of immutable exchange events. Confirm signed status and fills from official exchange APIs.

## Explicit non-claims
- No malicious actor, successful breach, stolen funds, or fake market feed was detected from this source review.
- There is no promise that anyone cannot alter prices visually on their own browser. Exchange settlement is controlled by matching engines, not HideDex's chart renderer.
- No live Spot/Perp order, cancellation, withdrawal or wallet signature was issued during these tests.
- Successful static tests and production builds do **not** prove defense against XSS, compromised dependencies, authorization bypass, API tampering or account takeovers.

## Release validation
Run `npm run test:public-candles`, `npm run test:market-security`, `npm run test:bulk-safety`, `npm run test:open-trading`, `npm run test:time-machine`, `npm run test:privacy-lock`, plus `npm run build`.
Preview build must pass first. After production, independently verify domain alias, exact commit and server runtime alerts.
