// Configure patched Zod 4 before importing wallet and trading SDK modules.
// JIT compilation must stay disabled under HideDex's strict script CSP.
import { z } from "zod";
z.config({ jitless: true });
void import("./mountApp.tsx");
