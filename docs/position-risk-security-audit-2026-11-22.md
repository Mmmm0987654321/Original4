# HideDex Position Risk and Security Review — 22 November 2026

## Scope and release policy
User screenshot shows two open positions but only the HYPE card is fully readable. Do not place trades or change wallets to test. Current work only updates the read-only Hyperliquid position metric mapping and its existing display: trade signing, leverage, margin allocation, order sizing, TP/SL, close/cancel buttons and fee logic are untouched. Security/database access was inspected read-only.

## Screenshot reconciliation (0.13 HYPE LONG, Cross 10x)
- Entry price: 78.629 USD/HYPE; mark 62.349 USD/HYPE.
- Signed position: +0.13 HYPE, entry notional 10.22177 USD, current notional 8.10537 USD.
- Unrealized P&L: (62.349−78.629)×0.13 = −2.11640 USD, displayed −$2.12 correctly.
- Margin displayed $0.81; current notional ÷ 10 ≈ $0.810537. This is exchange-reported marginUsed, not proof of the full cross-margin collateral.
- ROI around −261% is mathematically consistent with signed P&L ÷ exchange-reported marginUsed. It is not the account loss percentage.
- Liquidation 37.161 was provided by the venue snapshot but was not independently verified against the private pool/cross equity. It is dynamic, can change with other positions/funding, and is not an execution guarantee.

## Confirmed rendering bug fixed
The Hyperliquid adapter never assigned `pos.marginRatio`, but the position card used `pos.marginRatio !== undefined ? pos.marginRatio : 0`, yielding a false green "0.00%" risk label for every Hyperliquid position. This is a dangerous display claim. The card now shows "—" and "Not provided by exchange" unless a valid nonnegative margin-ratio metric is actually available. No invented 0% risk, and no guessed per-position ratio for Cross/Unified/Portfolio margin.

## Additional display integrity fixes
- The position-size USD hint previously meant **entry** notional but looked like current value. It now clearly states **Now** and **Entry** (exchange mark/entry respectively).
- `liquidationPx` missing/invalid previously looked like "None", implying the position had no liquidation risk. It now displays unavailable when there is no positive venue-reported value.
- `marginUsed`, mark, entry, ROI or P&L missing/invalid should not be silently presented as actual $0/0%. The Hyperliquid mapping records availability flags; its terminal card emits em dashes where necessary. Actual zero P&L is still displayed as zero.
- Calculation retains signed P&L formula, official snapshot fallback if live mark is temporarily missing, and official snapshot ROE fallback if live ROE cannot be computed. No changes to exchange operation and execution.

## Read-only database/security findings
- Connected Supabase project `nqlzjregtvjspescfqcn` currently has 10 tables with RLS enabled, and no direct SELECT/INSERT/UPDATE permissions for the anon role on examined tables. 5 public RPC functions examined also lack anon/authenticated EXECUTE; a security-definer function was not public-executable. No reason to weaken RLS or rewrite permissions.
- Supabase security advisor reports INFO notices that RLS has no policies for those tables; intentionally restricted service-role-only records can have this state. It is not a confirmed SQL injection.
- Existing wallet signing security and mainnet price checks were reviewed in prior audits; no live signing, penetration attempt, traffic flood or private-wallet access occurred. An independent security assessment remains required.
- Known pending high-risk areas include client-side agent signing-key exposure to malicious same-origin code/extensions, strict script CSP compatibility, exact account-level liquidation/cross margin validation, exchange receipt reconciliation and distributed WAF. They are NOT claimed fixed here.

## Regression tests
`npm run test:position-integrity` includes screenshot exact HYPE values, short-side sign, missing-vs-true-zero metrics, source fallback, and UI labels. Existing build runs open trading, bulk-safety, market-security, live candle validation, Time Machine, privacy and main production build. Release preview only after all pass.
