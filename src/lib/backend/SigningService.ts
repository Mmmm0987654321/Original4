/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { encode } from '@msgpack/msgpack';
import { keccak256 } from 'viem';
import { ConfigService } from './ConfigService';
import {
  OrderSerializer,
  HyperliquidOrderActionPayload,
  HyperliquidCancelActionPayload,
  HyperliquidCancelByCloidActionPayload,
  HyperliquidModifyActionPayload,
  HyperliquidApproveBuilderFeeActionPayload,
} from './OrderSerializer';

export interface EIP712Domain {
  name: 'Exchange';
  version: '1';
  chainId: number;
  verifyingContract: '0x0000000000000000000000000000000000000000';
}

export interface UnsignedEIP712Payload<T = any> {
  domain: EIP712Domain;
  types: Record<string, Array<{ name: string; type: string }>>;
  primaryType: string;
  message: T;
  nonce: number;
  vaultAddress: string | null;
}

export interface SignActionParams {
  action: Record<string, any>;
  nonce?: number;
  vaultAddress?: string | null;
}

export interface SigningResult<T = any> {
  status: 'PAYLOAD_READY' | 'SUCCESS' | 'ERROR';
  code: string;
  message: string;
  unsignedPayload: UnsignedEIP712Payload<T>;
  signature?: { r: string; s: string; v: number } | string;
}

/**
 * Computes official Hyperliquid L1 actionHash for EIP-712 signing
 */
export function computeActionHash(action: any, vaultAddress: string | null | undefined, nonce: number): `0x${string}` {
  const msgpackBytes = encode(action);
  
  const nonceBytes = new Uint8Array(8);
  const view = new DataView(nonceBytes.buffer);
  view.setBigUint64(0, BigInt(nonce), false); // Big-endian uint64

  let vaultBytes: Uint8Array;
  if (!vaultAddress) {
    vaultBytes = new Uint8Array([0x00]);
  } else {
    vaultBytes = new Uint8Array(21);
    vaultBytes[0] = 0x01;
    const cleanAddr = vaultAddress.toLowerCase().replace('0x', '');
    for (let i = 0; i < 20; i++) {
      vaultBytes[i + 1] = parseInt(cleanAddr.slice(i * 2, i * 2 + 2), 16);
    }
  }

  const combined = new Uint8Array(msgpackBytes.length + nonceBytes.length + vaultBytes.length);
  combined.set(msgpackBytes, 0);
  combined.set(nonceBytes, msgpackBytes.length);
  combined.set(vaultBytes, msgpackBytes.length + nonceBytes.length);

  return keccak256(combined);
}

export class SigningService {
  private static instance: SigningService | null = null;
  private configService: ConfigService;

  private constructor() {
    this.configService = ConfigService.getInstance();
  }

  public static getInstance(): SigningService {
    if (!SigningService.instance) {
      SigningService.instance = new SigningService();
    }
    return SigningService.instance;
  }

  /**
   * Builds Hyperliquid EIP-712 Domain spec
   * Official Hyperliquid L1 spec: name: "Exchange", version: "1", chainId: 1337
   */
  public getEIP712Domain(): EIP712Domain {
    return {
      name: 'Exchange',
      version: '1',
      chainId: 1337,
      verifyingContract: '0x0000000000000000000000000000000000000000',
    };
  }

  /**
   * Validates and sanitizes timestamp nonce to prevent signature replay attacks
   */
  public validateAndFormatNonce(nonce?: number): number {
    const now = Date.now();
    if (!nonce) {
      return now;
    }
    const maxAgeMs = 10 * 60 * 1000;
    if (Math.abs(now - nonce) > maxAgeMs) {
      console.warn(`[SigningService] Provided nonce (${nonce}) is outside valid timestamp window. Generating fresh nonce.`);
      return now;
    }
    return Math.floor(nonce);
  }

