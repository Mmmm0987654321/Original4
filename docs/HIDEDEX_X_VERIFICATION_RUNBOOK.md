# HideDex X / Twitter verification — production runbook (2026-10-12)

## Public post format
On wallet connection, the X post ID is immediately derived as `HDX-` plus the **last 10 hexadecimal characters of the connected wallet address**, converted to lowercase. It uses no sequence number or extra padding. Examples: `HDX-1234567f12`, or `HDX-0000000f12` only if those zeroes really appear in the wallet's last 10 characters. The public ID is not a proof of wallet ownership and not guaranteed globally unique across all possible wallets.

Supabase retains its own separate, immutable `x_verification_code` for signed Early Access registrations. The existing server-side challenge, signed Submit action, volume verification, points, X review status and trading authorization are unchanged; **the internal sequence-issued code is not placed in the public post**. Copy Post does not sign, register or award points.

Copy Post and Post on X both use the same source string `xPostText`; the owner's exact words, spaces and blank lines are preserved. Both post-preview textareas are intentionally compact (three rows, scrollable).

Sample public post (example last-10 wallet suffix `1234567f12`):
```text
Hidedex  Perp is Coming .



Get Free 0.1 to 10 points



For now access being given few people soon, but don't worry, you will get it soon.



Early Access is open. Hidedex.com 

HDX-1234567f12



Go fill  X  Gamil wallet and wait for your total volume and point .
```

## Owner manual verification
1. An authorized operator first finds the signed registration record in Supabase with the exact registered X username and full registered wallet address.
2. Locate the real X post authored by the registered username. The visible `HDX-` suffix must match `right(wallet_address, 10)` of the enrolled wallet. **The suffix alone is not unique or an ownership proof**. A user can copy another wallet's suffix into a post; manually match both the claimed account and the signed registration record.
3. Only the authorized operator may mark the exact matching row verified, using full `wallet_address` and the **internal** `x_verification_code` (not the public 10-character ID). No public self-verification is permitted.
4. X verification is independent of waitlist access, trading approval and verified exchange volume/points.

```sql
-- Operator-only EXAMPLE. Replace all placeholders after checking the real X author.
UPDATE public.hidedex_early_access
SET x_verification_status = 'verified',
    x_verified_at = now(),
    x_post_url = 'https://x.com/example/status/123456789'
WHERE x_verification_code = 'HDX-00000001' -- INTERNAL database code, NOT the posted ID
  AND wallet_address = '0x0000000000000000000000000000001234567f12' -- full exact enrolled wallet
  AND x_username = '@example'
  AND x_verification_status = 'pending'
RETURNING x_verification_code, x_verification_status;
```

## Existing and new signups
Do not overwrite existing access permissions or point awards. Existing enrollees keep their points/volumes and receive unique codes with X status pending; staff verifies if desired. Invalid/broken exchange-volume checks remain pending, not fake awarded points. No automatic X deletion is available.

## Potential follow-up
If user wants to submit a post URL and trigger operator review automatically, add a wallet-signed evidence endpoint and a private authenticated reviewer panel. Do not create a public `verify_x` endpoint without strong admin identity/authentication.

## Registration uniqueness and points
The form shows X username, Gmail, then wallet, and one Connect Wallet button below. The database rejects duplicate wallets, X handles (case-insensitive), and Gmail inboxes (including +tags and dots). Original X/email/wallet/code fields are immutable after registration; a non-cycling sequence never recycles proof IDs. X manual status is independent of waitlist access and verified total exchange volume/points. Gmail uniqueness does not prove inbox ownership. Do not grant trading or points based on public post codes.

## Verified registration rules
The real server points tiers run from 0.1 up to 12; the owner-specified public X copy intentionally says 0.1 to 10 and is not the authoritative award calculation. One registration is allowed per wallet, per case-insensitive X handle, and per canonical Gmail inbox (aliases like dots and plus tags cannot be reused). An X post is manually reviewed from the claimed account; copying or publishing it never automatically verifies the user.
