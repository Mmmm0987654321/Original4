import { privateKeyToAccount } from "viem/accounts";

/** Pure credential and exchange-authorisation checks; no network/browser access. */
export function isAgentKeyPairConsistent(privateKey: string | null, address: string | null): boolean {
  if (!privateKey || !address ||
      !/^0x[0-9a-fA-F]{64}$/.test(privateKey) ||
      !/^0x[0-9a-fA-F]{40}$/.test(address)) return false;
  try {
    return privateKeyToAccount(privateKey as `0x${string}`).address.toLowerCase() === address.toLowerCase();
  } catch {
    return false;
  }
}

/** A remote extraAgents result is authoritative for the given connected owner. */
export function isAgentAuthorizedForWallet(
  agentAddress: string,
  authorized: readonly { address: string; validUntil: number | null }[],
  now = Date.now(),
): boolean {
  if (!/^0x[0-9a-fA-F]{40}$/.test(agentAddress) || !Array.isArray(authorized)) return false;
  return authorized.some(entry =>
    entry && typeof entry.address === "string" &&
    /^0x[0-9a-fA-F]{40}$/.test(entry.address) &&
    entry.address.toLowerCase() === agentAddress.toLowerCase() &&
    (entry.validUntil === null || (Number.isFinite(entry.validUntil) && entry.validUntil > now))
  );
}