  /**
   * Universal Unsigned EIP-712 Action Payload Builder
   */
  public buildUnsignedEIP712Payload<T = any>(
    primaryType: string,
    action: T,
    nonce?: number,
    vaultAddress?: string | null
  ): UnsignedEIP712Payload<T> {
    const domain = this.getEIP712Domain();
    const actionNonce = this.validateAndFormatNonce(nonce);
    const connectionId = computeActionHash(action, vaultAddress, actionNonce);

    const types: Record<string, Array<{ name: string; type: string }>> = {
      EIP712Domain: [
        { name: 'name', type: 'string' },
        { name: 'version', type: 'string' },
        { name: 'chainId', type: 'uint256' },
        { name: 'verifyingContract', type: 'address' },
      ],
      Agent: [
        { name: 'source', type: 'string' },
        { name: 'connectionId', type: 'bytes32' },
      ],
    };

    return {
      domain,
      types,
      primaryType: 'Agent',
      message: {
        source: 'a', // 'a' for Hyperliquid Mainnet
        connectionId: connectionId,
      } as any,
      nonce: actionNonce,
      vaultAddress: vaultAddress ? vaultAddress.toLowerCase() : null,
    };
  }

  /**
   * Builds EIP-712 Unsigned Payload for Order Placement
   */
  public buildOrderUnsignedPayload(
    orderAction: HyperliquidOrderActionPayload,
    nonce?: number,
    vaultAddress?: string | null
  ): SigningResult<HyperliquidOrderActionPayload> {
    const unsignedPayload = this.buildUnsignedEIP712Payload(
      'Order',
      orderAction,
      nonce,
      vaultAddress
    );

    return {
      status: 'PAYLOAD_READY',
      code: 'ORDER_PAYLOAD_GENERATED',
      message: 'Unsigned Order EIP-712 payload generated successfully.',
      unsignedPayload,
    };
  }

  /**
   * Builds EIP-712 Unsigned Payload for Order Cancellation
   */
  public buildCancelUnsignedPayload(
    cancelAction: HyperliquidCancelActionPayload | HyperliquidCancelByCloidActionPayload,
    nonce?: number,
    vaultAddress?: string | null
  ): SigningResult<typeof cancelAction> {
    const primaryType = cancelAction.type === 'cancelByCloid' ? 'CancelByCloid' : 'Cancel';
    const unsignedPayload = this.buildUnsignedEIP712Payload(
      primaryType,
      cancelAction,
      nonce,
      vaultAddress
    );

    return {
      status: 'PAYLOAD_READY',
      code: 'CANCEL_PAYLOAD_GENERATED',
      message: 'Unsigned Cancel EIP-712 payload generated successfully.',
      unsignedPayload,
    };
  }

  /**
   * Builds EIP-712 Unsigned Payload for Order Modification
   */
  public buildModifyUnsignedPayload(
    modifyAction: HyperliquidModifyActionPayload,
    nonce?: number,
    vaultAddress?: string | null
  ): SigningResult<HyperliquidModifyActionPayload> {
    const unsignedPayload = this.buildUnsignedEIP712Payload(
      'Modify',
      modifyAction,
      nonce,
      vaultAddress
    );

    return {
      status: 'PAYLOAD_READY',
      code: 'MODIFY_PAYLOAD_GENERATED',
      message: 'Unsigned Modify EIP-712 payload generated successfully.',
      unsignedPayload,
    };
  }

  /**
   * Builds EIP-712 Unsigned Payload for Approve Builder Fee
   */
  public buildApproveBuilderFeeUnsignedPayload(
    approveAction: HyperliquidApproveBuilderFeeActionPayload,
    nonce?: number,
    vaultAddress?: string | null
  ): SigningResult<HyperliquidApproveBuilderFeeActionPayload> {
    const unsignedPayload = this.buildUnsignedEIP712Payload(
      'ApproveBuilderFee',
      approveAction,
      nonce,
      vaultAddress
    );

    return {
      status: 'PAYLOAD_READY',
      code: 'APPROVE_BUILDER_FEE_PAYLOAD_GENERATED',
      message: 'Unsigned ApproveBuilderFee EIP-712 payload generated successfully.',
      unsignedPayload,
    };
  }

  /**
   * Converts action and signature into official Hyperliquid exchange POST payload
   */
  public formatExchangeRequestPayload(
    action: Record<string, any>,
    signature: { r: string; s: string; v: number } | string,
    nonce: number,
    vaultAddress?: string | null
  ): Record<string, any> {
    const req: Record<string, any> = {
      action,
      nonce,
      signature,
    };
    if (vaultAddress) {
      req.vaultAddress = vaultAddress;
    }
    return req;
  }
}

export const signingService = SigningService.getInstance();
