/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type TrustShieldMode = "STANDARD" | "PRIVATE" | "ANONYMOUS";

export interface TrustShieldStorage {
  mode: TrustShieldMode;
  popupSeen: boolean;
  hidePortfolioPrivate: boolean;
  tempRevealed: Record<string, boolean>;
}

/**
 * StorageAdapter mediates between the TrustShieldManager and browser storage (localStorage).
 * If a backend integration is required in the future, only this adapter needs to be replaced.
 */
export class StorageAdapter {
  private static readonly KEYS = {
    MODE: "trust_shield_mode",
    POPUP_SEEN: "trust_shield_popup_seen",
    HIDE_PORTFOLIO: "trust_shield_hide_portfolio_private",
    TEMP_REVEALED: "trust_shield_temp_revealed"
  };

  /**
   * Retrieves the current Trust Shield mode.
   */
  public static getMode(): TrustShieldMode {
    if (typeof window === "undefined") return "STANDARD";
    const saved = localStorage.getItem(this.KEYS.MODE);
    return (saved as TrustShieldMode) || "STANDARD";
  }

  /**
   * Saves the current Trust Shield mode.
   */
  public static setMode(mode: TrustShieldMode): void {
    if (typeof window === "undefined") return;
    localStorage.setItem(this.KEYS.MODE, mode);
    localStorage.setItem("trustShieldMode", mode.toLowerCase());
  }

  /**
   * Checks if the user has already seen the Trust Shield popup.
   */
  public static getPopupSeen(): boolean {
    if (typeof window === "undefined") return false;
    return localStorage.getItem(this.KEYS.POPUP_SEEN) === "true";
  }

  /**
   * Saves the popup seen status.
   */
  public static setPopupSeen(seen: boolean): void {
    if (typeof window === "undefined") return;
    localStorage.setItem(this.KEYS.POPUP_SEEN, seen ? "true" : "false");
  }

  /**
   * Gets the preference for hiding portfolio values in Private mode.
   */
  public static getHidePortfolioPrivate(): boolean {
    if (typeof window === "undefined") return true;
    const saved = localStorage.getItem(this.KEYS.HIDE_PORTFOLIO);
    return saved !== "false"; // Default to true if not set
  }

  /**
   * Saves the preference for hiding portfolio values in Private mode.
   */
  public static setHidePortfolioPrivate(hide: boolean): void {
    if (typeof window === "undefined") return;
    localStorage.setItem(this.KEYS.HIDE_PORTFOLIO, hide ? "true" : "false");
  }

  /**
   * Clears all storage keys and resets to default values.
   */
  public static clearAll(): void {
    if (typeof window === "undefined") return;
    localStorage.removeItem(this.KEYS.MODE);
    localStorage.removeItem(this.KEYS.POPUP_SEEN);
    localStorage.removeItem(this.KEYS.HIDE_PORTFOLIO);
  }
}
