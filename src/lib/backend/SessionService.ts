/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface SessionData {
  masterAddress: string;
  agentAddress: string;
  sessionPrivateKey?: string;
  expiresAt: number;
  permissions: string[];
  createdAt: number;
}

export class SessionService {
  private static instance: SessionService | null = null;
  private currentSession: SessionData | null = null;
  private readonly STORAGE_KEY = 'hl_backend_session_v1';

  private constructor() {
    this.loadFromStorage();
  }

  public static getInstance(): SessionService {
    if (!SessionService.instance) {
      SessionService.instance = new SessionService();
    }
    return SessionService.instance;
  }

  private loadFromStorage(): void {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        const parsed: SessionData = JSON.parse(stored);
        if (parsed.expiresAt > Date.now()) {
          this.currentSession = parsed;
        } else {
          this.clearSession();
        }
      }
    } catch {
      this.clearSession();
    }
  }

  public createSession(
    masterAddress: string,
    agentAddress: string,
    expiresAt?: number,
    sessionPrivateKey?: string,
    permissions: string[] = ['trade']
  ): SessionData {
    // Default session validity duration to 30 days
    const defaultExpiry = Date.now() + 30 * 24 * 60 * 60 * 1000;
    const finalExpiresAt = expiresAt && expiresAt > Date.now() ? expiresAt : defaultExpiry;

    const session: SessionData = {
      masterAddress,
      agentAddress,
      sessionPrivateKey,
      expiresAt: finalExpiresAt,
      permissions,
      createdAt: Date.now(),
    };

    this.currentSession = session;
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Storage save error ignored
    }

    return session;
  }

  public getActiveSession(): SessionData | null {
    if (!this.currentSession) return null;
    if (this.isExpired()) {
      this.clearSession();
      return null;
    }
    return { ...this.currentSession };
  }

  public isExpired(): boolean {
    if (!this.currentSession) return true;
    return Date.now() >= this.currentSession.expiresAt;
  }

  public clearSession(): void {
    this.currentSession = null;
    try {
      localStorage.removeItem(this.STORAGE_KEY);
    } catch {
      // Storage remove error ignored
    }
  }
}

export const sessionService = SessionService.getInstance();
