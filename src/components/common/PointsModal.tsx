/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, Trophy, Twitter, MessageSquare, Send, Mail, CheckCircle, Calendar, Sparkles, Star } from "lucide-react";

interface PointsModalProps {
  isOpen: boolean;
  onClose: () => void;
  walletAddress?: string;
}

interface SocialTask {
  id: string;
  title: string;
  points: number;
  icon: any;
  actionLabel: string;
  claimedKey: string;
  category: string;
  description: string;
}

export default function PointsModal({ isOpen, onClose, walletAddress }: PointsModalProps) {
  const [points, setPoints] = useState<number>(() => {
    const saved = localStorage.getItem("aether_points_balance");
    return saved ? parseInt(saved) : 1250; // starts with a warm welcome balance
  });

  const [claimedTasks, setClaimedTasks] = useState<Record<string, boolean>>(() => {
    const tasks = ["twitter", "discord", "telegram", "newsletter", "daily"];
    const status: Record<string, boolean> = {};
    tasks.forEach((t) => {
      status[t] = localStorage.getItem(`aether_task_${t}_claimed`) === "true";
    });
    return status;
  });

  const [loadingTask, setLoadingTask] = useState<string | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [dailyLastChecked, setDailyLastChecked] = useState<string>(() => {
    return localStorage.getItem("aether_task_daily_last_date") || "";
  });

  useEffect(() => {
    localStorage.setItem("aether_points_balance", points.toString());
  }, [points]);

  const triggerNotification = (title: string, desc: string, type: "success" | "info" | "warning") => {
    window.dispatchEvent(
      new CustomEvent("trading-notification", {
        detail: { title, description: desc, type },
      })
    );
  };

  const handleClaimTask = (taskId: string, pointsReward: number) => {
    if (claimedTasks[taskId]) return;

    if (taskId === "newsletter") {
      if (!newsletterEmail || !newsletterEmail.includes("@")) {
        triggerNotification("Invalid Email", "Please enter a valid email address.", "warning");
        return;
      }
    }

    if (taskId === "daily") {
      const today = new Date().toDateString();
      if (dailyLastChecked === today) {
        triggerNotification("Already Claimed", "You have already claimed your daily check-in points for today!", "warning");
        return;
      }
    }

    setLoadingTask(taskId);

    // Simulate real checking/claiming verification
    setTimeout(() => {
      setPoints((prev) => prev + pointsReward);
      const newClaimed = { ...claimedTasks, [taskId]: true };
      setClaimedTasks(newClaimed);
      localStorage.setItem(`aether_task_${taskId}_claimed`, "true");

      if (taskId === "daily") {
        const today = new Date().toDateString();
        setDailyLastChecked(today);
        localStorage.setItem("aether_task_daily_last_date", today);
        // Allow daily task to be reusable on next day, but keep local state claimed for now
      }

      setLoadingTask(null);
      triggerNotification(
        "Points Claimed! 🎉",
        `Earned +${pointsReward} points successfully. Your balance is now ${points + pointsReward} points!`,
        "success"
      );
    }, 1500);
  };

  // Check if daily check-in is ready for next day
  const isDailyCheckInReady = () => {
    const today = new Date().toDateString();
    return dailyLastChecked !== today;
  };

  const tasks: SocialTask[] = [
    {
      id: "daily",
      title: "Daily Loyalty Check-In",
      points: 100,
      icon: Calendar,
      actionLabel: "Check In",
      claimedKey: "daily",
      category: "Daily Reward",
      description: "Log in and check in daily to secure steady points.",
    },
    {
      id: "twitter",
      title: "Follow Anonymous Liquid on X",
      points: 250,
      icon: Twitter,
      actionLabel: "Follow on X",
      claimedKey: "twitter",
      category: "Social Media",
      description: "Follow our official handle to stay updated with L1 ledger changes.",
    },
    {
      id: "discord",
      title: "Join Our Discord Community",
      points: 300,
      icon: MessageSquare,
      actionLabel: "Join Discord",
      claimedKey: "discord",
      category: "Community",
      description: "Engage with VIP elite traders and share premium feedback.",
    },
    {
      id: "telegram",
      title: "Subscribe to Telegram Broadcast",
      points: 150,
      icon: Send,
      actionLabel: "Subscribe Telegram",
      claimedKey: "telegram",
      category: "Social Media",
      description: "Get real-time system alerts and funding announcements.",
    },
    {
      id: "newsletter",
      title: "Subscribe to Premium Newsletter",
      points: 200,
      icon: Mail,
      actionLabel: "Subscribe",
      claimedKey: "newsletter",
      category: "Subscription",
      description: "Receive weekly alpha digests and VIP liquidity alerts.",
    },
  ];

  const getTier = (pts: number) => {
    if (pts >= 3500) return { name: "Elite Gold", next: "Max Tier reached", progress: 100 };
    if (pts >= 2200) return { name: "Pro Platinum", next: "Elite Gold (3,500 pts)", progress: ((pts - 2200) / 1300) * 100 };
    if (pts >= 1200) return { name: "Prime Silver", next: "Pro Platinum (2,200 pts)", progress: ((pts - 1200) / 1000) * 100 };
    return { name: "Standard Bronze", next: "Prime Silver (1,200 pts)", progress: (pts / 1200) * 100 };
  };

  const currentTier = getTier(points);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop overlay styled to match the active theme background implicitly */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/60 backdrop-blur-md"
        />

        {/* Modal Content container */}
        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 15 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 15 }}
          transition={{ type: "spring", duration: 0.4 }}
          className="relative w-[92vw] sm:w-[540px] md:w-[680px] lg:w-[760px] max-w-3xl max-h-[88vh] flex flex-col overflow-hidden rounded-xl border border-[var(--border-brand)] bg-[var(--bg-card)] p-4 sm:p-6 text-[var(--text-primary)] shadow-2xl select-none font-mono"
        >
          {/* Top colored background glow matching active theme accent */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-[var(--accent-primary)] opacity-80" />

          {/* Modal Header */}
          <div className="flex items-center justify-between border-b border-[var(--divider-brand)] pb-2.5 shrink-0">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[var(--accent-primary)]" />
              <div>
                <h3 className="text-xs font-black tracking-wider uppercase">Airdrop/Point Hub</h3>
                <p className="text-[9px] text-[var(--text-muted)]">Complete tasks and claim your points allocation</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-overlay-normal)] hover:text-[var(--text-primary)] transition-all cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Current Score Board */}
          <div className="mt-2.5 bg-[var(--bg-secondary)] border border-[var(--border-brand)] p-2.5 rounded-lg space-y-2 shrink-0">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[8px] text-[var(--text-muted)] block font-bold uppercase tracking-widest">Airdrop / Points Balance</span>
                <span className="text-xl font-black text-[var(--text-primary)] flex items-center gap-1">
                  <Sparkles className="w-4 h-4 text-[var(--accent-primary)]" />
                  {points.toLocaleString()} <span className="text-[10px] text-[var(--text-muted)] font-normal uppercase">pts</span>
                </span>
              </div>
              <div className="text-right">
                <span className="text-[8px] text-[var(--text-muted)] block font-bold uppercase tracking-widest">VIP Tier</span>
                <span className="text-[10px] font-black text-[var(--accent-primary)] bg-[var(--accent-secondary)] px-2 py-0.5 rounded border border-[var(--accent-primary)]/20 inline-block uppercase">
                  {currentTier.name}
                </span>
              </div>
            </div>

            {/* Loyalty tier bar */}
            <div className="space-y-0.5">
              <div className="flex justify-between text-[7.5px] text-[var(--text-muted)] uppercase tracking-wide">
                <span>Progress to next tier</span>
                <span>{currentTier.next}</span>
              </div>
              <div className="w-full h-1 bg-[var(--bg-main)] rounded-full overflow-hidden border border-[var(--border-brand)]">
                <div
                  className="h-full bg-[var(--accent-primary)] transition-all duration-500 rounded-full"
                  style={{ width: `${currentTier.progress}%` }}
                />
              </div>
            </div>
          </div>

          {/* Task List Header */}
          <div className="mt-3 mb-1.5 flex justify-between items-center text-[8px] text-[var(--text-muted)] font-black tracking-wider uppercase border-b border-[var(--divider-brand)] pb-1 shrink-0">
            <span>AVAILABLE TASKS</span>
            <span>REWARD</span>
          </div>

          {/* Scrollable Tasks Container */}
          <div className="space-y-2 max-h-[210px] overflow-y-auto pr-1 flex-1">
            {tasks.map((task) => {
              const Icon = task.icon;
              const isClaimed = task.id === "daily" ? !isDailyCheckInReady() : claimedTasks[task.id];
              const isLoading = loadingTask === task.id;

              return (
                <div
                  key={task.id}
                  className={`flex items-start justify-between p-2 rounded-lg border transition-all ${
                    isClaimed
                      ? "bg-[var(--bg-main)]/50 border-[var(--border-brand)]/50 opacity-60"
                      : "bg-[var(--bg-secondary)] border-[var(--border-brand)] hover:border-[var(--accent-primary)]/30"
                  }`}
                >
                  <div className="flex items-start gap-2 min-w-0 flex-1">
                    <div className="mt-0.5 p-1 rounded-md bg-[var(--bg-main)] border border-[var(--border-brand)] text-[var(--accent-primary)] shrink-0">
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1 flex-wrap">
                        <span className="text-[10px] font-bold text-[var(--text-primary)] leading-tight">{task.title}</span>
                        <span className="text-[6.5px] text-[var(--text-muted)] font-semibold border border-[var(--border-brand)] px-1 rounded uppercase">
                          {task.category}
                        </span>
                      </div>
                      <p className="text-[7.5px] text-[var(--text-muted)] leading-tight mt-0.5">{task.description}</p>

                      {/* Custom input for newsletter */}
                      {task.id === "newsletter" && !isClaimed && (
                        <div className="mt-1.5 flex max-w-xs">
                          <input
                            type="email"
                            placeholder="your@email.com"
                            value={newsletterEmail}
                            onChange={(e) => setNewsletterEmail(e.target.value)}
                            className="flex-grow bg-[var(--bg-main)] border border-[var(--border-brand)] focus:border-[var(--accent-primary)] px-2 py-0.5 rounded-l-md text-[8px] text-[var(--text-primary)] focus:outline-none"
                          />
                          <button
                            disabled={isLoading}
                            onClick={() => handleClaimTask("newsletter", task.points)}
                            className="bg-[var(--accent-primary)] text-neutral-900 px-2 rounded-r-md text-[8px] font-black uppercase cursor-pointer"
                          >
                            {isLoading ? "..." : "Sub"}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="text-right flex flex-col items-end justify-between self-stretch pl-1.5 min-w-[65px] shrink-0">
                    <span className="text-[9px] font-black text-[var(--accent-primary)] bg-[var(--accent-secondary)] px-1 py-0.5 rounded border border-[var(--accent-primary)]/10">
                      +{task.points} Pts
                    </span>

                    {task.id !== "newsletter" && (
                      <button
                        disabled={isClaimed || isLoading}
                        onClick={() => handleClaimTask(task.id, task.points)}
                        className={`mt-1 px-1.5 py-0.5 text-[7.5px] font-black uppercase rounded border transition-all cursor-pointer ${
                          isClaimed
                            ? "bg-transparent border-[var(--border-brand)] text-emerald-400 font-bold flex items-center gap-0.5"
                            : "bg-[var(--accent-primary)] text-neutral-900 border-transparent hover:opacity-90"
                        }`}
                      >
                        {isLoading ? (
                          <div className="w-2 h-2 border-2 border-neutral-900 border-t-transparent rounded-full animate-spin" />
                        ) : isClaimed ? (
                          <>
                            <CheckCircle className="w-2 h-2" />
                            Done
                          </>
                        ) : (
                          task.actionLabel
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer details */}
          <div className="mt-2.5 pt-2 border-t border-[var(--divider-brand)] text-center shrink-0">
            <p className="text-[7px] text-[var(--text-muted)] leading-normal uppercase">
              * Note: Points are stored safely in browser storage. Rewards & allocations subject to system terms.
            </p>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
