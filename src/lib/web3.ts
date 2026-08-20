/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  connect,
  disconnect,
  getAccount,
  getBalance,
  getConnectors,
  readContract,
  reconnect,
  switchChain,
  watchAccount,
  watchChainId,
  signMessage,
  signTypedData,
} from 'wagmi/actions';
import { formatUnits } from 'viem';
import { wagmiConfig, WALLETCONNECT_PROJECT_ID, appKit } from './wagmi';

export interface WalletAccount {
  address: string;
  chainId: number;
  providerType: 'injected' | 'walletconnect' | 'phantom' | 'metamask' | string;
  isConnected: boolean;
}

export interface WalletState {
  connected: boolean;
  address: string;
  walletType: 'MetaMask' | 'Rabby' | 'Coinbase' | 'WalletConnect' | 'Injected' | 'ReadOnly' | 'Phantom' | null;
  chainId: number;
  error: string | null;
  isSimulated: boolean;
  connectorName?: string;
}

const SUPPORTED_NETWORKS: Record<number, { name: string; symbol: string; rpcUrl: string; explorer: string }> = {
  42161: {
    name: 'Arbitrum One',
    symbol: 'ETH',
    rpcUrl: 'https://arb1.arbitrum.io/rpc',
    explorer: 'https://arbiscan.io',
  },
  1: {
    name: 'Ethereum Mainnet',
    symbol: 'ETH',
    rpcUrl: 'https://cloudflare-eth.com',
    explorer: 'https://etherscan.io',
  },
  137: {
    name: 'Polygon Mainnet',
    symbol: 'POL',
    rpcUrl: 'https://polygon-rpc.com',
    explorer: 'https://polygonscan.com',
  },
  10: {
    name: 'Optimism',
    symbol: 'ETH',
    rpcUrl: 'https://mainnet.optimism.io',
    explorer: 'https://optimistic.etherscan.io',
  },
  8453: {
    name: 'Base',
    symbol: 'ETH',
    rpcUrl: 'https://mainnet.base.org',
    explorer: 'https://basescan.org',
  },
};

export const USDC_CONTRACTS: Record<number, string[]> = {
  42161: [
    '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', // Arbitrum Native USDC
    '0xFF970A61A04b1cA14834A43f5dE4533eBDDB5CC8', // Arbitrum USDC.e
  ],
  1: [
    '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', // Ethereum Mainnet USDC
  ],
  137: [
    '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359', // Polygon Native USDC
    '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174', // Polygon USDC.e
  ],
  10: [
    '0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85', // Optimism Native USDC
    '0x7F5c764cBc14f9669B88837ca1490cca17c31607', // Optimism USDC.e
  ],
  8453: [
    '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', // Base Native USDC
  ],
};

export const NETWORKS = SUPPORTED_NETWORKS;

export class Web3Manager {
  private state: WalletState = {
    connected: false,
    address: '',
    walletType: null,
    chainId: 42161,
    error: null,
    isSimulated: false,
  };

  private listeners: ((state: WalletState) => void)[] = [];
  private unwatchAccount?: () => void;
  private unwatchChainId?: () => void;

  constructor() {
    if (typeof window !== 'undefined') {
      this.initWagmiListeners();
      // Auto reconnect saved wagmi session on startup
      reconnect(wagmiConfig).catch((err) => {
        console.debug('Wagmi reconnect note:', err);
      });
    }
  }

