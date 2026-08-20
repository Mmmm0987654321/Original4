/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  ExchangeClient,
  HttpTransport,
  InfoClient,
} from '@nktkas/hyperliquid';
import { SymbolConverter } from '@nktkas/hyperliquid/utils';
import type { AbstractViemLocalAccount } from '@nktkas/hyperliquid/signing';
import { web3Service } from '../web3';

/**
 * Thin wallet-bound wrapper around the Hyperliquid SDK ExchangeClient.
 *
 * The wallet adapter delegates EIP-712 signing to the application's existing
 * Wagmi/AppKit signing path.
 *
 * This service intentionally exposes no trading action of its own.
 */
export class HyperliquidExchangeClientService {
  private static instance: HyperliquidExchangeClientService | null = null;

  private readonly transport: HttpTransport;
  private readonly infoClient: InfoClient;
  private exchangeClient: ExchangeClient | null = null;
  private boundAddress: `0x${string}` | null = null;
  private symbolConverter: SymbolConverter | null = null;

  private constructor() {
    this.transport = new HttpTransport({
      isTestnet: false,
      timeout: 15000,
    });
    this.infoClient = new InfoClient({
      transport: this.transport,
    });
  }

  public static getInstance(): HyperliquidExchangeClientService {
    if (!HyperliquidExchangeClientService.instance) {
      HyperliquidExchangeClientService.instance =
        new HyperliquidExchangeClientService();
    }

    return HyperliquidExchangeClientService.instance;
  }

  /**
   * Returns an SDK client bound to the currently active Wagmi/AppKit account.
   *
   * Creating or returning this client performs no financial action.
   */
  public async getExchangeClient(): Promise<ExchangeClient> {
    const account = web3Service.getConnectedAccount();

    if (!account || !account.address || !account.isConnected) {
      throw new Error(
        'Hyperliquid exchange client unavailable: wallet is not connected.'
      );
    }

    if (account.providerType.toLowerCase() === 'readonly') {
      throw new Error(
        'Hyperliquid exchange client unavailable: read-only accounts cannot sign trading actions.'
      );
    }

    const connectedAddress =
      account.address.toLowerCase() as `0x${string}`;

    if (!/^0x[a-f0-9]{40}$/.test(connectedAddress)) {
      throw new Error(
        'Hyperliquid exchange client unavailable: connected wallet address is invalid.'
      );
    }

    if (
      !this.exchangeClient ||
      this.boundAddress !== connectedAddress
    ) {
      const wallet: AbstractViemLocalAccount = {
        address: connectedAddress,

        async signTypedData({
          domain,
          types,
          primaryType,
          message,
        }) {
          const latestAccount = web3Service.getConnectedAccount();

          if (
            !latestAccount ||
            !latestAccount.address ||
            !latestAccount.isConnected ||
            latestAccount.providerType.toLowerCase() === 'readonly'
          ) {
            throw new Error(
              'Hyperliquid signing rejected: no active signing wallet is connected.'
            );
          }

          const latestAddress =
            latestAccount.address.toLowerCase();

          if (latestAddress !== connectedAddress) {
            throw new Error(
              'Hyperliquid signing rejected: active wallet changed before signature.'
            );
          }

          const signature =
            await web3Service.signEIP712TypedData(
              domain,
              types,
              primaryType,
              message
            );

          return signature as `0x${string}`;
        },
      };

      this.exchangeClient = new ExchangeClient({
        transport: this.transport,
        wallet,
        signatureChainId: "0xa4b1",
      });

      this.boundAddress = connectedAddress;
    }

    return this.exchangeClient;
  }

  public getInfoClient(): InfoClient {
    return this.infoClient;
  }

  public async getSymbolConverter(): Promise<SymbolConverter> {
    if (!this.symbolConverter) {
      this.symbolConverter = await SymbolConverter.create({
        transport: this.transport,
        dexs: true,
      });
    }

    return this.symbolConverter;
  }

  /**
   * Invalidates the currently cached wallet-bound ExchangeClient.
   *
   * No request or wallet signature is performed.
   */
  public clear(): void {
    this.exchangeClient = null;
    this.boundAddress = null;
  }

  public getBoundAddress(): string | null {
    return this.boundAddress;
  }
}

export const hyperliquidExchangeClient =
  HyperliquidExchangeClientService.getInstance();
