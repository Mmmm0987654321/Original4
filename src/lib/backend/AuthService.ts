/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SessionService, SessionData } from './SessionService';

export interface AuthStatus {
  isAuthenticated: boolean;
  walletAddress: string | null;
  agentAddress: string | null;
  session: SessionData | null;
}

export interface AuthResponse {
  status: 'SUCCESS' | 'NOT_IMPLEMENTED' | 'ERROR';
  code: string;
  message: string;
  authStatus?: AuthStatus;
}

export class AuthService {
  private static instance: AuthService | null = null;
  private sessionService: SessionService;
  private activeWalletAddress: string | null = null;

  private constructor() {
    this.sessionService = SessionService.getInstance();
  }

  public static getInstance(): AuthService {
    if (!AuthService.instance) {
      AuthService.instance = new AuthService();
    }
    return AuthService.instance;
  }

  /**
   * Authenticates user via connected wallet signature or agent key
   */
  public async authenticateUser(walletAddress: string, signature?: string): Promise<AuthResponse> {
    this.activeWalletAddress = walletAddress;
    return {
      status: 'NOT_IMPLEMENTED',
      code: 'NOT_IMPLEMENTED',
      message: 'User wallet authentication pipeline ready. Awaiting wallet signature trigger.',
      authStatus: this.getAuthStatus(),
    };
  }

  /**
   * Checks if user has a valid active backend session
   */
  public isAuthenticated(): boolean {
    const session = this.sessionService.getActiveSession();
    return Boolean(session && !this.sessionService.isExpired());
  }

  /**
   * Retrieves full authentication status
   */
  public getAuthStatus(): AuthStatus {
    const session = this.sessionService.getActiveSession();
    return {
      isAuthenticated: this.isAuthenticated(),
      walletAddress: this.activeWalletAddress,
      agentAddress: session ? session.agentAddress : null,
      session,
    };
  }

  /**
   * Clears active authentication session
   */
  public async logout(): Promise<AuthResponse> {
    this.sessionService.clearSession();
    this.activeWalletAddress = null;
    return {
      status: 'SUCCESS',
      code: 'LOGOUT_SUCCESS',
      message: 'Session cleared successfully.',
      authStatus: this.getAuthStatus(),
    };
  }
}

export const authService = AuthService.getInstance();
