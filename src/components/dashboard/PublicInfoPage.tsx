import React, { useEffect } from "react";

/**
 * Public information pages. Intentionally separate from the gated trading
 * terminal: reading policies or contacting support never grants access.
 */
export type PublicInfoSection = "privacy" | "about" | "contact" | "markets" | "early-access" | "faq";
const SUPPORT_EMAIL = "hidedex.com@gmail.com";
const PRIMARY_ORIGIN = "https://www.hidedex.com";

const pageInfo: Record<PublicInfoSection, { title: string; description: string; eyebrow: string }> = {
  privacy: {
    title: "Privacy Policy",
    description: "How the HideDex website handles connected-wallet data, Early Access registration and browser preferences.",
    eyebrow: "Privacy & transparency",
  },
  about: {
    title: "About HideDex",
    description: "Learn what HideDex does, how the trading interface works and what privacy controls can and cannot do.",
    eyebrow: "Our platform",
  },
  contact: {
    title: "Contact HideDex",
    description: "How to reach the HideDex support team and report security issues safely.",
    eyebrow: "Official support",
  },
  markets: {
    title: "HideDex Trading Markets",
    description: "Learn how HideDex spot and perpetual markets work, what traders can review, and why Early Access approval is currently required.",
    eyebrow: "Spot and perpetual markets",
  },
  "early-access": {
    title: "HideDex Early Access",
    description: "How to join the HideDex Early Access waitlist, connect your wallet, and understand registration, verification and trading approval.",
    eyebrow: "Early Access registration",
  },
  faq: {
    title: "HideDex FAQ",
    description: "Answers about the HideDex wallet connection, Early Access, trading access, trading fees, and display privacy features.",
    eyebrow: "Frequently asked questions",
  },
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-[#dce5ef] pb-6 last:border-b-0 last:pb-0 space-y-2">
      <h2 className="text-lg sm:text-xl font-bold text-[#12375c]">{title}</h2>
      <div className="text-sm sm:text-base leading-7 text-[#38516a] space-y-3">{children}</div>
    </section>
  );
}

