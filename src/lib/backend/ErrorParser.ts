/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface BackendErrorDetails {
  code: string;
  message: string;
  httpStatus?: number;
  retryable: boolean;
  rawError?: any;
}

export class ErrorParser {
  /**
   * Parses unknown error into normalized BackendErrorDetails
   */
  public static parse(error: any): BackendErrorDetails {
    if (error?.name === 'AbortError' || error?.message?.includes('timeout')) {
      return {
        code: 'NETWORK_TIMEOUT',
        message: 'Hyperliquid request timed out. Please check network connection.',
        retryable: true,
        rawError: error,
      };
    }

    if (error?.status === 429 || error?.message?.includes('Rate limit')) {
      return {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Hyperliquid rate limit reached. Retrying automatically...',
        httpStatus: 429,
        retryable: true,
        rawError: error,
      };
    }

    if (error?.status >= 500) {
      return {
        code: 'EXCHANGE_SERVER_ERROR',
        message: `Hyperliquid server error (${error.status}). Server temporarily unavailable.`,
        httpStatus: error.status,
        retryable: true,
        rawError: error,
      };
    }

    const msg = error?.message || String(error);

    if (msg.toLowerCase().includes('signature') || msg.toLowerCase().includes('invalid sig')) {
      return {
        code: 'INVALID_SIGNATURE',
        message: 'Invalid signature. Check wallet session or signing key.',
        retryable: false,
        rawError: error,
      };
    }

    if (msg.toLowerCase().includes('insufficient margin') || msg.toLowerCase().includes('margin')) {
      return {
        code: 'INSUFFICIENT_MARGIN',
        message: 'Exchange rejected: Insufficient account margin to place order.',
        retryable: false,
        rawError: error,
      };
    }

    if (msg.toLowerCase().includes('post-only') || msg.toLowerCase().includes('crossed')) {
      return {
        code: 'POST_ONLY_CROSSED',
        message: 'Exchange rejected: Post-only order would immediately cross market price.',
        retryable: false,
        rawError: error,
      };
    }

    return {
      code: 'EXCHANGE_REJECT',
      message: msg || 'Exchange operation failed.',
      retryable: false,
      rawError: error,
    };
  }

  /**
   * Executes a fetch request with timeout and exponential backoff retry strategy
   */
  public static async executeWithRetry<T>(
    fn: (signal: AbortSignal) => Promise<T>,
    options: { maxRetries?: number; timeoutMs?: number; baseDelayMs?: number } = {}
  ): Promise<T> {
    const maxRetries = options.maxRetries ?? 3;
    const timeoutMs = options.timeoutMs ?? 10000;
    const baseDelayMs = options.baseDelayMs ?? 500;

    let lastError: any;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const result = await fn(controller.signal);
        clearTimeout(timer);
        return result;
      } catch (err: any) {
        clearTimeout(timer);
        lastError = err;
        const parsed = this.parse(err);

        if (!parsed.retryable || attempt === maxRetries) {
          throw parsed;
        }

        // Exponential backoff with jitter
        const delay = baseDelayMs * Math.pow(2, attempt) + Math.random() * 200;
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    throw this.parse(lastError);
  }
}
