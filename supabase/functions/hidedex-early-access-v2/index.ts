// Versioned Edge entrypoint for safe rollout.
// Keep the existing /functions/v1/hidedex-early-access deployment untouched
// until every old frontend is migrated off the unsigned status contract.
// Bundling this module executes Deno.serve from the reviewed shared handler.
import "../hidedex-early-access/index.ts";
