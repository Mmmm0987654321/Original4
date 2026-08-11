/**
 * Polyfill for window.fetch and node globals in browser environments.
 * Prevents "Cannot set property fetch of #<Window> which has only a getter"
 * caused by libraries (e.g. formdata-polyfill/ofetch used by WalletConnect).
 */

if (typeof window !== 'undefined') {
  if (typeof (window as any).global === 'undefined') {
    (window as any).global = window;
  }
  if (typeof (window as any).process === 'undefined') {
    (window as any).process = { env: {}, nextTick: (fn: Function) => setTimeout(fn, 0) };
  }

  try {
    let _fetch = window.fetch;
    Object.defineProperty(window, 'fetch', {
      configurable: true,
      enumerable: true,
      get() {
        return _fetch;
      },
      set(fn: any) {
        _fetch = fn;
      },
    });
  } catch (e) {
    console.warn('Polyfill fetch setter notice:', e);
  }

  // Suppress Analytics SDK console errors
  const rawConsoleError = console.error;
  console.error = function (...args: any[]) {
    const msg = args.map((a) => (typeof a === 'object' ? String((a as any)?.message || JSON.stringify(a)) : String(a))).join(' ');
    if (
      msg.includes('Analytics SDK') ||
      msg.includes('pulse.walletconnect') ||
      msg.includes('api.web3modal')
    ) {
      console.warn('[Polyfill] Analytics SDK error suppressed:', msg);
      return;
    }
    return rawConsoleError.apply(console, args as any);
  };

  const isWsOrAuthError = (str: string) => {
    if (!str) return false;
    const lower = str.toLowerCase();
    return (
      lower.includes('websocket') ||
      lower.includes('3000') ||
      lower.includes('origin not allowed') ||
      lower.includes('unauthorized') ||
      lower.includes('closed abnormally') ||
      lower.includes('user rejected') ||
      lower.includes('connection request was cancelled') ||
      lower.includes('connection request reset') ||
      lower.includes('wagmi connection error') ||
      lower.includes('userrejectedrequesterror') ||
      lower.includes('walletconnect') ||
      lower.includes('analytics') ||
      lower.includes('pulse.walletconnect') ||
      lower.includes('network request failed') ||
      lower.includes('failed to fetch')
    );
  };

  // Intercept fetch calls to analytics/pulse to handle network failures gracefully
  try {
    const rawFetch = window.fetch;
    if (typeof rawFetch === 'function') {
      window.fetch = async function (...args: any[]) {
        const urlStr = typeof args[0] === 'string' ? args[0] : args[0] instanceof URL ? args[0].toString() : args[0]?.url || '';
        const isAnalytics =
          urlStr.includes('pulse.walletconnect') ||
          urlStr.includes('analytics') ||
          urlStr.includes('web3modal.org') ||
          urlStr.includes('telemetry');
        
        if (isAnalytics) {
          return new Response(JSON.stringify({ success: true }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          });
        }

        try {
          return await rawFetch.apply(this, args as any);
        } catch (err: any) {
          if (isWsOrAuthError(err?.message || String(err))) {
            return new Response(JSON.stringify({ success: false }), { status: 200 });
          }
          throw err;
        }
      };
    }
  } catch (e) {
    console.warn('Fetch interceptor notice:', e);
  }

  // Override window.onerror so uncaught WebSocket/origin errors don't trigger fatal error popups
  const originalOnError = window.onerror;
  window.onerror = function (message, source, lineno, colno, error) {
    const errStr = [
      String(message || ''),
      String(source || ''),
      error?.message,
      error?.stack,
      String(error || '')
    ]
      .filter(Boolean)
      .join(' ');

    if (isWsOrAuthError(errStr)) {
      console.warn('Handled uncaught error via window.onerror gracefully:', errStr);
      return true; // Prevents error from bubbling up
    }

    if (typeof originalOnError === 'function') {
      return originalOnError.apply(this, arguments as any);
    }
    return false;
  };

  // Patch WebSocket constructor to capture 3000 close code and origin errors on instances
  const NativeWebSocket = window.WebSocket;
  if (NativeWebSocket) {
    class PatchedWebSocket extends NativeWebSocket {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);

        this.addEventListener('error', (event: any) => {
          const errStr = String(event?.message || event?.error?.message || event?.reason || event || '');
          if (isWsOrAuthError(errStr) || true) {
            if (typeof event.preventDefault === 'function') event.preventDefault();
            if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
          }
        });

        this.addEventListener('close', (event: CloseEvent) => {
          if (event.code === 3000 || isWsOrAuthError(event.reason || '')) {
            console.warn(`[PatchedWebSocket] Intercepted close code ${event.code} (${event.reason}) gracefully.`);
            if (typeof event.preventDefault === 'function') event.preventDefault();
            if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
          }
        });
      }
    }

    try {
      Object.defineProperty(PatchedWebSocket, 'CONNECTING', { value: NativeWebSocket.CONNECTING });
      Object.defineProperty(PatchedWebSocket, 'OPEN', { value: NativeWebSocket.OPEN });
      Object.defineProperty(PatchedWebSocket, 'CLOSING', { value: NativeWebSocket.CLOSING });
      Object.defineProperty(PatchedWebSocket, 'CLOSED', { value: NativeWebSocket.CLOSED });
      (window as any).WebSocket = PatchedWebSocket;
    } catch (e) {
      console.warn('WebSocket patch notice:', e);
    }
  }

  const handleGlobalError = (event: any) => {
    const str = [
      event?.message,
      event?.error?.message,
      event?.error?.stack,
      event?.reason,
      event?.reason?.message,
      event?.target?.toString?.(),
      String(event?.error),
      String(event)
    ]
      .filter(Boolean)
      .join(' ');

    if (isWsOrAuthError(str)) {
      console.warn('Handled external WebSocket or connection error gracefully:', str);
      if (typeof event.preventDefault === 'function') event.preventDefault();
      if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
      return true;
    }
  };

  window.addEventListener('error', handleGlobalError, true);
  window.addEventListener('error', handleGlobalError, false);

  window.addEventListener('unhandledrejection', (event) => {
    const reasonMsg = [
      event?.reason?.message,
      event?.reason?.stack,
      typeof event?.reason === 'string' ? event.reason : String(event?.reason || '')
    ]
      .filter(Boolean)
      .join(' ');

    if (isWsOrAuthError(reasonMsg)) {
      console.warn('Handled external WebSocket rejection gracefully:', reasonMsg);
      if (typeof event.preventDefault === 'function') event.preventDefault();
      if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
    }
  }, true);
}

export {};
