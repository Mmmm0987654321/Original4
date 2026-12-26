import {StrictMode, Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import './lib/appKitConfig.ts';
import { WebSocketProvider } from './providers/WebSocketProvider.tsx';
import App from './App.tsx';
import ErrorBoundary from './components/common/ErrorBoundary.tsx';
import { LanguageProvider } from './lib/LanguageContext.tsx';
import { TrustShieldProvider } from './lib/TrustShieldManager.tsx';
import { migrateLegacyPrivacyPassword } from './lib/privacyPassword.ts';
import './index.css';
import { applyPreferencesToDOM, THEME_PROFILES } from './components/trading/TradingPreferencesModal.tsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

// Apply the real saved palette before React's first render. The App effects
// still synchronize later changes; they must never be responsible for the
// first visible paint (which previously flashed the legacy green palette).
if (typeof window !== 'undefined') {
  let themeId = 'light';
  let fontSize = 100;
  let headersFont = 'Inter';
  let numbersFont = 'JetBrains Mono';
  try {
    const saved = localStorage.getItem('pref_theme_id');
    // Light (white/blue) is the default for new visitors only.
    // Preserve every valid saved theme, including an explicitly chosen dark theme.
    if (saved && THEME_PROFILES.some(profile => profile.id === saved)) {
      themeId = saved;
    } else {
      localStorage.setItem('pref_theme_id', themeId);
    }
    localStorage.setItem('anon_theme',
      themeId === 'light' || themeId === 'mono-light' ? 'light' : 'dark');

    const savedPercent = localStorage.getItem('pref_font_size_percent');
    const legacySize = localStorage.getItem('pref_font_size');
    const parsedSize = savedPercent
      ? parseInt(savedPercent, 10)
      : legacySize === 'small' ? 85 : legacySize === 'large' ? 115
      : legacySize === 'xlarge' ? 130 : 100;
    fontSize = Number.isFinite(parsedSize) && parsedSize > 0 ? parsedSize : 100;
    headersFont = localStorage.getItem('pref_headers_font') || headersFont;
    numbersFont = localStorage.getItem('pref_numbers_font') || numbersFont;
  } catch {
    // Storage may be unavailable in restricted browsers; default to white/blue Light.
  }
  applyPreferencesToDOM(themeId, fontSize, headersFont, numbersFont);
}

// The legacy plaintext password must be migrated before any React panel renders.
void migrateLegacyPrivacyPassword().catch(()=>{}).finally(()=>{
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <WebSocketProvider>
            <LanguageProvider>
              <TrustShieldProvider>
                <Suspense fallback={<div role="status" style={{minHeight:'100vh',background:'var(--bg-main, #ffffff)',color:'var(--text-primary, #111827)',padding:'32px',fontFamily:'Arial,sans-serif'}}>Loading HideDex…</div>}>
                  <App />
                </Suspense>
              </TrustShieldProvider>
            </LanguageProvider>
          </WebSocketProvider>
        </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);
});
