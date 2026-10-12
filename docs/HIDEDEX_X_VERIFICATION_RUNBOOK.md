# HideDex X / Twitter verification — production runbook (2026-10-12)

## Public post format
After verified wallet signature and successful waitlist enrollment, Supabase assigns one globally unique code: `HDX-00000001`, `HDX-00000002`, etc. The number is minted by a non-cycling PostgreSQL sequence and is NOT a password or signing credential. It never changes, not even on reconnect or when a user does not post. Only successfully enrolled wallets receive an ID. Earlier enrolled wallets were backfilled with different IDs.

Example post (the server ID plus wallet last 3 characters, with last 10 shown for review):
```
HideDex Perp is coming.
Get free 0.1 to 12 points.
Early Access is open! Limited access now; more soon.
Join https://www.hidedex.com · @hidedex_com
Enter X username + Gmail, connect wallet; check volume & points.
HDX-00000003f12 · Wallet …1234567f12
```

The UI shows Copy Post beside the X username after X, Gmail and wallet are complete. Its click triggers the existing wallet-signed registration, saves the server code once, and copies this text when browser permissions allow. The normal Submit action remains. If wallet signing invalidates clipboard access, use the Copy Post button again on the saved result card. Code and account verification stay independent from points and access approval.

The user copies or opens an X compose URL. The user MUST publish the post from the exact X account they registered. The system cannot post or delete without external X authorization. After review the user may delete their own post. No X API, scraping or auto approval is claimed.

## Owner manual verification
1. In Supabase SQL Editor, only an authorized operator should list `x_verification_status = 'pending'` rows. These contain a wallet address, claimed X username and unique code; DO NOT expose Gmail or full row publicly.
2. Visit the account `https://x.com/<registered_handle_without_at>`. Find the PUBLIC post authored by exactly that handle. Compare the exact one-time code and registered X username; the last 3 and last 10 wallet characters are cross-checks, not sufficient proof alone. A screenshot alone or a post by an impersonator does not prove ownership.
3. Once the post is found, run the parameterized SQL pattern below with the exact matched code, X username and post link. Replace all placeholders BEFORE running it; NEVER use user-provided links blindly.
4. No public API action can set `x_verification_status`. Only your privileged Supabase SQL/editor role does so.
5. Reconnect to the site: user sees Verified. Original `access_status`, `points_status`, wallet volume and saved points remain unchanged.

```sql
-- Example for manual use; replace the three placeholders and verify post first:
UPDATE public.hidedex_early_access
SET x_verification_status = 'verified',
    x_verified_at = now(),
    x_post_url = 'https://x.com/example/status/123456789'
WHERE x_verification_code = 'HDX-00000003'
  AND x_username = '@example'
  AND right(wallet_address,10) = '1234567f12'
  AND x_verification_status = 'pending'
RETURNING x_verification_code, x_verification_status;
```

Rules: Full wallet remains in DB, not in X post (only the last 10 characters). X verification is separate from Early Access approval and verified wallet-volume points; it does NOT grant trading. X handles are unique in registration to prevent multiple wallets claiming one X account. Anyone can see public proof codes; never treat a code as authentication. Supabase has RLS with no public direct table access; Edge function keeps existing signature and nonce checks.

## Existing and new signups
Do not overwrite existing access permissions or point awards. Existing enrollees keep their points/volumes and receive unique codes with X status pending; staff verifies if desired. Invalid/broken exchange-volume checks remain pending, not fake awarded points. No automatic X deletion is available.

## Potential follow-up
If user wants to submit a post URL and trigger operator review automatically, add a wallet-signed evidence endpoint and a private authenticated reviewer panel. Do not create a public `verify_x` endpoint without strong admin identity/authentication.

## Registration uniqueness and points
The form shows X username, Gmail, then wallet, and one Connect Wallet button below. The database rejects duplicate wallets, X handles (case-insensitive), and Gmail inboxes (including +tags and dots). Original X/email/wallet/code fields are immutable after registration; a non-cycling sequence never recycles proof IDs. X manual status is independent of waitlist access and verified total exchange volume/points. Gmail uniqueness does not prove inbox ownership. Do not grant trading or points based on public post codes.

## Verified registration rules
The real server points tiers run from 0.1 up to 12; public X copy reflects this range. One registration is allowed per wallet, per case-insensitive X handle, and per canonical Gmail inbox (aliases like dots and plus tags cannot be reused). An X post is manually reviewed from the claimed account; copying or publishing it never automatically verifies the user.
