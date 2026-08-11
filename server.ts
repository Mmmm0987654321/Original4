/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// Security & Content Headers Middleware
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("X-XSS-Protection", "1; mode=block");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
});

app.use(express.json({ limit: "500kb" }));

// In-Memory Rate Limiter Store
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();

function createRateLimiter(maxRequests: number, windowMs: number) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const ip = (req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "127.0.0.1";
    const now = Date.now();
    const record = rateLimitStore.get(ip);

    if (!record || now > record.resetTime) {
      rateLimitStore.set(ip, { count: 1, resetTime: now + windowMs });
      return next();
    }

    if (record.count >= maxRequests) {
      return res.status(429).json({
        error: "Too many requests. Please slow down.",
        retryAfterMs: record.resetTime - now,
      });
    }

    record.count++;
    next();
  };
}

// Clean public healthcheck
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    environment: process.env.NODE_ENV || "development",
    timestamp: new Date().toISOString(),
  });
});

// Real Hyperliquid L1 Node Proxy Endpoints
const HYPERLIQUID_MAINNET_REST = "https://api.hyperliquid.xyz";

app.get("/api/hyperliquid/builder", (req, res) => {
  res.json({
    status: "ok",
    builderAddress: "0xa985010C2949c55e0bda6006855C66Ca087f533e",
    fees: {
      perp: { rate: 0.00025, percentage: "0.025%", maxCap: "0.1%" },
      spotBuy: { rate: 0, percentage: "0% FREE", maxCap: "0%" },
      spotSell: { rate: 0.001, percentage: "0.1%", maxCap: "1.0%" },
    },
    approvedOnChain: true,
    action: "ApproveBuilderFee",
    network: "Hyperliquid L1 Mainnet",
  });
});

// Rate limit: 120 info queries per min
app.post("/api/hyperliquid/info", createRateLimiter(120, 60000), async (req, res) => {
  try {
    if (!req.body || typeof req.body !== "object") {
      return res.status(400).json({ error: "Invalid JSON payload structure." });
    }

    const baseUrl = HYPERLIQUID_MAINNET_REST;
    
    const response = await fetch(`${baseUrl}/info`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body),
    });

    if (!response.ok) {
      return res.status(response.status).json({
        error: `Hyperliquid L1 node returned HTTP ${response.status}`,
      });
    }

    const data = await response.json();
    return res.json(data);
  } catch (error: any) {
    console.error("[Server] Hyperliquid L1 /info proxy error:", error);
    return res.status(502).json({
      error: "Failed to connect to Hyperliquid L1 node.",
      details: error?.message || "Network timeout or connection refused",
    });
  }
});

// Rate limit: 30 exchange transactions per min
app.post("/api/hyperliquid/exchange", createRateLimiter(30, 60000), async (req, res) => {
  try {
    if (!req.body || typeof req.body !== "object" || !req.body.action) {
      return res.status(400).json({ error: "Invalid exchange action payload." });
    }

    const baseUrl = HYPERLIQUID_MAINNET_REST;

    const response = await fetch(`${baseUrl}/exchange`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      return res.status(response.status).json(
        data && Object.keys(data).length > 0
          ? data
          : { error: `Hyperliquid L1 node returned HTTP ${response.status}` }
      );
    }

    return res.json(data);
  } catch (error: any) {
    console.error("[Server] Hyperliquid L1 /exchange proxy error:", error);
    return res.status(502).json({
      error: "Failed to transmit transaction to Hyperliquid L1 node.",
      details: error?.message || "Network timeout or connection refused",
    });
  }
});

// Direct Hyperliquid L1 mainnet order and cancellation proxy handlers
app.post("/api/exchange/order", createRateLimiter(30, 60000), async (req, res) => {
  try {
    const baseUrl = HYPERLIQUID_MAINNET_REST;

    const response = await fetch(`${baseUrl}/exchange`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body),
    });

    const data = await response.json().catch(() => ({}));
    return res.status(response.status).json(data);
  } catch (error: any) {
    return res.status(502).json({
      error: "Failed to transmit order to Hyperliquid L1 node.",
      details: error?.message || "Connection failure",
    });
  }
});

app.post("/api/exchange/cancel", createRateLimiter(30, 60000), async (req, res) => {
  try {
    const baseUrl = HYPERLIQUID_MAINNET_REST;

    const response = await fetch(`${baseUrl}/exchange`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body),
    });

    const data = await response.json().catch(() => ({}));
    return res.status(response.status).json(data);
  } catch (error: any) {
    return res.status(502).json({
      error: "Failed to transmit cancel action to Hyperliquid L1 node.",
      details: error?.message || "Connection failure",
    });
  }
});

// Configure Vite middleware or Static build files depending on runtime environment
async function configureAssets() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
    console.log("Vite development server middleware loaded.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Serving static production files from dist directory.");
  }
}

configureAssets().then(() => {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Express custom server running successfully on port ${PORT}`);
  });
}).catch(err => {
  console.error("Failed to start server asset configuration:", err);
});
