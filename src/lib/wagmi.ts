import { WagmiAdapter } from '@reown/appkit-adapter-wagmi';
import { createAppKit } from '@reown/appkit/react';
import { arbitrum, mainnet, polygon, optimism, base } from '@reown/appkit/networks';

export const WALLETCONNECT_PROJECT_ID =
  (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_WALLETCONNECT_PROJECT_ID) ||
  (typeof window !== 'undefined' ? localStorage.getItem('walletconnect_project_id') || '' : '') ||
  'e36f4642eb489923b516cbf3f0dfd68e';

export const networks = [arbitrum, mainnet, polygon, optimism, base];

export const metadata = {
  name: 'Anonymous Liquid Exchange',
  description: 'Non-Custodial Decentralized Trading Terminal',
  url: typeof window !== 'undefined' ? window.location.origin : 'https://11deoj.vercel.app',
  icons: ['https://walletconnect.com/walletconnect-logo.png'],
};

export const wagmiAdapter = new WagmiAdapter({
  projectId: WALLETCONNECT_PROJECT_ID,
  networks,
});

export const wagmiConfig = wagmiAdapter.wagmiConfig;

export const appKit = createAppKit({
  adapters: [wagmiAdapter],
  networks: [arbitrum, mainnet, polygon, optimism, base],
  defaultNetwork: arbitrum,
  projectId: WALLETCONNECT_PROJECT_ID,
  metadata,
  allowUnsupportedChain: true,
  allWallets: 'SHOW',
  featuredWalletIds: [
    '4622a2b2d6af1c9844944291e5e7351a6aa24cd7b23099efac1b2fd875da31a0', // Trust Wallet
    'c57ca95b47569778a828d19178114f4db188b89b763c899ba0be274e97267d96', // MetaMask
    '163cd61b66fe6d05d0458421881682498e820065001a141a0e8d0dd9c661a9c1', // OKX Wallet
    '38f72004d07e9176b16a939e72b370a572737309fe2415be93008052b57d9600', // Bitget Wallet
    '8a0772a804a9b0860533f3cd93318b8f2af803fa54e580e0c812c3f87c473f32', // Binance Web3 Wallet
    'fd20dc426fb37566d803205b19bbc1d4096b248ac04548e3cfb6b3a38bd033aa', // Coinbase Wallet
    'a7977fc370815a5d2299c7b33396130748d2d23b9d628408d6433e14c1e45759', // Phantom
    '1ae92b26df026027582e052062f83196ed5e38d33d9475ff60083c2718991a38', // SafePal
    '20455438ef616e84283d2e13d4202e816a19f3865c36d523d4edd3e12d4538ed', // TokenPocket
    'c03372d8293700072005225328d6494295c90221b586b0d1222416b080523b12'  // Uniswap Wallet
  ],
  features: {
    analytics: false,
    email: false,
    socials: [],
    onramp: true,
    swaps: true,
  },
  themeMode: 'dark',
  themeVariables: {
    '--w3m-accent': '#6366f1',
    '--w3m-border-radius-master': '2px',
    '--w3m-z-index': 999999
  },
});



