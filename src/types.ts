/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { MarketRegistryService } from "./lib/exchange/MarketRegistry";

export enum ActiveTab {
  Landing = "landing",
  Introduction = "introduction",
  Markets = "markets",
  Spot = "spot",
  Perp = "perp",
  Portfolio = "portfolio",
  Leaderboard = "leaderboard",
  Referral = "referral",
  Blog = "blog",
  API = "api",
  Support = "support",
  Legal = "legal",
  Admin = "admin",
  Profile = "profile",
  Dashboard = "dashboard",
  Orders = "orders",
  TradeHistory = "trade_history",
  Prediction = "prediction",
  Vaults = "vaults",
  Rewards = "rewards",
  Analytics = "analytics",
  DeveloperCenter = "developer_center",
  Builder = "builder",
  Points = "points",
}

// LEVERAGE_MAP removed - all leverage is retrieved dynamically from MarketRegistryService
export function getMaxLeverageForSymbol(symbol: string, maxLeverageFromMeta?: number): number {
  if (typeof maxLeverageFromMeta === "number" && maxLeverageFromMeta > 0) {
    return maxLeverageFromMeta;
  }
  if (!symbol) return 50;
  const meta = MarketRegistryService.getMarket(symbol);
  if (meta && typeof meta.maxLeverage === "number" && meta.maxLeverage > 0) {
    return meta.maxLeverage;
  }
  return 50;
}

export function getPerpLeverageFormatted(symbol: string, maxLeverageFromMeta?: number): string {
  const lev = getMaxLeverageForSymbol(symbol, maxLeverageFromMeta);
  return `${lev}x`;
}

export interface TokenMetadata {
  symbol: string;
  name: string;
  price: number;
  change24h: number;
  volume24h: number;
  openInterest?: number; // Perpetuals only
  fundingRate?: number; // Perpetuals only
  nextFundingIn?: string; // Perpetuals only
  high24h: number;
  low24h: number;
  maxLeverage?: number;
  category?: "perps" | "spot" | "stocks" | "commodities" | "indices" | "forex" | "pre_ipo";
  subcategory?: "all" | "ai" | "defi" | "gaming" | "layer 1" | "layer 2" | "memes";
  fullName?: string;
  displayBaseAsset?: string;
}

export interface Position {
  id: string;
  symbol: string;
  type: "LONG" | "SHORT";
  leverage: number;
  size: number; // in token unit
  entryPrice: number;
  markPrice: number;
  liqPrice: number;
  margin: number;
  unrealizedPnl: number;
  unrealizedPnlPercent: number;
  isSpot?: boolean;
  fees?: number;
  funding?: number;
  status?: "OPEN" | "CLOSED";
  openTime?: string;
  closeTime?: string;
  tpPrice?: number | null;
  slPrice?: number | null;
}

export interface OpenOrder {
  id: string;
  symbol: string;
  type: "LIMIT" | "STOP_MARKET" | "TAKE_PROFIT" | "STOP_LIMIT" | "TAKE_LIMIT" | "SCALE" | "TWAP";
  side: "BUY" | "SELL";
  price: number;
  size: number;
  filled: number;
  status: "OPEN" | "PARTIAL" | "CANCELLED" | "FILLED";
  timestamp: string;
  timestampMs?: number;
  reduceOnly?: boolean;
  timeInForce?: "GTC" | "IOC" | "ALO";
}

export interface TradeHistoryItem {
  id: string;
  symbol: string;
  side: "BUY" | "SELL" | "LONG" | "SHORT";
  price: number;
  size: number;
  value: number;
  fee: number;
  timestamp: string;
  timestampMs?: number;
  entryPrice?: number;
  exitPrice?: number;
  pnl?: number;
  pnlPercent?: number;
  openTime?: string;
  closeTime?: string;
  duration?: string;
  isSpot?: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  type: "info" | "success" | "warning" | "error";
  timestamp: string;
}

export interface LeaderboardTrader {
  rank: number;
  address: string;
  pnlUSD: number;
  roi: number;
  volume30d: number;
}

export interface ReferralStat {
  code: string;
  totalReferees: number;
  totalVolume: number;
  totalEarnings: number;
}

export interface AppState {
  walletConnected: boolean;
  walletAddress: string;
  walletType: "MetaMask" | "Rabby" | "Coinbase" | "WalletConnect" | "Injected" | "ReadOnly" | "Phantom" | null;

  balanceUSDC: number;
  builderFeeApproved: boolean;
  selectedSymbol: string;
  activeTab: ActiveTab;
  currentSubLegalTab?: string;
}

export interface PriceAlert {
  id: string;
  symbol: string;
  targetPrice: number;
  type: "ABOVE" | "BELOW";
  isActive: boolean;
  timestamp: string;
}

export interface UserProfile {
  displayName: string;
  email: string;
  avatarId: number;
  tier: "Standard" | "VIP" | "Pro" | "Institutional";
  antiPhishingCode: string;
}

export interface UserSettings {
  theme: "dark" | "light";
  language: "EN" | "HI" | "ES" | "ZH";
  pushEnabled: boolean;
  emailEnabled: boolean;
  soundEnabled: boolean;
  orderFills: boolean;
  priceAlerts: boolean;
}

export interface AdminActivityLog {
  id: string;
  address: string;
  action: string;
  details: string;
  status: "SUCCESS" | "WARNING" | "FAILED";
  timestamp: string;
}

export interface AdminErrorLog {
  id: string;
  error: string;
  source: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  timestamp: string;
}

export interface SystemAnnouncement {
  id: string;
  message: string;
  severity: "info" | "warning" | "success";
  isActive: boolean;
  timestamp: string;
}

