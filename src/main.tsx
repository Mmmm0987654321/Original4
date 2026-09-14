import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PrivyProvider } from '@privy-io/react-auth';
import './lib/appKitConfig.ts';
import { WebSocketProvider } from './providers/WebSocketProvider.tsx';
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

const rawPrivyAppId = import.meta.env.VITE_PRIVY_APP_ID;
const privyAppId = typeof rawPrivyAppId === 'string' ? rawPrivyAppId.trim() : '';

if (!privyAppId) {
  throw new Error("VITE_PRIVY_APP_ID is not configured");
}

const rawPrivyClientId = import.meta.env.VITE_PRIVY_CLIENT_ID;
const privyClientId =
  typeof rawPrivyClientId === 'string' && rawPrivyClientId.trim().length > 0
    ? rawPrivyClientId.trim()
    : undefined;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <PrivyProvider
        appId={privyAppId}
        {...(privyClientId ? { clientId: privyClientId } : {})}
        config={{
          embeddedWallets: {
            ethereum: {
              createOnLogin: 'users-without-wallets',
            },
          },
          loginMethods: [
            "email",
            "google",
            "apple",
            "twitter",
          ],
          appearance: {
            theme: 'dark',
            accentColor: '#38bcfc',
          },
        }}
      >
        <QueryClientProvider client={queryClient}>
          <WebSocketProvider>
            <LanguageProvider>
              <TrustShieldProvider>
                <App />
              </TrustShieldProvider>
            </LanguageProvider>
          </WebSocketProvider>
        </QueryClientProvider>
      </PrivyProvider>
    </ErrorBoundary>
  </StrictMode>,
);
