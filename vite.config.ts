import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    // Keep heavy wallet/chart libraries in independently cacheable chunks.
    // Non-home sections are additionally loaded on demand by App.tsx.
    build: {
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            const file = id.replace(/\\/g, '/');
            if (!file.includes('/node_modules/')) return;
            if (/\/node_modules\/(?:react|react-dom|scheduler)\//.test(file)) return 'react-runtime';
            if (file.includes('/node_modules/lucide-react/')) return 'icon-library';
            if (file.includes('/node_modules/klinecharts/')) return 'chart-engine';
            if (file.includes('/node_modules/recharts/') || file.includes('/node_modules/d3-')) return 'analytics-charts';
            if (file.includes('/node_modules/@reown/') || file.includes('/node_modules/@walletconnect/')) return 'wallet-connectors';
            if (file.includes('/node_modules/@privy-io/')) return 'wallet-auth';
            if (file.includes('/node_modules/viem/') || file.includes('/node_modules/ethers/')) return 'web3-core';
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
