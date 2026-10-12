# HideDex X / Twitter verification — production runbook (2026-10-12)

## Public post format
On wallet connection, the existing Supabase Edge `proof` action reserves a persistent, server-issued `x_verification_code` for the wallet without a signature. For already enrolled wallets it returns the saved code; for new wallets it reserves a unique code using the protected sequence. This code is not a wallet signature, X approval, trading access, or points. The signed Submit action remains the only enrollment route and reuses that same code.

Both Copy Post and Post on X use the exact same `xPostText` generated from the server code plus the last **three** lowercase wallet-address characters. Never hardcode a sample code for all wallets. User-supplied post whitespace, punctuation and wording must remain intact.

Example post (sample unique server code `HDX-00000001` + sample wallet suffix `f12`):
```text
Hidedex  Perp is Coming .



Get Free 0.1 to 10 points



For now access being given few people soon, but don't worry, you will get it soon.



Early Access is open. Hidedex.com 

HDX-00000001f12



Go fill  X  Gamil wallet and wait for your total volume and point .
```

Copy Post never signs, registers or awards points. The user's X post must be published manually from the actual registered username. The post and its code do not prove wallet ownership; wallet-signed registration remains mandatory before approval. The website does not auto-post, delete, or self-verify X posts. Do not expose extra explanatory text beneath the registered X Post on X button.

## Owner manual verification
1. An authorized owner can review `x_verification_status='pending'` records in Supabase without publicly disclosing users' wallets, Gmail addresses, or registration data.
2. Find a public X post authored by the claimed registered `x_username`. Match the exact `x_verification_code` plus the last three wallet characters against the post, and cross-check the signed registration's actual wallet address. The posted code/suffix alone is NOT wallet ownership proof.
3. Only an authorized owner may mark the matching enrolled row as verified after inspecting the real X post and checking the author and wallet details. Never let clients directly set `x_verification_status`.
4. X verification never grants trading access or points by itself.

```sql
-- Authorized operator example only; fill and validate all placeholders first.
UPDATE public.hidedex_early_access
SET x_verification_status = 'verified',
    x_verified_at = now(),
    x_post_url = 'https://x.com/example/status/123456789'
WHERE x_verification_code = 'HDX-00000001' -- sequence-issued DB code, without wallet suffix
  AND wallet_address = '0x0000000000000000000000000000000000000f12' -- sample full wallet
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
