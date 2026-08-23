/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface BuilderConfig {
  builderAddress: string | null;
  builderFeeTenthsBps: number | null; // e.g. 10 = 1 bps (0.01%)
  enabled: boolean;
}

export interface NetworkConfig {
  environment: 'mainnet' | 'testnet';
  apiUrl: string;
  wsUrl: string;
}

export interface BackendConfig {
  network: NetworkConfig;
  builder: BuilderConfig;
  sessionTimeoutMs: number;
}

export class ConfigService {
  private static instance: ConfigService | null = null;
  private config: BackendConfig;

  private constructor() {
    this.config = {
      network: {
        environment: (process.env.VITE_HYPERLIQUID_ENV as 'mainnet' | 'testnet') || 'mainnet',
        apiUrl: process.env.VITE_HYPERLIQUID_API_URL || 'https://api.hyperliquid.xyz',
        wsUrl: process.env.VITE_HYPERLIQUID_WS_URL || 'wss://api.hyperliquid.xyz/ws',
      },
      builder: {
        builderAddress:
          process.env.VITE_BUILDER_ADDRESS ||
          '0xa985010C2949c55e0bda6006855C66Ca087f533e',
        builderFeeTenthsBps:
          process.env.VITE_BUILDER_FEE_TENTHS_BPS
            ? Number(process.env.VITE_BUILDER_FEE_TENTHS_BPS)
            : 25, // 25 tenths-bps = 0.025%
        enabled: true,
      },
      sessionTimeoutMs: 24 * 60 * 60 * 1000, // 24 hours default
    };
  }

  public static getInstance(): ConfigService {
    if (!ConfigService.instance) {
      ConfigService.instance = new ConfigService();
    }
    return ConfigService.instance;
  }

  public getConfig(): BackendConfig {
    return { ...this.config };
  }

  public getBuilderConfig(): BuilderConfig {
    return { ...this.config.builder };
  }

  public updateBuilderConfig(builderConfig: Partial<BuilderConfig>): void {
    this.config.builder = {
      ...this.config.builder,
      ...builderConfig,
      enabled: Boolean(builderConfig.builderAddress ?? this.config.builder.builderAddress),
    };
  }

  public getNetworkConfig(): NetworkConfig {
    return { ...this.config.network };
  }

  public updateNetworkConfig(networkConfig: Partial<NetworkConfig>): void {
    this.config.network = {
      ...this.config.network,
      ...networkConfig,
    };
  }
}

export const configService = ConfigService.getInstance();
