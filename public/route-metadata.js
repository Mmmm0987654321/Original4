
      (function () {
        var routeInfo = {"/introduction":["HideDex Introduction","Explore HideDex's open Spot and Perpetual trading interface, live charts, wallet controls, and risk management tools."],"/exchange-info":["HideDex Exchange Listing Information","Verifiable public project details, community references and gaps for exchange listing reviews."],"/exchange-api":["HideDex API and Integration Reference","Underlying Hyperliquid public information endpoints; no independent HideDex exchange API is claimed."],"/market-info":["HideDex Spot & Perpetual Market Information","Public information on Hyperliquid spot and perpetual markets and the source of live market data."],"/fees":["HideDex Trading Fees","HideDex builder-fee disclosure, underlying protocol trading fees and payment-method limitations."],"/docs":["HideDex Documentation","Official guides to connecting wallets, Spot and Perpetual trading, order controls, fees, account security and troubleshooting."],"/resources":["Partners & Resources","Independent crypto directories and other useful public references for HideDex."],"/whitepaper":["HideDex Whitepaper","Vision, Hyperliquid trading infrastructure, user control, HIDE token roadmap and planned airdrop."],"/terms":["Terms of Service","Terms for using HideDex and its wallet-connected Spot and Perpetual trading interface."],"/risk":["Trading Risk Disclosure","Risks of Spot and leveraged Perpetual trading through HideDex."],"/privacy":["Privacy Policy","How HideDex handles wallet data, historical account records, website analytics and browser settings."],"/about":["About HideDex","Learn what HideDex does, how the trading interface works and what privacy controls can and cannot do."],"/contact":["Contact HideDex","How to reach the HideDex support team and report security issues safely."],"/markets":["HideDex Trading Markets","Learn about HideDex Spot and Perpetual markets, order types, wallet authorization and trading risks."],"/faq":["HideDex FAQ","Answers about HideDex wallet connections, trading access, protocol fees and privacy features."]};
        var path = window.location.pathname.toLowerCase().replace(/\/+$/, "") || "/";
        var info = Object.prototype.hasOwnProperty.call(routeInfo, path) ? routeInfo[path] : (path === "/time-machine" ? ["Trade Time Machine","Explore historical take-profit and stop-loss outcomes with HideDex Trade Time Machine. Use completed market candles for free, read-only trading research."] : null);
        // Nonexistent SPA paths must not become indexable copies of the homepage.
        // Recognized wallet/trading deep links remain accessible unchanged.
        var tradingDeepLink = /^\/(?:trade|spot|perp|dashboard|portfolio|funds|analytics|account|profile|settings|support|legal|referral|referrals|leaderboard|orders|order-history|order_history|trade-history|trade_history|funding-history|funding_history|twap-history|twap_history|positions|points|vaults)(?:\/|$)/.test(path);
        if (path !== "/" && !info && !tradingDeepLink) {
          var robotsTag = document.head.querySelector('meta[name="robots"]');
          if (robotsTag) robotsTag.setAttribute("content", "noindex, follow");
        }
        var canonical = "https://www.hidedex.com" + (info ? path : "/");
        var link = document.head.querySelector('link[rel="canonical"]') || document.createElement("link");
        link.rel = "canonical";
        link.href = canonical;
        if (!link.parentNode) document.head.appendChild(link);

        if (!info) return;
        document.title = info[0] + " | HideDex";
        var updateMeta = function (selector, value) {
          var element = document.head.querySelector(selector);
          if (element) element.setAttribute("content", value);
        };
        updateMeta('meta[name="description"]', info[1]);
        updateMeta('meta[property="og:title"]', document.title);
        updateMeta('meta[property="og:description"]', info[1]);
        updateMeta('meta[property="og:url"]', canonical);
        updateMeta('meta[name="twitter:title"]', document.title);
        updateMeta('meta[name="twitter:description"]', info[1]);
        updateMeta('meta[name="twitter:url"]', canonical);
        var jsonLd = document.getElementById("hidedex-site-structured-data");
        if (jsonLd) {
          try {
            var data = JSON.parse(jsonLd.textContent);
            var graph = data["@graph"];
            if (Array.isArray(graph)) {
              var page = graph.find(function (entry) { return entry["@type"] === "WebPage"; });
              if (page) {
                page["@id"] = canonical + "#webpage";
                page.url = canonical;
                page.name = document.title;
                page.description = info[1];
                jsonLd.textContent = JSON.stringify(data);
              }
            }
          } catch (ignored) { /* Metadata never blocks the visible app. */ }
        }
      })();
    