export default function PublicInfoPage({ section }: { section: PublicInfoSection }) {
  const info = pageInfo[section];
  useEffect(() => {
    const url = `${PRIMARY_ORIGIN}/${section}`;
    document.title = `${info.title} | HideDex`;
    const setTag = (selector: string, attr: "content" | "href", value: string) => {
      const el = document.head.querySelector(selector);
      if (el) el.setAttribute(attr, value);
    };
    setTag('meta[name="description"]', "content", info.description);
    setTag('meta[property="og:title"]', "content", document.title);
    setTag('meta[property="og:description"]', "content", info.description);
    setTag('meta[property="og:url"]', "content", url);
    setTag('meta[name="twitter:title"]', "content", document.title);
    setTag('meta[name="twitter:description"]', "content", info.description);
    setTag('meta[name="twitter:url"]', "content", url);
    setTag('link[rel="canonical"]', "href", url);
    window.scrollTo(0, 0);
  }, [section, info]);

  return (
    <div className="min-h-[100dvh] bg-[#f8fbff] text-[#102a43] font-sans">
      <header className="border-b border-[#dfe9f3] bg-white">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <a href="/" aria-label="HideDex home" className="flex items-center gap-2.5 min-w-0">
            <img src="/hidedex-logo.webp" width={44} height={44} alt="" className="h-10 w-10 object-contain" />
            <span className="font-extrabold tracking-tight text-xl">HideDex</span>
          </a>
          <nav aria-label="Public pages" className="flex flex-wrap items-center justify-end gap-x-3 sm:gap-x-4 gap-y-2 text-xs sm:text-sm font-semibold text-[#386087]">
            <a className="hover:text-[#1262bc] focus-visible:outline focus-visible:outline-2" href="/">Home</a>
            <a className="hover:text-[#1262bc] focus-visible:outline focus-visible:outline-2" href="/about">About</a>
            <a className="hover:text-[#1262bc] focus-visible:outline focus-visible:outline-2" href="/markets">Markets</a>
            <a className="hover:text-[#1262bc] focus-visible:outline focus-visible:outline-2" href="/early-access">Early Access</a>
            <a className="hover:text-[#1262bc] focus-visible:outline focus-visible:outline-2" href="/faq">FAQ</a>
            <a className="hover:text-[#1262bc] focus-visible:outline focus-visible:outline-2" href="/privacy">Privacy</a>
            <a className="hover:text-[#1262bc] focus-visible:outline focus-visible:outline-2" href="/contact">Contact</a>
          </nav>
        </div>
      </header>
      <main id="main-content" className="mx-auto max-w-3xl px-5 sm:px-8 py-10 sm:py-16">
        <p className="text-xs sm:text-sm uppercase tracking-[.14em] text-[#226ac9] font-bold">{info.eyebrow}</p>
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight mt-2">{info.title}</h1>
        <p className="text-sm sm:text-base text-[#526b80] leading-7 mt-4">{info.description}</p>

        <article className="mt-8 sm:mt-10 rounded-2xl bg-white border border-[#dce5ef] shadow-sm p-5 sm:p-9 space-y-7">
          {section === "privacy" && (
            <>
              <p className="text-xs text-[#677c90]">Last updated: October 12, 2026</p>
              <Section title="1. Information handled by HideDex">
                <p>When you connect a wallet, the interface can read your public wallet address and publicly available market and trading data. Early Access enrollment asks for a wallet address, X username and Gmail address; the server stores registration, verification and application status records, including verified volume snapshots where available.</p>
                <p>We do not need your wallet seed phrase or private key for enrollment or support. Never send these to anyone.</p>
              </Section>
              <Section title="2. Why this information is used">
                <p>To check Early Access eligibility, show registration status, support wallet-connected features, prevent duplicate submissions and respond to support requests. Trading-related information may be obtained from Hyperliquid and other integrated providers.</p>
              </Section>
              <Section title="3. Browser storage and local privacy">
                <p>Browser storage may save theme choices, trading preferences, session state and local privacy settings. Some trading-agent credentials use encrypted browser storage. Your wallet provider and third-party services may also have their own storage or cookie practices.</p>
                <p>Standard, Private and Anonymous display modes control what is shown on your screen; they do not make blockchain transactions anonymous or erase public on-chain wallet activity.</p>
              </Section>
              <Section title="4. Service providers and public blockchain records">
                <p>HideDex uses integrations such as wallet connectors, Hyperliquid market/trading APIs, Vercel hosting and Supabase Early Access services. These services may process network, account or request information according to their own practices. Public transaction history cannot be removed from the blockchain by hiding information in the interface.</p>
              </Section>
              <Section title="5. X account verification posts">
                <p>HideDex's public X post contains an HDX reference derived from the connected wallet's last 10 characters; this is not a unique wallet-ownership proof. A separate server-issued enrollment record is saved only through wallet-signed registration. Applicants may post from their X account; authorized staff can compare the post, registered X username and signed wallet record for manual review. X verification is independent of waitlist approval and verified-volume points.</p>
                <p>X posts are public and controlled by the account owner. HideDex does not have permission to delete posts automatically, and X may retain data under its own policies.</p>
              </Section>
              <Section title="6. Retention and requests">
                <p>Registration and verification records can be retained as needed to operate Early Access, prevent abuse and handle support. For questions about stored account information or a deletion request, contact the support address below. Public blockchain data and third-party records may remain outside HideDex's control.</p>
              </Section>
              <Section title="6. Contact">
                <p>For privacy-related requests, email <a className="font-semibold text-[#145fbd] underline break-all" href={`mailto:${SUPPORT_EMAIL}?subject=HideDex%20Privacy%20Request`}>{SUPPORT_EMAIL}</a>. This document may be updated as features, hosting or data practices change.</p>
              </Section>
            </>
          )}
          {section === "about" && (
            <>
              <Section title="What is HideDex?">
                <p>HideDex is a wallet-connected interface for viewing cryptocurrency markets and accessing supported spot and perpetual trading through integrated protocols, including Hyperliquid. It brings market selection, charts, order book and order management together in one responsive workspace.</p>
              </Section>
              <Section title="Wallet-controlled experience">
                <p>Users connect their own wallets. Transactions and trading authorizations require the applicable wallet or authorized-agent permissions and underlying protocol checks. The Early Access approval flow remains separate from these public information pages.</p>
              </Section>
              <Section title="Privacy controls">
                <p>Display privacy modes help mask sensitive figures or account information on screen. They do not conceal public blockchain transactions, guarantee network anonymity or replace wallet security.</p>
              </Section>
              <Section title="Trading risk">
                <p>Digital assets and leveraged perpetual contracts are risky. Prices move rapidly, trading fees and slippage can apply, and leveraged positions can be liquidated. Review the protocol's terms, fee disclosures and transaction details before authorizing actions.</p>
              </Section>
              <Section title="Contact and updates">
                <p>The official HideDex X profile is <a className="font-semibold underline text-[#145fbd]" href="https://x.com/hidedex_com" target="_blank" rel="noopener noreferrer">@hidedex_com</a>. Visit our <a className="font-semibold underline text-[#145fbd]" href="/contact">Contact page</a> for support.</p>
              </Section>
            </>
          )}
          {section === "markets" && (
            <>
              <Section title="Explore spot markets">
                <p>Spot markets let eligible traders exchange supported assets through the underlying integrated trading protocol. Available symbols, orders and market data come from the connected market service, not from a prefilled promotional price list.</p>
                <p>Market listings may vary over time. Check the live order book, token identifiers, prices and applicable fees before submitting an order.</p>
              </Section>
              <Section title="Perpetual trading">
                <p>Perpetual contracts allow trading price exposure with margin, including leverage where supported. They carry liquidation risk; displayed balances, funding and position information must be checked against live account data.</p>
                <p>Orders and other account-changing actions require the appropriate wallet or agent authorizations. HideDex does not approve trades on the basis of visiting this public page.</p>
              </Section>
              <Section title="Open the trading interface">
                <p>Trading is currently limited to wallets with granted Early Access. Visit the <a className="underline font-semibold text-[#145fbd]" href="/">HideDex homepage</a> and select Launch App to check approval with your connected wallet. Unapproved visitors remain on the waitlist.</p>
                <p>Learn <a className="underline font-semibold text-[#145fbd]" href="/early-access">how Early Access works</a> or read the <a className="underline font-semibold text-[#145fbd]" href="/faq">trading FAQ</a>.</p>
              </Section>
            </>
          )}
          {section === "early-access" && (
            <>
              <Section title="How to request Early Access">
                <p>Open the <a className="underline font-semibold text-[#145fbd]" href="/">official HideDex homepage</a> and select Early Access. Connect your own wallet, enter your X username and Gmail address, and use Submit to begin a free wallet-ownership signature for registration.</p>
                <p>The Copy Post and Post on X buttons prepare a public post; using them alone does not submit a signed registration or grant trading access. Never share your wallet recovery phrase.</p>
              </Section>
              <Section title="X verification and waitlist">
                <p>When available, the post contains an HDX reference based on the wallet address. X verification is reviewed separately from waitlist approval. Posting publicly does not automatically approve an account.</p>
                <p>Return to the homepage to check your status. Trading access is granted only after HideDex verifies the connected wallet against the current server-side access status.</p>
              </Section>
              <Section title="Trading-volume points">
                <p>Eligible account activity may be evaluated using verifiable historical volume data from supported integrations. Points and access are separate; displayed claims are not guaranteed until they have been verified by the backend.</p>
                <p>Find further answers in our <a className="underline font-semibold text-[#145fbd]" href="/faq">FAQ</a>.</p>
              </Section>
            </>
          )}
          {section === "faq" && (
            <>
              <Section title="What is HideDex?">
                <p>HideDex is a wallet-connected interface for supported spot and perpetual markets, charting and order management. See <a className="underline font-semibold text-[#145fbd]" href="/about">About HideDex</a> for more details.</p>
              </Section>
              <Section title="Who can trade now?">
                <p>Only wallets with granted Early Access can enter the trading app while the rollout is restricted. Connecting or registering a wallet, posting on X or earning points does not by itself grant trading approval. Read the <a className="underline font-semibold text-[#145fbd]" href="/early-access">Early Access guide</a>.</p>
              </Section>
              <Section title="Does Copy Post submit my application?">
                <p>No. Copy Post copies the X post text and Post on X opens an X composer. To enroll you must explicitly submit the Early Access form and complete its separate wallet-ownership signature.</p>
              </Section>
              <Section title="What trading markets and fees are supported?">
                <p>Eligible wallets can view the live supported spot and perpetual market list. Trading fees and protocol conditions vary; always review the trading form, disclosed builder fee and wallet confirmation before approving an order. See <a className="underline font-semibold text-[#145fbd]" href="/markets">Trading Markets</a>.</p>
              </Section>
              <Section title="Are my on-chain transactions anonymous?">
                <p>No. Display privacy modes can hide information on your screen, but they do not make public blockchain activity anonymous. Read the <a className="underline font-semibold text-[#145fbd]" href="/privacy">Privacy Policy</a>.</p>
              </Section>
              <Section title="How do I contact the official team?">
                <p>Use the <a className="underline font-semibold text-[#145fbd]" href="/contact">Contact HideDex</a> page. Never send private keys, seed phrases or wallet recovery codes to anyone.</p>
              </Section>
            </>
          )}
          {section === "contact" && (
            <>
              <Section title="Official support email">
                <p>Reach HideDex about wallet connections, trading interface errors, Early Access, privacy requests, feedback or technical questions.</p>
                <a href={`mailto:${SUPPORT_EMAIL}?subject=HideDex%20Support`} className="inline-flex items-center justify-center rounded-xl bg-[#216bd3] text-white px-5 py-3 font-bold text-sm hover:bg-[#144f9f] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 break-all">{SUPPORT_EMAIL}</a>
                <p>If your email application does not open, copy the address and contact us from your preferred mail provider.</p>
              </Section>
              <Section title="Report a security issue">
                <p>Use the subject “HideDex Security Report”. Describe the affected feature, expected behavior and steps to reproduce without exposing other people's accounts or performing transactions with their funds. Share screenshots or public transaction hashes if necessary, after removing sensitive information.</p>
                <a className="text-[#145fbd] underline font-semibold" href={`mailto:${SUPPORT_EMAIL}?subject=HideDex%20Security%20Report`}>Email a security report</a>
              </Section>
              <Section title="Stay safe">
                <p>HideDex support will never need your seed phrase, private key or wallet recovery codes. Be careful with impersonator accounts, unofficial links and unexpected signature requests.</p>
                <p>Official X profile: <a className="font-semibold underline text-[#145fbd]" href="https://x.com/hidedex_com" target="_blank" rel="noopener noreferrer">@hidedex_com</a>. Do not assume similarly named Telegram or Discord accounts are affiliated.</p>
              </Section>
            </>
          )}
        </article>
      </main>
      <footer className="border-t border-[#dfe9f3] bg-white">
        <div className="max-w-5xl mx-auto px-5 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm text-[#486681]">
          <span>© {new Date().getFullYear()} HideDex</span>
          <nav aria-label="Footer links" className="flex gap-4 flex-wrap justify-center font-semibold">
            <a className="hover:text-[#226ac9]" href="/">Home</a>
            <a className="hover:text-[#226ac9]" href="/privacy">Privacy Policy</a>
            <a className="hover:text-[#226ac9]" href="/about">About</a>
            <a className="hover:text-[#226ac9]" href="/markets">Trading Markets</a>
            <a className="hover:text-[#226ac9]" href="/early-access">Early Access</a>
            <a className="hover:text-[#226ac9]" href="/faq">FAQ</a>
            <a className="hover:text-[#226ac9]" href="/contact">Contact</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
