# HideDex X / Twitter verification — production runbook (2026-10-12)

## Public post format
Wallet connection immediately produces a public post ID of `HDX-` plus the last 10 lowercase hexadecimal characters of the wallet address (example: `HDX-1234567f12`). There are NO padded zeros and no registration-sequence numbers in the public post. It is a wallet-derived display tag, NOT an independently guaranteed globally unique code or proof of wallet ownership.

The actual Supabase `x_verification_code` remains an internal, persistent sequence-issued enrollment code for signed registrations. It is not displayed in the X post, never changes on reconnect, and must not be replaced in existing registrations. A Copy Post click must not sign/register/award points; actual Submit retains the existing wallet signature and duplicate-registration checks.

Example X post (owner's literal text, blank lines and punctuation are unchanged except for the example wallet-derived ID):
```text
Hidedex  Perp is Coming .



Get Free 0.1 to 10 points



For now access being given few people soon, but don't worry, you will get it soon.



Early Access is open. Hidedex.com 

HDX-1234567f12



Go fill  X  Gamil wallet and wait for your total volume and point .
```

Copy Post and Post on X use the same text immediately after wallet connection; they do not register a wallet or sign anything. X users must publish from the X username they later enroll. A public post is NOT access authorization. HideDex never automatically publishes or deletes posts and does not verify X without owner review.

## Owner manual verification
1. Only use the authorized Supabase SQL Editor to view `x_verification_status = 'pending'` registrations. Don't publicly disclose wallet addresses, Gmail, or private registration records.
2. Visit the real public X post authored by the registered `x_username`. Match the literal `HDX-` suffix against `right(wallet_address, 10)`, with full saved wallet identity and enrolled username cross-checked by the operator. **The public last-10 suffix can theoretically collide, so suffix matching alone is insufficient for identifying the correct row.** A copied post or a screenshot alone must not be treated as wallet ownership proof; the enrollment wallet signature is separate.
3. After manually checking the exact registered wallet row, owner may mark `x_verification_status` verified using the internal DB `x_verification_code` and full wallet address to select exactly that row; ensure post URL is valid.
4. Public users must not be able to update X verification. Verification is independent from trading access and point/volume assignment.

```sql
-- OPERATOR EXAMPLE ONLY: replace placeholders after verifying the author and exact registration.
UPDATE public.hidedex_early_access
SET x_verification_status = 'verified',
    x_verified_at = now(),
    x_post_url = 'https://x.com/example/status/123456789'
WHERE x_verification_code = 'HDX-00000003'  -- INTERNAL enrollment code (not posted)
  AND wallet_address = '0x0000000000000000000000000000001234567f12'  -- example full address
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