  private initWagmiListeners() {
    // Sync initial account state
    const currentAccount = getAccount(wagmiConfig);
    if (currentAccount.isConnected && currentAccount.address) {
      this.state = {
        connected: true,
        address: currentAccount.address,
        walletType: (currentAccount.connector?.name as any) || 'Injected',
        chainId: currentAccount.chainId || 42161,
        error: null,
        isSimulated: false,
        connectorName: currentAccount.connector?.name,
      };
    }

    // Unwatch existing if re-initialized
    if (this.unwatchAccount) this.unwatchAccount();
    if (this.unwatchChainId) this.unwatchChainId();

    // Listen to account changes (connecting, disconnecting, account switching)
    this.unwatchAccount = watchAccount(wagmiConfig, {
      onChange: (account) => {
        if (account.isConnected && account.address) {
          const typeName = account.connector?.name?.toLowerCase().includes('metamask')
            ? 'MetaMask'
            : account.connector?.name?.toLowerCase().includes('rabby')
            ? 'Rabby'
            : account.connector?.name?.toLowerCase().includes('coinbase')
            ? 'Coinbase'
            : account.connector?.name?.toLowerCase().includes('walletconnect')
            ? 'WalletConnect'
            : 'Injected';

          this.state = {
            connected: true,
            address: account.address,
            walletType: typeName,
            chainId: account.chainId || 42161,
            error: null,
            isSimulated: false,
            connectorName: account.connector?.name,
          };
          this.saveSession();
          this.notify();
        } else if (account.isDisconnected) {
          // Only reset if we were connected via wagmi (preserve read-only sync if set)
          if (this.state.walletType !== 'ReadOnly') {
            this.state = {
              connected: false,
              address: '',
              walletType: null,
              chainId: 42161,
              error: null,
              isSimulated: false,
            };
            this.clearSession();
            this.notify();
          }
        }
      },
    });

    // Listen to network changes
    this.unwatchChainId = watchChainId(wagmiConfig, {
      onChange: (chainId) => {
        if (this.state.connected) {
          this.state.chainId = chainId;
          this.saveSession();
          this.notify();
        }
      },
    });
  }

  public subscribe(callback: (state: WalletState) => void) {
    this.listeners.push(callback);
    callback({ ...this.state });
    return () => {
      this.listeners = this.listeners.filter((cb) => cb !== callback);
    };
  }

  private notify() {
    this.listeners.forEach((cb) => cb({ ...this.state }));
  }

  private saveSession() {
    if (typeof window === 'undefined') return;
    localStorage.setItem(
      'aether_web3_session',
      JSON.stringify({
        connected: this.state.connected,
        address: this.state.address,
        walletType: this.state.walletType,
        chainId: this.state.chainId,
        isSimulated: false,
        timestamp: Date.now(),
      })
    );
  }

