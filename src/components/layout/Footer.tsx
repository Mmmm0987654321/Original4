/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { ActiveTab } from "../../types";
import { ShieldCheck, Cpu, HardDrive } from "lucide-react";
import { useTrustShield } from "../../lib/TrustShieldManager";

interface FooterProps {
  setActiveTab: (tab: ActiveTab) => void;
  setSubLegalTab?: (tab: string) => void;
}

export default function Footer({ setActiveTab, setSubLegalTab }: FooterProps) {
  const { mode } = useTrustShield();
  const isPrivateOrAnonymous = mode === "PRIVATE" || mode === "ANONYMOUS";

  const handleLegalClick = (subTab: string) => {
    if (setSubLegalTab) {
      setSubLegalTab(subTab);
    }
    setActiveTab(ActiveTab.Legal);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handlePageClick = (tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="w-full bg-brand-bg border-t border-brand-border py-4 text-gray-400">
      <div className="w-full px-1.5 md:px-2.5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
          <div className="col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-cyan-500 to-indigo-600 text-brand-text font-display font-black flex items-center justify-center text-xs shadow-md">
                AL
              </div>
              <span className="font-display font-black text-brand-text text-sm tracking-widest">
                ANONYMOUS LIQUID
              </span>
            </div>
            <p className="text-xs text-gray-500 max-w-sm leading-relaxed">
              World-class institutional-grade trading terminal, leveraging deep liquidity, non-custodial clearing structures, and sub-millisecond execution parameters. All order matching is cryptographically auditable.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-brand-text tracking-widest uppercase mb-3.5">Platform</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <button onClick={() => handlePageClick(ActiveTab.Markets)} className="hover:text-cyan-400 transition-colors cursor-pointer text-left font-semibold">
                  Asset Markets
                </button>
              </li>
              <li>
                <button onClick={() => handlePageClick(ActiveTab.Perp)} className="hover:text-cyan-400 transition-colors cursor-pointer text-left font-semibold">
                  Trade Console
                </button>
              </li>
              {mode !== "PRIVATE" && mode !== "ANONYMOUS" && (
                <li>
                  <button onClick={() => handlePageClick(ActiveTab.Support)} className="hover:text-cyan-400 transition-colors cursor-pointer text-left font-semibold">
                    Support Hub
                  </button>
                </li>
              )}
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold text-brand-text tracking-widest uppercase mb-3.5">Protocols</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <button onClick={() => handleLegalClick("terms")} className="hover:text-cyan-400 transition-colors cursor-pointer text-left font-semibold">
                  Terms of Service
                </button>
              </li>
              <li>
                <button onClick={() => handleLegalClick("privacy")} className="hover:text-cyan-400 transition-colors cursor-pointer text-left font-semibold">
                  Privacy Protocols
                </button>
              </li>
              <li>
                <button onClick={() => handleLegalClick("disclaimer")} className="hover:text-cyan-400 transition-colors cursor-pointer text-left font-semibold">
                  Risk Disclosure
                </button>
              </li>
              <li>
                <button onClick={() => handleLegalClick("cookies")} className="hover:text-cyan-400 transition-colors cursor-pointer text-left font-semibold">
                  Cookies Policy
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Low Margin Status Bar - Institutional style, humble, sleek */}
        <div className="flex flex-col md:flex-row items-center justify-between pt-6 border-t border-brand-border text-[10px] font-mono text-gray-500 gap-4">
          <p>© 2026 Anonymous Liquid. Non-custodial clearing node networks.</p>
          
          <div className="flex items-center gap-5">
            <div className="flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
              <span>Anonymous Liquid Network</span>
            </div>
            <div className="flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5 text-emerald-400" />
              <span>Sub-millisecond API</span>
            </div>
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
              <span>TLS Cryptography</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
