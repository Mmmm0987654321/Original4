/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { FileText, ShieldAlert, KeyRound, Eye } from "lucide-react";

interface LegalPanelProps {
  activeSection?: string;
}

export default function LegalPanel({ activeSection = "terms" }: LegalPanelProps) {
  const [subLegalTab, setSubLegalTab] = useState<string>(activeSection);

  useEffect(() => {
    if (activeSection) {
      setSubLegalTab(activeSection);
    }
  }, [activeSection]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-6" id="legal-documents-panel">
      {/* Sidebar Controls */}
      <div className="md:col-span-1 space-y-2">
        <div className="glass-panel rounded-2xl p-2.5 space-y-1">
          <button
            onClick={() => setSubLegalTab("terms")}
            className={`flex w-full items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-left transition-all cursor-pointer ${
              subLegalTab === "terms" ? "bg-brand-overlay-normal text-violet-400 font-bold" : "text-gray-400 hover:text-brand-text hover:bg-brand-overlay-subtle"
            }`}
          >
            <FileText className="w-4 h-4" />
            Terms of Service
          </button>

          <button
            onClick={() => setSubLegalTab("privacy")}
            className={`flex w-full items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-left transition-all cursor-pointer ${
              subLegalTab === "privacy" ? "bg-brand-overlay-normal text-violet-400 font-bold" : "text-gray-400 hover:text-brand-text hover:bg-brand-overlay-subtle"
            }`}
          >
            <Eye className="w-4 h-4" />
            Privacy Protocols
          </button>

          <button
            onClick={() => setSubLegalTab("disclaimer")}
            className={`flex w-full items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-left transition-all cursor-pointer ${
              subLegalTab === "disclaimer" ? "bg-brand-overlay-normal text-violet-400 font-bold" : "text-gray-400 hover:text-brand-text hover:bg-brand-overlay-subtle"
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            Risk Disclaimer
          </button>

          <button
            onClick={() => setSubLegalTab("cookies")}
            className={`flex w-full items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-left transition-all cursor-pointer ${
              subLegalTab === "cookies" ? "bg-brand-overlay-normal text-violet-400 font-bold" : "text-gray-400 hover:text-brand-text hover:bg-brand-overlay-subtle"
            }`}
          >
            <KeyRound className="w-4 h-4" />
            Cookie Policy
          </button>
        </div>
      </div>

      {/* Main Documents Content Panel */}
      <div className="md:col-span-3 glass-panel rounded-3xl p-6 border border-brand-border font-sans leading-relaxed text-gray-300 text-xs md:text-sm space-y-6">
        {subLegalTab === "terms" && (
          <div className="space-y-4">
            <h3 className="font-display font-bold text-lg text-brand-text">1. Terms of Service</h3>
            <p className="text-gray-400">
              Please read these terms carefully before using the HideDex website (hidedex.com). By using the website, you acknowledge the risks associated with cryptocurrency assets and leveraged trading contracts.
            </p>
            <h4 className="font-semibold text-brand-text mt-4">1.1 Wallet and Builder Fee Signatures</h4>
            <p className="text-gray-400">
              Using supported HideDex trading services may require a wallet signature to authorize the applicable Partner Builder Protocol Fee. Such authorization enables the protocol's supported fee and order-signing flows. Review all wallet requests before approving them.
            </p>
            <h4 className="font-semibold text-brand-text mt-4">1.2 Prohibited Jurisdictions</h4>
            <p className="text-gray-400">
              Users in the United States, Canada, or other jurisdictions where leveraged perpetual contracts are prohibited must not access restricted services. Users are responsible for complying with applicable laws; using a VPN does not remove those obligations.
            </p>
          </div>
        )}

        {subLegalTab === "privacy" && (
          <div className="space-y-4">
            <h3 className="font-display font-bold text-lg text-brand-text">2. Privacy Protocols</h3>
            <p className="text-gray-400">
              Previous optional enrollment records may include wallet addresses, X usernames, and email addresses. Trading no longer requires enrollment. Connected-wallet and trading information may come from integrated protocols. HideDex does not request wallet recovery phrases or private keys. Full details: hidedex.com/privacy.
            </p>
            <h4 className="font-semibold text-brand-text mt-4">2.1 Blockchain Data and Transparency</h4>
            <p className="text-gray-400">
              Wallet trading operations are processed through supported underlying protocols, including Hyperliquid. Using an interface privacy mode does not erase public on-chain activity.
            </p>
          </div>
        )}

        {subLegalTab === "disclaimer" && (
          <div className="space-y-4">
            <h3 className="font-display font-bold text-lg text-rose-400">3. Financial Risk Disclaimer</h3>
            <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-2xl flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <p className="text-xs">
                Leveraged perpetual and futures trading involves substantial risk. During market volatility, insufficient margin may result in liquidation of your entire collateral balance. Do not trade with funds you cannot afford to lose.
              </p>
            </div>
            <p className="text-gray-400 mt-4">
              HideDex does not provide financial advice or guarantee trading outcomes, uninterrupted connectivity, or protection from losses. You are responsible for your trading decisions and for researching the risks of the decentralized protocols you use.
            </p>
          </div>
        )}

        {subLegalTab === "cookies" && (
          <div className="space-y-4">
            <h3 className="font-display font-bold text-lg text-brand-text">4. Cookie Management</h3>
            <p className="text-gray-400">
              HideDex uses browser-based storage, including localStorage where applicable, to remember trading preferences such as leverage and size settings, selected chart metrics, and dismissed notifications.
            </p>
            <h4 className="font-semibold text-brand-text mt-4">4.1 Analytics Cookies</h4>
            <p className="text-gray-400">
              Analytics metadata may be used to understand website performance and improve the interface. Wallet recovery phrases and private keys must never be collected for analytics.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
