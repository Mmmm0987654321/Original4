/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Rewards Panel - Gamified Daily, Weekly, Trading, Referral, and Builder Rewards Center
 */

import React, { useState } from "react";
import { 
  Gift, 
  Sparkles, 
  CheckCircle, 
  Coins, 
  TrendingUp, 
  UserPlus, 
  Cpu, 
  Award, 
  Hourglass,
  Percent,
  Flame,
  Check
} from "lucide-react";
import { motion } from "motion/react";

interface RewardsPanelProps {
  walletConnected: boolean;
  walletAddress: string;
  balanceUSDC: number;
  onAddBalance: (amt: number) => void;
  onAddNotification: (title: string, desc: string, type: "info" | "success" | "warning" | "error") => void;
  onConnectWallet: () => void;
}

interface RewardItem {
  id: string;
  title: string;
  category: "DAILY" | "WEEKLY" | "TRADING" | "REFERRAL" | "PREDICTION" | "BUILDER" | "SEASON";
  description: string;
  rewardValue: number;
  progress: number;
  target: number;
  status: "AVAILABLE" | "CLAIMED" | "LOCKED";
}

export default function RewardsPanel({
  walletConnected,
  walletAddress,
  balanceUSDC,
  onAddBalance,
  onAddNotification,
  onConnectWallet,
}: RewardsPanelProps) {
  const [streakDays, setStreakDays] = useState(4);
  const [dailyClaimed, setDailyClaimed] = useState(false);
  const [filterCategory, setFilterCategory] = useState<"ALL" | "DAILY" | "TRADING" | "REFERRAL" | "PREDICTION" | "BUILDER">("ALL");

  // Mock rewards data
  const [rewards, setRewards] = useState<RewardItem[]>([
    {
      id: "r1",
      title: "First Margin Settlement",
      category: "TRADING",
      description: "Open any spot or perpetual position of size greater than $100 USDC.",
      rewardValue: 10,
      progress: 1,
      target: 1,
      status: "AVAILABLE"
    },
    {
      id: "r2",
      title: "High-Leverage Enthusiast",
      category: "TRADING",
      description: "Execute a perpetual trade using 10x or higher leverage.",
      rewardValue: 25,
      progress: 0,
      target: 1,
      status: "LOCKED"
    },
    {
      id: "r3",
      title: "Prediction Market Pioneer",
      category: "PREDICTION",
      description: "Resolve your first binary event yes/no prediction contract.",
      rewardValue: 15,
      progress: 1,
      target: 1,
      status: "AVAILABLE"
    },
    {
      id: "r4",
      title: "Consensus Ambassador",
      category: "REFERRAL",
      description: "Invite 3 active traders to register via your referral link.",
      rewardValue: 50,
      progress: 2,
      target: 3,
      status: "LOCKED"
    },
    {
      id: "r5",
      title: "Platform Builder Incentive",
      category: "BUILDER",
      description: "Configure your custom builder SDK fee collection and process $10K in client volume.",
      rewardValue: 100,
      progress: 6500,
      target: 10000,
      status: "LOCKED"
    },
    {
      id: "r6",
      title: "Anonymous Liquid Forecast Master",
      category: "PREDICTION",
      description: "Maintain a winning streak of 3 consecutive prediction bets.",
      rewardValue: 75,
      progress: 3,
      target: 3,
      status: "AVAILABLE"
    }
  ]);

  const handleClaimDaily = () => {
    if (!walletConnected) {
      onConnectWallet();
      return;
    }
    if (dailyClaimed) return;

    setDailyClaimed(true);
    setStreakDays(prev => prev + 1);
    onAddBalance(5.00);
    onAddNotification("Daily Claim Succeeded", "Successfully claimed your daily reward of $5.00 USDC!", "success");
  };

  const handleClaimReward = (id: string, value: number) => {
    if (!walletConnected) {
      onConnectWallet();
      return;
    }

    setRewards(prev => prev.map(r => r.id === id ? { ...r, status: "CLAIMED" as const } : r));
    onAddBalance(value);
    onAddNotification("Reward Voucher Claimed", `Successfully claimed reward of $${value}.00 USDC!`, "success");
  };

  const filteredRewards = rewards.filter(r => filterCategory === "ALL" || r.category === filterCategory);

  return (
    <div className="space-y-2 text-gray-200 animate-in fade-in duration-300" id="rewards-panel-root">
      
      {/* Title Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-brand-border pb-2">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-yellow-500/10 border border-yellow-500/20 text-yellow-500 text-[9px] font-bold uppercase tracking-wider mb-1">
            <Gift className="w-3.5 h-3.5 text-yellow-500" /> Anonymous Liquid Growth Vouchers
          </div>
          <h1 className="font-display font-medium text-xl text-brand-text tracking-tight uppercase">Rewards & Incentives</h1>
          <p className="text-xs text-gray-400 mt-0.5">
            Complete daily, weekly, or specific platform achievements to unlock redeemable USDC cash-vouchers.
          </p>
        </div>

      </div>

      {/* Clean Empty State */}
      <div className="flex flex-col items-center justify-center py-20 bg-brand-surface border border-brand-border rounded-3xl text-center shadow-lg">
        <Gift className="w-10 h-10 text-gray-600 mb-3" />
        <p className="text-sm font-mono font-medium text-gray-400">Rewards system not connected</p>
      </div>

    </div>
  );
}
