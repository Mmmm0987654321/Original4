/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ConfigService, BuilderConfig } from './ConfigService';
import { OrderSerializer, HyperliquidApproveBuilderFeeActionPayload } from './OrderSerializer';

export interface BuilderFeeApprovalParams {
  maxFeeRateTenthsBps: number;
  builderAddress?: string;
  nonce?: number;
}

export interface BuilderOrderPayload {
  builder?: {
    b: string; // builder address hex
    f: number; // fee in 1/10th bps
  };
  [key: string]: any;
}

export interface BuilderServiceResponse<T = any> {
  status: 'SUCCESS' | 'NOT_CONFIGURED' | 'ERROR';
  code: string;
  message: string;
  data?: T;
}

export class BuilderService {
  private static instance: BuilderService | null = null;
  private configService: ConfigService;

  private constructor() {
    this.configService = ConfigService.getInstance();
  }

  public static getInstance(): BuilderService {
    if (!BuilderService.instance) {
      BuilderService.instance = new BuilderService();
    }
    return BuilderService.instance;
  }

  /**
   * Retrieves active builder configuration dynamically from ConfigService
   */
  public getBuilderConfig(): BuilderConfig {
    return this.configService.getBuilderConfig();
  }

  /**
   * Configures or updates builder parameters dynamically
   */
  public setBuilderConfig(config: Partial<BuilderConfig>): void {
    this.configService.updateBuilderConfig(config);
  }

  /**
   * Validates if builder configuration is valid and complete
   */
  public isBuilderConfigured(): boolean {
    const config = this.getBuilderConfig();
    return Boolean(
      config.enabled &&
        config.builderAddress &&
        /^0x[a-fA-F0-9]{40}$/.test(config.builderAddress) &&
        config.builderFeeTenthsBps !== null &&
        config.builderFeeTenthsBps >= 0
    );
  }

  /**
   * Generates official Hyperliquid builder payload object
   */
  public getBuilderPayload(): { b: string; f: number } | null {
    if (!this.isBuilderConfigured()) {
      return null;
    }
    const config = this.getBuilderConfig();
    return {
      b: config.builderAddress!.toLowerCase(),
      f: config.builderFeeTenthsBps!,
    };
  }

  /**
   * Generates unsigned approveBuilderFee action payload for Hyperliquid L1 signing
   */
  public buildApproveBuilderFeePayload(
    params?: BuilderFeeApprovalParams
  ): BuilderServiceResponse<HyperliquidApproveBuilderFeeActionPayload> {
    const config = this.getBuilderConfig();
    const targetAddress = params?.builderAddress || config.builderAddress;
    const feeRate = params?.maxFeeRateTenthsBps ?? config.builderFeeTenthsBps ?? 10;

    if (!targetAddress || !/^0x[a-fA-F0-9]{40}$/.test(targetAddress)) {
      return {
        status: 'NOT_CONFIGURED',
        code: 'BUILDER_ADDRESS_MISSING',
        message: 'No valid builder address configured. Builder address is dynamically loaded from config.',
      };
    }

    const payload = OrderSerializer.buildApproveBuilderFeeActionPayload(
      targetAddress,
      feeRate,
      params?.nonce
    );

    return {
      status: 'SUCCESS',
      code: 'BUILDER_FEE_PAYLOAD_READY',
      message: 'Approve builder fee L1 action payload generated successfully.',
      data: payload,
    };
  }

  /**
   * Attaches official Hyperliquid builder fee structure { b: string, f: number } to order action if configured
   */
  public attachBuilderFeeToOrder(orderActionPayload: Record<string, any>): Record<string, any> {
    const builder = this.getBuilderPayload();
    if (builder) {
      return {
        ...orderActionPayload,
        builder,
      };
    }
    return orderActionPayload;
  }
}

export const builderService = BuilderService.getInstance();
