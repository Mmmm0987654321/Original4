# HideDex — trading security hardening (2026-11-20)

Scope: Preserve existing screens, trade controls, leverage, fees, history, wallet connector and user experience.

## Fixed in this version
- HIGH: Stored Hyperliquid agent private key and address were accepted without verifying derived key consistency. Reject mismatched/partial credentials, preserve valid existing legacy keys.
- HIGH: Concurrent ensureAgentKey calls could initialize different agent records. Share the in-flight initialization promise and wait before clearing or rotating.
- HIGH: Connected-wallet signed actions now check live official Hyperliquid extraAgents owner approvals and expiry, and abort when the connected wallet changed during authorization.
- HIGH: Spot market CLOSE no longer falls back to stale browser prices. Match the current exact official spot universe/context and fail closed if unavailable, preserving user-specified sell size, fees and slippage.
- MEDIUM: Serverless candle route bounds the actual upstream historical time range to interval multiplied by requested limit, not just the returned array length.
- Automated regression tests for these invariants plus previous trade, Time Machine, privacy, bulk action and public candle tests run in the build.

## Remaining risks, not claimed fixed
- A compromised same-origin script/browser extension can still misuse device-agent credentials. Real isolation needs architectural changes and independent security review.
- Strict script-src CSP enforcement would break existing inline Analytics/polyfills without compatible nonces or hashes. Existing CSP stays in place; no blanket unsafe compatibility changes.
- Existing Perpetual Close and Spot Close price-deviation caps remain; liquidity and execution testing needed before changing them.
- Signed HIP-3 JIT collateral transfers may occur before a later price-verification step; moving that lifecycle must be reviewed to avoid breaking orders.
- Distributed WAF/rate limits, signed receipts reconciliation, real wallet/mobile E2E, exchange authorization revocation, and dependencies need separate testing.
- This code audit is not a penetration test or certification.

## Release gate
Preview tests + build, check exact Git SHA, verify production domain and market API responses. Never place a real signed order for automated verification.
