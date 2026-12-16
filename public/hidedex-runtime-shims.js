(function() {
        if (typeof window !== 'undefined') {
          // Pinned Zod 4.6.7 reads this shared configuration on module load.
          // Disable Function/eval JIT probes before the wallet bundle starts.
          // Keep strict CSP: never enable unsafe-eval to hide a violation.
          var zodConfig = window.__zod_globalConfig;
          if (!zodConfig || typeof zodConfig !== 'object') zodConfig = {};
          zodConfig.jitless = true;
          window.__zod_globalConfig = zodConfig;
          if (typeof window.global === 'undefined') {
            window.global = window;
          }
          if (typeof window.process === 'undefined') {
            window.process = { env: {}, nextTick: function(fn) { setTimeout(fn, 0); } };
          }
          try {
            var _fetch = window.fetch;
            Object.defineProperty(window, 'fetch', {
              configurable: true,
              enumerable: true,
              get: function() { return _fetch; },
              set: function(fn) { _fetch = fn; }
            });
          } catch (e) {
            console.warn('Fetch setter patch error:', e);
          }
        }
      })();
