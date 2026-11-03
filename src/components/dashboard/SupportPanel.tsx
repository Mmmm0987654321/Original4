/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { HelpCircle, ChevronDown, Terminal, BookOpen, Send, Mail, CheckCircle, Paperclip, Image as ImageIcon, X, ExternalLink } from "lucide-react";

interface SupportPanelProps {
  initialTab?: "faq" | "support";
}

export default function SupportPanel({ initialTab = "faq" }: SupportPanelProps) {
  const [activeSubTab, setActiveSubTab] = useState<"faq" | "support">(initialTab);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  
  // Support state
  const [ticketReason, setTicketReason] = useState("Deposit / Withdrawal Issue");
  const [ticketMsg, setTicketMsg] = useState("");
  const [attachedImage, setAttachedImage] = useState<File | null>(null);
  const [attachedImagePreview, setAttachedImagePreview] = useState<string | null>(null);
  const [ticketSuccess, setTicketSuccess] = useState(false);

  const OFFICIAL_EMAIL = "hidedex.com@gmail.com";

  const ISSUE_REASONS = [
    "Deposit Issue",
    "Withdrawal or Transfer Issue",
    "Order Execution / Trade Status",
    "TP/SL or Liquidation Question",
    "Margin, Leverage or Trading Fees",
    "Wallet Connection / Signature Problem",
    "Early Access Approval / Registration",
    "Points, Rewards or Referral Question",
    "Security / Suspicious Message Report",
    "Privacy / Account Settings",
    "Technical Bug / UI Problem",
    "Other General Inquiry",
  ];

  const faqItems = [
    {
      q: "What is HideDex?",
      a: "HideDex is a wallet-connected interface for viewing markets and placing supported Spot and Perpetual orders through underlying trading protocols. It does not operate a separate matching engine or guarantee trade outcomes.",
    },
    {
      q: "Can I explore markets without connecting a wallet?",
      a: "Yes. Market information and the public workspace can be viewed without a wallet. Placing orders requires a connected wallet and any relevant trading authorization. Perpetual trading can also require approved Early Access.",
    },
    {
      q: "Who holds trading funds?",
      a: "HideDex does not host a deposit wallet for users. The underlying venues and their funding or smart-contract systems handle trading balances. Confirm the destination, network and protocol terms before transferring assets.",
    },
    {
      q: "Are trades free, and will I pay gas fees?",
      a: "Some orders are signed off-chain and do not require a separate network gas payment per order. Trading or builder fees may still apply. Deposits, withdrawals and transfers can incur additional network or protocol fees. Check the order and funding details before confirming.",
    },
    {
      q: "Why does the app request a wallet signature?",
      a: "Wallet signatures can verify account ownership or authorize an order or trading permission. Check the requesting site, wallet address, message and spending permissions before approving. Never sign a request you do not understand.",
    },
    {
      q: "Is there a guaranteed profit or a guaranteed token airdrop?",
      a: "No. Trading involves loss and liquidation risk. Early Access points are programme records, not transferable tokens or a guarantee of future token allocation, value or eligibility.",
    },
    {
      q: "How do I verify deposit and withdrawal status?",
      a: "Check the transaction in your wallet and the underlying protocol's official records. Network confirmation, fees, minimum amounts and processing times vary. Never send funds to an address shared only through an unsolicited message.",
    },
    {
      q: "Why does my order, balance or trading history appear delayed?",
      a: "Order status and balances depend on current protocol data and network connectivity. Refresh the relevant tab and check the underlying exchange's records. If there is a discrepancy, include the asset, approximate time and transaction or order ID in a support email.",
    },
    {
      q: "Is Trust Shield the same as blockchain anonymity?",
      a: "No. Trust Shield changes the display of selected information on your device. Wallet activity and transactions can remain visible on-chain. Never treat an interface privacy setting as protection from public blockchain tracing.",
    },
    {
      q: "How much leverage can I use?",
      a: "Leverage limits depend on the instrument, connected venue, margin mode and current account permissions. A displayed leverage option does not guarantee that a trade will be accepted. Review liquidation and margin risks first.",
    },
    {
      q: "Who can access Perpetual trading?",
      a: "The public Market and supported Spot workspace can be browsed without Early Access approval. Perpetual order entry may require an approved wallet and completed trading authorization. Approval is checked separately from wallet connection.",
    },
    {
      q: "What should I do if someone claims to be HideDex support?",
      a: "Do not reveal seed phrases, private keys, passwords or one-time codes. Verify all links from hidedex.com and contact the published support email directly. HideDex support does not need your wallet recovery phrase to investigate a problem.",
    },
    {
      q: "Where can I read the fees and risks?",
      a: "The public website includes /fees, /terms, /risk and /privacy pages. Read these before depositing or placing a trade; fees and available features may change by underlying protocol.",
    },
    {
      q: "How can I contact support, and does the form send an email automatically?",
      a: "Contact hidedex.com@gmail.com. The support form opens an email draft in your browser or mail app. You must review and send it yourself. Selected screenshots are not automatically uploaded or attached.",
    },
  ];

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAttachedImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setAttachedImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveImage = () => {
    setAttachedImage(null);
    setAttachedImagePreview(null);
  };

  const handleSupportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketMsg) return;

    const subject = encodeURIComponent(`[HideDex Support] - ${ticketReason}`);
    const imageInfo = attachedImage ? `\n\nScreenshot selected (attach the actual file manually): ${attachedImage.name}` : "";
    const bodyText = encodeURIComponent(
      `Support Category: ${ticketReason}\n\nMessage:\n${ticketMsg}${imageInfo}\n\nSent from HideDex App Platform (hidedex.com)`
    );

    // A draft is prepared in the user's email client, never sent by this site.
    // Browser and Gmail compose URLs cannot carry a local File object as an attachment.
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${OFFICIAL_EMAIL}&su=${subject}&body=${bodyText}`;
    const compose = window.open(gmailUrl, "_blank");
    if (compose) {
      try { compose.opener = null; } catch { /* Cross-origin email clients may restrict this. */ }
    }
    if (!compose) {
      window.location.href = `mailto:${OFFICIAL_EMAIL}?subject=${subject}&body=${bodyText}`;
    }

    setTicketSuccess(true);
    setTimeout(() => {
      setTicketSuccess(false);
      setTicketMsg("");
      setAttachedImage(null);
      setAttachedImagePreview(null);
    }, 4000);
  };

  return (
    <div className="space-y-2" id="support-docs-panel">
      {/* Category selector */}
      <div className="flex bg-brand-overlay-subtle rounded-xl p-1 border border-brand-border w-full">
        {(["faq", "support"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveSubTab(tab)}
            className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition-all uppercase tracking-wider cursor-pointer ${
              activeSubTab === tab ? "bg-brand-overlay-normal text-brand-text" : "text-gray-400 hover:text-brand-text"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="w-full pt-1">
        {/* FAQ View */}
        {activeSubTab === "faq" && (
          <div className="space-y-1.5">
            <h3 className="font-display font-bold text-base text-brand-text mb-2 text-center">Frequently Asked Questions</h3>
            {faqItems.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div 
                  key={idx} 
                  className="glass-panel rounded-xl border border-brand-border hover:border-brand-border overflow-hidden transition-all"
                >
                  <button
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full flex justify-between items-center p-5 text-left text-sm font-semibold text-brand-text focus:outline-none"
                  >
                    <span>{item.q}</span>
                    <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  {isOpen && (
                    <div className="p-5 pt-0 text-xs text-gray-400 leading-relaxed border-t border-brand-border font-sans">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Support Tickets Form */}
        {activeSubTab === "support" && (
          <div className="glass-panel rounded-xl p-4 border border-brand-border">
            <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
              <h3 className="font-display font-bold text-lg text-brand-text flex items-center gap-2">
                <Mail className="w-5 h-5 text-violet-400" />
                Direct Support Desk
              </h3>
              <span className="max-w-full break-all text-[10px] font-mono text-brand-muted font-bold bg-brand-overlay-subtle border border-brand-border px-2 py-0.5 rounded">
                Official: {OFFICIAL_EMAIL}
              </span>
            </div>
            <p className="text-xs text-gray-400 mb-5 leading-relaxed">
              Have a question or encountered an issue? Choose a category, describe the problem and prepare an email draft to our published support address <span className="text-violet-400 font-mono font-bold">{OFFICIAL_EMAIL}</span>.
            </p>

            <form onSubmit={handleSupportSubmit} className="space-y-4">
              {/* Reason Selector */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                  Select Issue Reason / Category
                </label>
                <select
                  value={ticketReason}
                  onChange={(e) => setTicketReason(e.target.value)}
                  className="w-full bg-brand-surface border border-brand-border focus:border-violet-500 px-3.5 py-2.5 rounded-xl text-xs text-brand-text focus:outline-none cursor-pointer"
                >
                  {ISSUE_REASONS.map((reason) => (
                    <option key={reason} value={reason} className="bg-brand-bg text-brand-text">
                      {reason}
                    </option>
                  ))}
                </select>
              </div>

              {/* Chat / Message Area */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                  Message / Issue Details
                </label>
                <textarea
                  value={ticketMsg}
                  onChange={(e) => setTicketMsg(e.target.value)}
                  rows={4}
                  className="w-full bg-brand-surface border border-brand-border focus:border-violet-500 px-3.5 py-2.5 rounded-xl text-xs text-brand-text focus:outline-none resize-none"
                  placeholder="Describe your issue, transaction hash, or question..."
                  required
                />
              </div>

              {/* Image Attachment Upload */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                  Select Screenshot (Optional)
                </label>
                {!attachedImagePreview ? (
                  <label className="flex items-center justify-center gap-2 border border-dashed border-brand-border hover:border-violet-500/50 bg-brand-surface/50 p-3.5 rounded-xl cursor-pointer transition-colors group">
                    <Paperclip className="w-4 h-4 text-gray-400 group-hover:text-violet-400 transition-colors" />
                    <span className="text-xs text-gray-400 group-hover:text-brand-text font-medium">
                      Choose Screenshot (Not Uploaded)
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageChange}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <div className="relative border border-brand-border rounded-xl p-2 bg-brand-surface flex items-center gap-3">
                    <img
                      src={attachedImagePreview}
                      alt="Attachment Preview"
                      className="w-12 h-12 object-cover rounded-lg border border-brand-border"
                    />
                    <div className="flex-1 min-w-0">
                      <span className="text-xs font-bold text-brand-text truncate block">
                        {attachedImage?.name}
                      </span>
                      <span className="text-[10px] text-gray-500 font-mono">
                        {attachedImage ? (attachedImage.size / 1024).toFixed(1) + " KB" : ""}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="p-1 rounded-lg hover:bg-rose-500/10 text-rose-400 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              <p className="text-[11px] leading-relaxed text-brand-muted">
                This form only prepares an email draft. No message is sent until you send it in your email app. Selected screenshots stay on this device; attach the actual file manually before sending.
              </p>
              {ticketSuccess && (
                <div role="status" className="p-3 bg-brand-overlay-subtle border border-brand-border text-brand-text text-xs rounded-xl font-semibold flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 flex-shrink-0" />
                  <span>Email draft requested. Review and send it yourself.</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full min-h-[46px] py-3 px-3 bg-brand-text hover:opacity-90 text-brand-bg font-extrabold text-xs sm:text-sm rounded-xl transition-opacity flex items-center justify-center gap-2 shadow-none cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-text"
              >
                Open Email Draft ({OFFICIAL_EMAIL})
                <ExternalLink className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
