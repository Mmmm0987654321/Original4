/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ExchangeConfig {
  exchangeId: string;
  exchangeName: string;
  restBaseUrl: string;
  wsBaseUrl: string;
  network: "mainnet" | "testnet" | "devnet";
  featureFlags: {
    enableSpot: boolean;
    enablePerps: boolean;
    enableWebSockets: boolean;
    enableGaslessTrading: boolean;
    isDemoMode: boolean;
  };
}

class ConfigurationManager {
  private config: ExchangeConfig;

  constructor() {
    const metaEnv = (import.meta as any).env || {};
    this.config = {
      exchangeId: "hyperliquid_mainnet",
      exchangeName: "Hyperliquid Mainnet",
      restBaseUrl: metaEnv.VITE_EXCHANGE_REST_URL || "https://api.hyperliquid.xyz",
      wsBaseUrl: metaEnv.VITE_EXCHANGE_WS_URL || "wss://api.hyperliquid.xyz/ws",
      network: "mainnet",
      featureFlags: {
        enableSpot: true,
        enablePerps: true,
        enableWebSockets: true,
        enableGaslessTrading: true,
        isDemoMode: false,
      },
    };
  }

  public getConfig(): ExchangeConfig {
    return { ...this.config };
  }

  public getFeatureFlag(key: keyof ExchangeConfig["featureFlags"]): boolean {
    return this.config.featureFlags[key];
  }

  public updateConfig(newConfig: Partial<ExchangeConfig>): void {
    this.config = {
      ...this.config,
      ...newConfig,
      featureFlags: {
        ...this.config.featureFlags,
        ...(newConfig.featureFlags || {}),
      },
    };
  }
}

export const ConfigManager = new ConfigurationManager();
