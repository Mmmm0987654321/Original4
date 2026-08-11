export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;

    if (!body || typeof body !== "object" || !body.action) {
      return res.status(400).json({ error: "Invalid exchange action payload structure." });
    }

    const response = await fetch("https://api.hyperliquid.xyz/exchange", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      return res.status(response.status).json(
        data && Object.keys(data).length > 0
          ? data
          : { error: `Hyperliquid L1 node returned HTTP ${response.status}` }
      );
    }

    return res.status(200).json(data);
  } catch (error: any) {
    console.error("[Vercel API Proxy] Hyperliquid /exchange proxy failure:", error);
    return res.status(502).json({
      error: "Failed to connect to Hyperliquid L1 node from server proxy.",
      details: error?.message || "Network error",
    });
  }
}
