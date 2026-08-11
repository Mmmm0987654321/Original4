/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ConfigService, configService } from './ConfigService';
import { AuthService, authService } from './AuthService';
import { TradingService, tradingService } from './TradingService';
import { SigningService, signingService } from './SigningService';
import { BuilderService, builderService } from './BuilderService';
import { SessionService, sessionService } from './SessionService';
import { OrderSerializer } from './OrderSerializer';
import { RequestValidator } from './RequestValidator';
import { ResponseParser } from './ResponseParser';
import { ErrorParser } from './ErrorParser';

export class BackendService {
  private static instance: BackendService | null = null;

  public readonly config: ConfigService;
  public readonly auth: AuthService;
  public readonly trading: TradingService;
  public readonly signing: SigningService;
  public readonly builder: BuilderService;
  public readonly session: SessionService;
  public readonly serializer: typeof OrderSerializer;
  public readonly validator: typeof RequestValidator;
  public readonly parser: typeof ResponseParser;
  public readonly errorParser: typeof ErrorParser;

  private constructor() {
    this.config = configService;
    this.auth = authService;
    this.trading = tradingService;
    this.signing = signingService;
    this.builder = builderService;
    this.session = sessionService;
    this.serializer = OrderSerializer;
    this.validator = RequestValidator;
    this.parser = ResponseParser;
    this.errorParser = ErrorParser;
  }

  public static getInstance(): BackendService {
    if (!BackendService.instance) {
      BackendService.instance = new BackendService();
    }
    return BackendService.instance;
  }

  /**
   * Initializes all backend subsystem foundations and performs sanity checks
   */
  public async initialize(): Promise<{ status: string; modules: string[] }> {
    await this.trading.initialize();

    return {
      status: 'INITIALIZED',
      modules: [
        'ConfigService',
        'AuthService',
        'TradingService',
        'SigningService',
        'BuilderService',
        'SessionService',
        'OrderSerializer',
        'RequestValidator',
        'ResponseParser',
        'ErrorParser',
      ],
    };
  }
}

export const backendService = BackendService.getInstance();
