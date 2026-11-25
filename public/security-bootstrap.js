
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('js', new Date());
      gtag('config', 'G-7KED32PF7E');
    

      (function() {
        if (typeof window !== 'undefined') {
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
    
