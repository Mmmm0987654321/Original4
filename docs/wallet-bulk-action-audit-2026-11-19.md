# HideDex wallet and bulk-trading controls: scoped security review

Date: 2026-11-19
Target: Hyperliquid, Lighter and Aster client-side bulk order UI.
Scope: Static source review and automated test/build; not a penetration test or proof of successful live exchange execution.

## Confirmed problems addressed in this change
1. **High: disconnected Close All button** was enabled on the Hyperliquid positions toolbar even without a verified wallet or positions. Gate it on verified connection, completed trading setup, a nonempty list, and a real callback.
2. **High: destructive modal survives wallet loss**. Reset all close/cancel/TPSL dialogs on disconnect and account switch. Mount the account panel per wallet address so an old modal cannot migrate to the next account.
3. **High: stale position, balance and order UI** could briefly show data from the previous wallet during query/UI state transitions. Do not expose cached entries in a disconnected terminal.
4. **High: Cancel All silently looked successful** if disconnected, or if an API error occurred: errors were caught and the confirmation's onConfirm resolved. Throw errors and keep the failure visible; reject invalid IDs before cancellations.
5. **High: partial Close All failure resolved normally**, allowing the modal to dismiss as if all positions closed. Throw an explicit partial-status error; require inspecting live positions.
6. **High: unknown/perpetual close failure was retried blindly**, despite possible exchange acceptance without a response. Unknown/timeout failures no longer automatically resend a close; only clear rate limiting may retry. Reduce-only remains enabled.
7. **High: async bulk action can outlive a wallet switch**. Check latest wallet identity before each Hyperliquid or Lighter write. Lighter confirmation dialogs now check signer wallet ownership.
8. **Medium: browser back-forward cache** could restore stale confirmation state. Reset confirmations on pageshow restoration.

## Additional risks found (not all resolved)
- **High: market-close order uses a 4.5% slippage cap** in src/lib/hyperliquid.ts. This is an existing aggressive max price deviation, NOT an actual guaranteed 4.5% fill. Tightening it affects order fills; requires explicit trading-policy review, venue precision and liquidity tests.
- **High: network ambiguity and partial venue fills** still require exchange read-back and reconciliation before user repeats a close; purely client-side UI cannot prove final execution.
- **Medium: mutable positions between refresh and submit** can cause stale-size rejection. Hyperliquid position close uses reduce-only, but read-before-write verification and E2E wallet testing are still useful.
- **Medium: a wallet provider can temporarily report stale connected/disconnected state** during mobile resumes. Existing app state verification and new dialog guard reduce risk but real Android WalletConnect tests remain.
- **Medium: single-order cancel / TP-SL modification and deposit/withdraw** are outside this bulk-modal patch. They need separate wallet-switch and failure-mode testing before being declared fully audited.
- **Known intentional: Aster Close All button** is currently disabled pending verified venue batch-close support; no fake batch close was enabled.
- **Not verified**: actual exchange execution, signed on-chain wallet prompts, mobile back-forward cache, API quota failures or simultaneous multi-device changes. All live wallet signatures/orders are intentionally excluded from automated tests.

## Verification / release gate
Run: npm run test:bulk-safety; npm run test:open-trading; npm run test:time-machine; npm run test:privacy-lock; npm run build.
Deploy preview first and promote only once build/test passes.
