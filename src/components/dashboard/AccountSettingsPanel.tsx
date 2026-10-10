/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, {
  useState,
} from "react";

import {
  Settings,
  HelpCircle,
  LogOut,
} from "lucide-react";

import TradingPreferencesModal
  from "../trading/TradingPreferencesModal";

import SupportPanel
  from "./SupportPanel";
import { useLanguage } from "../../lib/LanguageContext";

interface AccountSettingsPanelProps {
  walletConnected: boolean;
  onDisconnectWallet: () => void;

  initialSlippage: number;

  onApplySlippage: (
    value: number
  ) => void;
}

type AccountSection =
  | "SETTINGS"
  | "SUPPORT";

export default function AccountSettingsPanel({
  walletConnected,
  onDisconnectWallet,
  initialSlippage,
  onApplySlippage,
}: AccountSettingsPanelProps) {
  const { t } = useLanguage();
  const [
    section,
    setSection,
  ] =
    useState<AccountSection>(
      "SETTINGS"
    );

  return (
    <div
      className="w-full max-w-5xl mx-auto space-y-2"
      id="account-settings-page"
    >
      <div className="glass-panel rounded-2xl border border-brand-border overflow-hidden">
        <div className="flex items-center border-b border-brand-border bg-brand-surface">
          <button
            type="button"
            onClick={() =>
              setSection(
                "SETTINGS"
              )
            }
            className={`flex-1 min-h-[44px] px-3 flex items-center justify-center gap-2 text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all cursor-pointer border-b-2 ${
              section ===
              "SETTINGS"
                ? "text-accent border-accent bg-accent/5"
                : "text-brand-muted border-transparent hover:text-brand-text hover:bg-brand-overlay-subtle"
            }`}
          >
            <Settings className="w-4 h-4" />

            {t("settings")}
          </button>

          <button
            type="button"
            onClick={() =>
              setSection(
                "SUPPORT"
              )
            }
            className={`flex-1 min-h-[44px] px-3 flex items-center justify-center gap-2 text-[10px] sm:text-xs font-black uppercase tracking-wider transition-all cursor-pointer border-b-2 ${
              section ===
              "SUPPORT"
                ? "text-accent border-accent bg-accent/5"
                : "text-brand-muted border-transparent hover:text-brand-text hover:bg-brand-overlay-subtle"
            }`}
          >
            <HelpCircle className="w-4 h-4" />

            {t("support")}
          </button>
        </div>

        <div className="px-2 pb-2 pt-1 sm:px-3 sm:pb-3 sm:pt-1">
          {section ===
          "SETTINGS" ? (
            <TradingPreferencesModal
              embedded
              initialSlippage={
                initialSlippage
              }
              onApplySlippage={
                onApplySlippage
              }
            />
          ) : (
            <SupportPanel
              initialTab="faq"
            />
          )}
        </div>
      </div>

      {walletConnected && (
        <button
          type="button"
          id="account-disconnect-wallet"
          onClick={
            onDisconnectWallet
          }
          className="w-full min-h-[46px] rounded-xl border border-brand-loss/25 bg-brand-loss/5 hover:bg-brand-loss/10 text-brand-loss font-black text-[11px] sm:text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer"
        >
          <LogOut className="w-4 h-4" />

          {t("disconnect")}
        </button>
      )}
    </div>
  );
}
