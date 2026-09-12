export interface Candle {
  t: number;
  o: string;
  h: string;
  l: string;
  c: string;
  v: string;
}

export async function fetchCandles(
  coin: string,
  interval: string = "1h",
  limit: number = 100,
  startTime?: number,
  endTime?: number
): Promise<{
  candles: Candle[];
  coin: string;
  interval: string;
}> {
  const params =
    new URLSearchParams();

  params.set(
    "interval",
    interval
  );

  params.set(
    "limit",
    String(limit)
  );

  if (
    startTime !== undefined
  ) {
    params.set(
      "startTime",
      String(startTime)
    );
  }

  if (
    endTime !== undefined
  ) {
    params.set(
      "endTime",
      String(endTime)
    );
  }

  const response =
    await fetch(
      `/api/candles/${encodeURIComponent(
        coin
      )}?${params.toString()}`
    );

  if (!response.ok) {
    throw new Error(
      `Candle request failed: ${response.status}`
    );
  }

  return response.json();
}
