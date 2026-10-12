# HideDex X / Twitter verification — production runbook (2026-10-12)

## Public post format
When a wallet connects, the server-side `proof` endpoint returns a persistent Supabase `x_verification_code`, reserving one if this is a new wallet. No signature is required just to copy the post. Signed Submit and its checks remain separate. The code is used only as an X-post reference; it does not authorize wallet ownership, trading access, or points.

The public X post ID is the server-issued sequence code (example `HDX-00000001`) immediately followed by the connected wallet's last **three** lowercase hexadecimal characters (example `ee7`). The resulting posted ID is `HDX-00000001ee7`. Do not hardcode the example; each wallet gets its own persistent code. Both **Copy Post** and **Post on X** must use the same `xPostText`. Their preview boxes stay compact (3 rows, scroll within).

Exact owner text, spaces, and line breaks (NBSP after `Hidedex.com` preserved):
```text
Hidedex  Perp is Coming .

Get Free 0.1 to 10 points

For now access being given few people soon, but don't worry, you will get it soon.



Early Access is open. Hidedex.com 
HDX-00000001ee7



Go fill  X  Gamil wallet and wait for your total volume and point .
```

## Owner manual verification
1. From the authorized Supabase database, find the signed registration row and its exact wallet address, `x_username`, and internal `x_verification_code`.
2. Visit the actual public X post from the same registered X username. Compare the posted code plus last three wallet characters to the server code and registered wallet. A post alone never proves wallet ownership, and an unregistered wallet must not be X verified.
3. Only authorized owner/admin may update X verification for the exact registered row after inspection. X verification never itself grants access, points, or trading permission. No public self-verify endpoint.
4. Signing, immutable one-time points, volume data and trading approval rules are unchanged.

```sql
-- Example for manual use by an authorized operator only.
UPDATE public.hidedex_early_access
SET x_verification_status = 'verified',
    x_verified_at = now(),
    x_post_url = 'https://x.com/example/status/123456789'
WHERE x_verification_code = 'HDX-00000001'
  AND wallet_address = '0x0000000000000000000000000000000000000ee7'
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
