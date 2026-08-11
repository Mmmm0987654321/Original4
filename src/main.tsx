import './polyfill.ts';

if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    if (
      event.reason &&
      (event.reason.toString?.().includes('Analytics SDK') ||
        event.reason.message?.includes('Analytics SDK') ||
        event.reason.message?.includes('pulse.walletconnect'))
    ) {
      event.preventDefault();
      event.stopPropagation();
    }
  });
}

import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import { WagmiProvider } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { wagmiConfig } from './lib/wagmi.ts';
import App from './App.tsx';
import ErrorBoundary from './components/common/ErrorBoundary.tsx';
import { LanguageProvider } from './lib/LanguageContext.tsx';
import { TrustShieldProvider } from './lib/TrustShieldManager.tsx';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <WagmiProvider config={wagmiConfig}>
        <QueryClientProvider client={queryClient}>
          <LanguageProvider>
            <TrustShieldProvider>
              <App />
            </TrustShieldProvider>
          </LanguageProvider>
        </QueryClientProvider>
      </WagmiProvider>
    </ErrorBoundary>
  </StrictMode>,
);