  public restoreSession(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      const raw = localStorage.getItem('aether_web3_session');
      if (!raw) return false;
      const data = JSON.parse(raw);
      
      // Enforce 30-day session freshness window
      const maxAgeMs = 30 * 24 * 60 * 60 * 1000;
      if (data.timestamp && Date.now() - data.timestamp > maxAgeMs) {
        console.warn('[Web3Manager] Stale wallet session detected. Clearing cached session.');
        this.clearSession();
        return false;
      }

      if (data.connected && data.address && data.address.startsWith('0x') && data.address.length === 42) {
        this.state = {
          connected: true,
          address: data.address,
          walletType: data.walletType || 'ReadOnly',
          chainId: data.chainId || 42161,
          error: null,
          isSimulated: false,
        };
        this.notify();
        return true;
      }
    } catch (e) {
      console.warn('[Web3Manager] Failed to restore cached session:', e);
    }
    return false;
  }

  private clearSession() {
    if (typeof window === 'undefined') return;
    localStorage.removeItem('aether_web3_session');
  }

  public isInstalled(type: 'MetaMask' | 'Rabby' | 'Coinbase' | 'WalletConnect' | 'Phantom'): boolean {
    if (typeof window === 'undefined') return false;
    if (type === 'WalletConnect') return !!WALLETCONNECT_PROJECT_ID;
    if (type === 'MetaMask') return !!(window as any).ethereum;
    if (type === 'Rabby') return !!(window as any).ethereum?.isRabby;
    if (type === 'Coinbase') return !!(window as any).ethereum?.isCoinbaseWallet;
    if (type === 'Phantom') return !!(window as any).phantom?.ethereum || !!(window as any).solana;
    return !!(window as any).ethereum;
  }

  public async connect(
    walletType: 'MetaMask' | 'Rabby' | 'Coinbase' | 'WalletConnect' | 'Injected' | 'ReadOnly' | 'Phantom',
    forceSimulate: boolean = false,
    customAddress?: string
  ): Promise<WalletState> {
    this.state.error = null;

    // Read-only Sync Mode
    if (walletType === 'ReadOnly' || (customAddress && customAddress.trim())) {
      const addr = (customAddress || '').trim();
      if (!addr.startsWith('0x') || addr.length < 10) {
        throw new Error('Please enter a valid EVM address starting with 0x...');
      }
      this.state = {
        connected: true,
        address: addr,
        walletType: 'ReadOnly',
        chainId: 42161,
        error: null,
        isSimulated: false,
      };
      this.saveSession();
      this.notify();
      return this.state;
    }

    // WalletConnect or Mobile connection: launch official Reown AppKit modal
    if (walletType === 'WalletConnect') {
      try {
        await appKit.open();
        const account = getAccount(wagmiConfig);
        if (account.isConnected && account.address) {
          this.state = {
            connected: true,
            address: account.address,
            walletType: 'WalletConnect',
            chainId: account.chainId || 42161,
            error: null,
            isSimulated: false,
            connectorName: account.connector?.name,
          };
          this.saveSession();
          this.notify();
          return this.state;
        }
        return this.state;
      } catch (err: any) {
        console.warn('AppKit modal notice:', err);
      }
    }

    // Injected / Extension / In-App Browser (Bitget Wallet, MetaMask, Rabby, Coinbase, OKX, Trust Wallet, etc.)
    const hasInjected = typeof window !== 'undefined' && !!(window as any).ethereum;

    if (hasInjected) {
      try {
        const connectors = getConnectors(wagmiConfig);
        let targetConnector = connectors.find((c) => {
          const type = (c as any).type?.toLowerCase() || '';
          const name = c.name.toLowerCase();
          const id = c.id.toLowerCase();
          if (walletType === 'MetaMask') return id.includes('metamask') || name.includes('metamask');
          if (walletType === 'Rabby') return id.includes('rabby') || name.includes('rabby');
          if (walletType === 'Coinbase') return id.includes('coinbase') || name.includes('coinbase');
          if (walletType === 'Phantom') return id.includes('phantom') || name.includes('phantom');
          return type === 'injected' || id.includes('injected') || name.includes('injected');
        });

        if (!targetConnector) {
          targetConnector = connectors.find((c) => (c as any).type === 'injected' || c.id.includes('injected') || c.name.toLowerCase().includes('injected'));
        }

        if (targetConnector) {
          const res = await connect(wagmiConfig, {
            connector: targetConnector,
            chainId: 42161 as any,
          });

          if (res && res.accounts && res.accounts.length > 0) {
            const isBitget = (window as any).bitkeep?.ethereum || (window as any).isBitKeep;
            const detectedName = isBitget ? 'Bitget Wallet' : targetConnector.name;
            this.state = {
              connected: true,
              address: res.accounts[0],
              walletType,
              chainId: res.chainId || 42161,
              error: null,
              isSimulated: false,
              connectorName: detectedName,
            };
            this.saveSession();
            this.notify();
            return this.state;
          }
        }
      } catch (injectedErr: any) {
        console.warn('Injected connector attempt failed, opening AppKit modal fallback:', injectedErr);
      }
    }

    // Fallback: Open Reown AppKit Modal (Supports Bitget, Trust, MetaMask, OKX, Coinbase, Phantom, 300+ wallets)
    try {
      await appKit.open();
      const account = getAccount(wagmiConfig);
      if (account.isConnected && account.address) {
        this.state = {
          connected: true,
          address: account.address,
          walletType,
          chainId: account.chainId || 42161,
          error: null,
          isSimulated: false,
          connectorName: account.connector?.name,
        };
        this.saveSession();
        this.notify();
        return this.state;
      }
      return this.state;
    } catch (e: any) {
      console.warn(`Wagmi connection result for ${walletType}:`, e?.message || e);
      let msg = e?.message || 'Connection failed.';

      if (e?.name === 'UserRejectedRequestError' || msg.toLowerCase().includes('rejected') || msg.toLowerCase().includes('user denied') || msg.toLowerCase().includes('reset')) {
        msg = 'Connection request was cancelled in your wallet.';
      }
      this.state.error = msg;
      this.notify();
      throw new Error(msg);
    }
  }

  public async switchNetwork(chainId: number): Promise<boolean> {
    if (!this.state.connected) return false;
    if (this.state.walletType === 'ReadOnly') {
      this.state.chainId = chainId;
      this.saveSession();
      this.notify();
      return true;
    }

    try {
      if (typeof window !== "undefined" && (window as any).ethereum) {
        try {
          const hexChainId = "0x" + chainId.toString(16);
          await (window as any).ethereum.request({
            method: "wallet_switchEthereumChain",
            params: [{ chainId: hexChainId }]
          });
        } catch (ethErr: any) {
          if (ethErr?.code === 4902 || ethErr?.message?.includes("Unrecognized chain")) {
            try {
              await (window as any).ethereum.request({
                method: "wallet_addEthereumChain",
                params: [{
                  chainId: "0x" + chainId.toString(16),
                  chainName: "Arbitrum One",
                  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
                  rpcUrls: ["https://arb1.arbitrum.io/rpc"],
                  blockExplorerUrls: ["https://arbiscan.io/"]
                }]
              });
            } catch (addErr) {
              console.warn("Could not add chain:", addErr);
            }
          }
        }
      }

      await switchChain(wagmiConfig, { chainId: chainId as any });
      this.state.chainId = chainId;
      this.saveSession();
      this.notify();
      return true;
    } catch (err: any) {
      console.error('Failed to switch chain via wagmi:', err);
      return false;
    }
  }

  public async fetchRealBalance(address?: string): Promise<{ formatted: string; symbol: string; value: bigint }> {
    const targetAddress = address || this.state.address;
    if (!targetAddress) return { formatted: '0.00', symbol: 'ETH', value: 0n };

    try {
      const bal = await getBalance(wagmiConfig, {
        address: targetAddress as `0x${string}`,
        chainId: (this.state.chainId || 42161) as any,
      });
      const formatted = formatUnits(bal.value, bal.decimals);
      return {
        formatted: parseFloat(formatted).toFixed(4),
        symbol: bal.symbol,
        value: bal.value,
      };
    } catch (e) {
      console.error('Error fetching balance:', e);
      return { formatted: '0.00', symbol: 'ETH', value: 0n };
    }
  }

  public async fetchUsdcBalance(address?: string, chainIdOverride?: number): Promise<number> {
    const targetAddress = address || this.state.address;
    if (!targetAddress) return 0;

    const chainId = chainIdOverride || this.state.chainId || 42161;
    const tokenAddresses = USDC_CONTRACTS[chainId] || USDC_CONTRACTS[42161];

    let totalUsdc = 0;

    // Direct Public RPC Fetch for Arbitrum One to guarantee reading USDC balance in Trust Wallet or any in-app browser
    if (chainId === 42161) {
      try {
        const paddedAddr = targetAddress.toLowerCase().replace("0x", "").padStart(64, "0");
        const callData = "0x70a08231" + paddedAddr;
        const rpcUrls = ["https://arb1.arbitrum.io/rpc", "https://arbitrum.llamarpc.com"];

        for (const tokenAddr of tokenAddresses) {
          for (const rpcUrl of rpcUrls) {
            try {
              const res = await fetch(rpcUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  jsonrpc: "2.0",
                  id: 1,
                  method: "eth_call",
                  params: [{ to: tokenAddr, data: callData }, "latest"]
                })
              });
              const data = await res.json();
              if (data && data.result && data.result !== "0x" && data.result !== "0x0") {
                const rawBal = BigInt(data.result);
                const val = parseFloat(formatUnits(rawBal, 6));
                if (!isNaN(val) && val > 0) {
                  totalUsdc += val;
                  break;
                }
              }
            } catch {
              /* ignore individual RPC errors */
            }
          }
        }
        if (totalUsdc > 0) {
          return parseFloat(totalUsdc.toFixed(2));
        }
      } catch (rpcErr) {
        console.warn("Public Arbitrum RPC check note:", rpcErr);
      }
    }

    // Direct Web3 window.ethereum eth_call check if available (instant on connected wallet)
    if (typeof window !== "undefined" && (window as any).ethereum) {
      try {
        const paddedAddr = targetAddress.toLowerCase().replace("0x", "").padStart(64, "0");
        const callData = "0x70a08231" + paddedAddr; // balanceOf(address)
        for (const tokenAddr of tokenAddresses) {
          try {
            const resHex = await (window as any).ethereum.request({
              method: "eth_call",
              params: [{ to: tokenAddr, data: callData }, "latest"]
            });
            if (resHex && resHex !== "0x" && resHex !== "0x0") {
              const rawBal = BigInt(resHex);
              const val = parseFloat(formatUnits(rawBal, 6));
              if (!isNaN(val) && val > 0) {
                totalUsdc += val;
              }
            }
          } catch {
            /* ignore individual token call error */
          }
        }
        if (totalUsdc > 0) {
          return parseFloat(totalUsdc.toFixed(2));
        }
      } catch (windowEthErr) {
        console.warn("Direct eth_call for USDC balance read note:", windowEthErr);
      }
    }

    const erc20Abi = [
      {
        type: 'function',
        name: 'balanceOf',
        stateMutability: 'view',
        inputs: [{ name: 'account', type: 'address' }],
        outputs: [{ name: '', type: 'uint256' }],
      },
      {
        type: 'function',
        name: 'decimals',
        stateMutability: 'view',
        inputs: [],
        outputs: [{ name: '', type: 'uint8' }],
      },
    ] as const;

    for (const tokenAddr of tokenAddresses) {
      try {
        const rawBal = (await readContract(wagmiConfig, {
          address: tokenAddr as `0x${string}`,
          abi: erc20Abi,
          functionName: 'balanceOf',
          args: [targetAddress as `0x${string}`],
          chainId: chainId as any,
        } as any)) as bigint;

        let decimals = 6;
        try {
          const decRes = (await readContract(wagmiConfig, {
            address: tokenAddr as `0x${string}`,
            abi: erc20Abi,
            functionName: 'decimals',
            chainId: chainId as any,
          } as any)) as number;
          if (typeof decRes === 'number' || typeof decRes === 'bigint') {
            decimals = Number(decRes);
          }
        } catch {
          decimals = 6;
        }

        if (rawBal && rawBal > 0n) {
          const formatted = parseFloat(formatUnits(rawBal, decimals));
          if (!isNaN(formatted) && formatted > 0) {
            totalUsdc += formatted;
          }
        }
      } catch (e) {
        console.warn(`Error reading USDC token balance for ${tokenAddr}:`, e);
      }
    }

    return parseFloat(totalUsdc.toFixed(2));
  }

  public async fetchWalletBalances(address?: string): Promise<{ nativeEth: string; usdc: number }> {
    const targetAddress = address || this.state.address;
    if (!targetAddress) return { nativeEth: '0.0000', usdc: 0 };

    const [ethRes, usdcVal] = await Promise.all([
      this.fetchRealBalance(targetAddress),
      this.fetchUsdcBalance(targetAddress),
    ]);

    return {
      nativeEth: ethRes.formatted,
      usdc: usdcVal,
    };
  }

  public async signUserMessage(message: string): Promise<string> {
    const wagmiAccount = getAccount(wagmiConfig);
    const accountAddress = this.state.address || wagmiAccount?.address;
    if (!accountAddress) {
      throw new Error('Please connect an active Web3 wallet to sign messages.');
    }
    return await signMessage(wagmiConfig, {
      account: accountAddress as `0x${string}`,
      message,
    });
  }

  public async signEIP712TypedData(domain: any, types: any, primaryType: string, message: any): Promise<string> {
    const wagmiAccount = getAccount(wagmiConfig);
    const account = (this.state.address || wagmiAccount?.address || message.account || message.user) as `0x${string}`;
    if (!account) {
      throw new Error('Please connect an active Web3 wallet to sign typed data.');
    }

    const activeChainId = this.state.chainId || wagmiAccount?.chainId || 42161;
    const updatedDomain = {
      ...domain,
      chainId: domain.chainId || activeChainId,
    };

    // Attempt 1: Standard Wagmi signTypedData
    try {
      return await signTypedData(wagmiConfig, {
        account,
        domain: updatedDomain,
        types,
        primaryType,
        message,
      });
    } catch (err1: any) {
      console.warn('Wagmi signTypedData failed, attempting direct provider eth_signTypedData_v4 fallback:', err1);

      // Attempt 2: Direct window.ethereum eth_signTypedData_v4 call
      if (typeof window !== 'undefined' && (window as any).ethereum) {
        try {
          const provider = (window as any).ethereum;

          const domainFields = [
            updatedDomain.name ? { name: 'name', type: 'string' } : null,
            updatedDomain.version ? { name: 'version', type: 'string' } : null,
            updatedDomain.chainId ? { name: 'chainId', type: 'uint256' } : null,
            updatedDomain.verifyingContract && updatedDomain.verifyingContract !== '0x0000000000000000000000000000000000000000'
              ? { name: 'verifyingContract', type: 'address' }
              : null,
          ].filter(Boolean);

          const fullTypes = {
            EIP712Domain: domainFields,
            ...types,
          };

          const sanitizedMessage = { ...message };
          for (const key in sanitizedMessage) {
            if (typeof sanitizedMessage[key] === 'bigint') {
              sanitizedMessage[key] = sanitizedMessage[key].toString();
            }
          }

          const typedDataPayload = JSON.stringify({
            domain: updatedDomain,
            types: fullTypes,
            primaryType,
            message: sanitizedMessage,
          });

          const signature = await provider.request({
            method: 'eth_signTypedData_v4',
            params: [account, typedDataPayload],
          });

          if (signature) return signature;
        } catch (err2: any) {
          console.warn('eth_signTypedData_v4 fallback failed:', err2);
          throw err2;
        }
      }

      throw err1;
    }
  }

  public async disconnect() {
    try {
      await disconnect(wagmiConfig);
    } catch (e) {
      // Ignore disconnect error
    }
    this.state = {
      connected: false,
      address: '',
      walletType: null,
      chainId: 42161,
      error: null,
      isSimulated: false,
    };
    this.clearSession();
    this.notify();
  }

  public async openAppKitModal() {
    try {
      await appKit.open();
    } catch (e) {
      console.warn('AppKit open modal error:', e);
    }
  }

  public getState(): WalletState {
    return { ...this.state };
  }

  private get currentAccount(): WalletAccount | null {
    if (!this.state.connected || !this.state.address) return null;
    return {
      address: this.state.address,
      chainId: this.state.chainId,
      providerType: this.state.walletType || 'injected',
      isConnected: this.state.connected,
    };
  }

  public getConnectedAccount(): WalletAccount | null {
    return this.currentAccount;
  }

  public isConnected(): boolean {
    return Boolean(this.currentAccount && this.currentAccount.isConnected);
  }
}

export const web3Manager = new Web3Manager();
export const web3Service = web3Manager;

