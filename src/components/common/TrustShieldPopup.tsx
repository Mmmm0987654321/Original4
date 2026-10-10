import React, { useState, useEffect } from "react";
import { useTrustShield, TrustShieldMode } from "../../lib/TrustShieldManager";
import { hasPrivacyPassword, setPrivacyPassword, verifyPrivacyPassword } from "../../lib/privacyPassword";
import { Shield, Lock, Eye, EyeOff, Check, X, KeyRound, Sparkles, AlertTriangle, ArrowRight } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface TrustShieldPopupProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TrustShieldPopup: React.FC<TrustShieldPopupProps> = ({ isOpen, onClose }) => {
  const { setMode, setPopupSeen, mode: currentTrustShieldMode } = useTrustShield();
  const [selectedMode, setSelectedMode] = useState<TrustShieldMode | null>(null);

  const [selectedDuration, setSelectedDuration] = useState<number>(() => {
    if (typeof window !== "undefined") {
      return parseInt(localStorage.getItem("trading_session_duration") || "8");
    }
    return 8;
  });

  // View state: "modes" | "create" | "verify"
  const [view, setView] = useState<"modes" | "create" | "verify">("modes");
  const [passwordInput, setPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pwError, setPwError] = useState("");

  useEffect(() => {
    if (isOpen) {
      const hasPassword = hasPrivacyPassword();
      const savedMode = (localStorage.getItem("trust_shield_mode") || currentTrustShieldMode || "STANDARD") as TrustShieldMode;
      
      setSelectedMode(savedMode);
      if (!hasPassword && (savedMode === "PRIVATE" || savedMode === "ANONYMOUS")) {
        setView("create");
      } else {
        setView("modes");
      }
      setPwError("");
      setPasswordInput("");
    }
  }, [isOpen]);

  const handleClose = () => {
    // Closing automatically applies Standard mode if nothing is set
    if (!localStorage.getItem("trustShieldMode")) {
      setMode("STANDARD");
      localStorage.setItem("trustShieldMode", "standard");
      localStorage.setItem("trust_shield_mode", "STANDARD");
    }
    setPopupSeen(true);
    setView("modes");
    onClose();
  };

  const handleContinue = () => {
    if (!selectedMode) return;

    // Check if transition is protected (security decreases)
    const isTransitionProtected = 
      (currentTrustShieldMode === "ANONYMOUS" && (selectedMode === "PRIVATE" || selectedMode === "STANDARD")) ||
      (currentTrustShieldMode === "PRIVATE" && selectedMode === "STANDARD");

    const hasPassword = hasPrivacyPassword();

    // Save selected trading session active duration
    localStorage.setItem("trading_session_duration", selectedDuration.toString());
    const expiryTime = Date.now() + selectedDuration * 60 * 60 * 1000;
    localStorage.setItem("trading_session_expiry", expiryTime.toString());

    if (isTransitionProtected && hasPassword) {
      // Transition is protected, must verify existing password first!
      setView("verify");
      setPasswordInput("");
      setPwError("");
    } else if (selectedMode === "STANDARD") {
      // Transition not protected, standard switch
      setMode("STANDARD");
      localStorage.setItem("trustShieldMode", "standard");
      localStorage.setItem("trust_shield_mode", "STANDARD");
      setPopupSeen(true);
      onClose();
    } else {
      // Transition is to PRIVATE or ANONYMOUS
      if (!hasPassword) {
        setView("create");
        setPasswordInput("");
        setPwError("");
      } else {
        // Password exists, transition is allowed without prompt (Standard -> Private/Anonymous)
        setMode(selectedMode);
        localStorage.setItem("trustShieldMode", selectedMode.toLowerCase());
        localStorage.setItem("trust_shield_mode", selectedMode);
        setPopupSeen(true);
        onClose();
      }
    }
  };

  const handleSaveAnonymousPassword = async () => {
    if (!passwordInput || passwordInput.length < 8) {
      setPwError("Password must be at least 8 characters long.");
      return;
    }
    // Save to local storage only, never send to any API or backend
    try {
      await setPrivacyPassword(passwordInput);
    } catch (err) {
      setPwError(err instanceof Error ? err.message : "Unable to secure password.");
      return;
    }
    
    // Save selected trading session active duration
    localStorage.setItem("trading_session_duration", selectedDuration.toString());
    const expiryTime = Date.now() + selectedDuration * 60 * 60 * 1000;
    localStorage.setItem("trading_session_expiry", expiryTime.toString());

    // Enable the selected mode (PRIVATE or ANONYMOUS)
    const targetMode = selectedMode || "PRIVATE";
    setMode(targetMode);
    localStorage.setItem("trustShieldMode", targetMode.toLowerCase());
    localStorage.setItem("trust_shield_mode", targetMode);
    
    // Automatically remember unlock for the current browser session and persistence
    localStorage.setItem("privacy_unlocked", "true");
    sessionStorage.setItem("funds_unlocked", "true");
    
    setPopupSeen(true);
    setView("modes");
    onClose();
  };

  const handleVerifyPassword = async () => {
    const authorized = await verifyPrivacyPassword(passwordInput).catch(() => false);
    if (authorized) {
      setMode(selectedMode!);
      localStorage.setItem("trustShieldMode", selectedMode!.toLowerCase());
      localStorage.setItem("trust_shield_mode", selectedMode!);
      
      // Save selected trading session active duration
      localStorage.setItem("trading_session_duration", selectedDuration.toString());
      const expiryTime = Date.now() + selectedDuration * 60 * 60 * 1000;
      localStorage.setItem("trading_session_expiry", expiryTime.toString());

      localStorage.setItem("privacy_unlocked", "true");
      sessionStorage.setItem("funds_unlocked", "true");
      
      setPopupSeen(true);
      setView("modes");
      onClose();
    } else {
      setPwError("Incorrect password. Please try again.");
    }
  };

  const handleGeneratePassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$%";
    const values = window.crypto.getRandomValues(new Uint8Array(18));
    const generated = Array.from(values, value => chars[value % chars.length]).join("");
    setPasswordInput(generated);
    setShowPassword(true);
    setPwError("");
  };

  const cards = [
    {
      id: "STANDARD" as const,
      title: "Standard Mode",
      subtitle: "Default Visibility",
      description: "Everything visible like normal. Full wallet addresses, portfolio values, position/trade history, and leaderboard rankings are displayed.",
      icon: Eye,
      isPlaceholder: false,
    },
    {
      id: "PRIVATE" as const,
      title: "Private Mode",
      subtitle: "Enhanced Privacy",
      description: "Short wallet format (0x1234...abcd). Portfolios are optionally masked, trade/position histories are hidden by default, and share cards hide sensitive values.",
      icon: Shield,
      isPlaceholder: false,
    },
    {
      id: "ANONYMOUS" as const,
      title: "Anonymous Mode",
      subtitle: "Maximum Local Privacy",
      description: "Ultimate identity protection. Selected parts of UI are hidden entirely. Security, languages, and histories are omitted. Funds are password locked locally.",
      icon: Lock,
      isPlaceholder: false,
    },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-md"
          />

          {/* Dialog Container (Compact width: approx 450px) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            transition={{ type: "spring", duration: 0.4 }}
            className="relative w-full max-w-[450px] md:max-w-[560px] bg-brand-surface border border-brand-border/80 rounded-2xl shadow-2xl p-5 sm:p-6 overflow-hidden z-10 flex flex-col gap-4 text-left"
          >
            {/* Header */}
            <div className="flex items-start justify-between relative">
              <div className="space-y-1 pr-4">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-accent/10 rounded-lg text-accent border border-accent/20">
                    <Shield className="w-5 h-5" />
                  </div>
                  <h3 className="font-display font-black text-brand-text text-base uppercase tracking-wider">
                    Trust Shield
                  </h3>
                </div>
                <p className="text-[10px] md:text-[11px] text-gray-400 leading-normal mt-1.5">
                  Choose how Anonymous Liquid will display your trading information
                </p>
              </div>
              <button
                onClick={handleClose}
                className="p-1.5 text-gray-500 hover:text-brand-text hover:bg-brand-overlay-normal rounded-xl transition-all cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <AnimatePresence mode="wait">
              {view === "modes" ? (
                <motion.div
                  key="mode-list"
                  initial={{ opacity: 0, x: -15 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 15 }}
                  className="flex flex-col gap-2.5 relative"
                >
                  {/* Trading Session Active Duration (Right to Left visual order) */}
                  <div className="space-y-1.5 pb-2 border-b border-brand-border/40">
                    <label className="text-[9px] font-black uppercase tracking-wider text-gray-400 font-mono flex items-center justify-between">
                      <span>Trading Session Active Duration</span>
                      <span className="text-[8px] bg-accent/10 text-accent px-1.5 py-0.5 rounded font-bold font-mono">Auto Logout</span>
                    </label>
                    <div className="flex flex-row-reverse gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedDuration(8)}
                        className={`flex-1 py-1.5 rounded-xl text-[10px] font-mono font-bold border transition-all cursor-pointer ${
                          selectedDuration === 8
                            ? "bg-accent/20 border-accent text-accent"
                            : "bg-brand-bg/40 border-brand-border/60 text-gray-400 hover:border-brand-text/30"
                        }`}
                      >
                        8 Hours
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedDuration(12)}
                        className={`flex-1 py-1.5 rounded-xl text-[10px] font-mono font-bold border transition-all cursor-pointer ${
                          selectedDuration === 12
                            ? "bg-accent/20 border-accent text-accent"
                            : "bg-brand-bg/40 border-brand-border/60 text-gray-400 hover:border-brand-text/30"
                        }`}
                      >
                        12 Hours
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedDuration(24)}
                        className={`flex-1 py-1.5 rounded-xl text-[10px] font-mono font-bold border transition-all cursor-pointer ${
                          selectedDuration === 24
                            ? "bg-accent/20 border-accent text-accent"
                            : "bg-brand-bg/40 border-brand-border/60 text-gray-400 hover:border-brand-text/30"
                        }`}
                      >
                        24 Hours
                      </button>
                    </div>
                  </div>

                  {cards.map((card) => {
                    const Icon = card.icon;
                    const isSelected = selectedMode === card.id;
                    const isPlaceholder = card.isPlaceholder;

                    return (
                      <button
                        key={card.id}
                        type="button"
                        disabled={isPlaceholder}
                        onClick={() => {
                          if (!isPlaceholder) {
                            setSelectedMode(card.id);
                          }
                        }}
                        className={`w-full p-3 rounded-xl border transition-all text-left flex gap-3 group relative ${
                          isPlaceholder
                            ? "bg-brand-bg/20 border-brand-border/20 opacity-40 cursor-not-allowed"
                            : isSelected
                            ? "bg-brand-overlay-active border-accent shadow-md shadow-accent/5 cursor-pointer"
                            : "bg-brand-bg/40 border-brand-border/40 hover:border-brand-text/30 hover:bg-brand-overlay-subtle cursor-pointer"
                        }`}
                      >
                        <div
                          className={`p-2 rounded-lg shrink-0 border transition-colors ${
                            isPlaceholder
                              ? "bg-brand-bg/50 border-brand-border/30 text-gray-600"
                              : isSelected
                              ? "bg-accent/10 border-accent/30 text-accent"
                              : "bg-brand-bg/80 border-brand-border/60 text-gray-500 group-hover:text-brand-text"
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>

                        <div className="space-y-0.5 flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span
                              className={`text-xs font-black uppercase tracking-wider ${
                                isPlaceholder
                                  ? "text-gray-500"
                                  : isSelected
                                  ? "text-accent"
                                  : "text-brand-text"
                              }`}
                            >
                              {card.title}
                            </span>
                            {isPlaceholder ? (
                              <span className="text-[8px] bg-brand-border/40 text-gray-400 px-1.5 py-0.5 rounded uppercase font-bold tracking-wider">
                                Placeholder
                              </span>
                            ) : isSelected ? (
                              <div className="w-4 h-4 rounded-full bg-accent text-brand-bg flex items-center justify-center">
                                <Check className="w-2.5 h-2.5 stroke-[4px]" />
                              </div>
                            ) : null}
                          </div>
                          <span className="text-[9px] font-bold text-gray-500 block">
                            {card.subtitle}
                          </span>
                          <p className="text-[9px] text-gray-400 leading-relaxed font-normal mt-1">
                            {card.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}

                  {/* Buttons */}
                  <div className="flex gap-2.5 mt-2 relative">
                    <button
                      type="button"
                      onClick={handleClose}
                      className="flex-1 py-2 bg-brand-bg hover:bg-brand-overlay-subtle border border-brand-border text-gray-400 hover:text-brand-text font-black text-[11px] uppercase tracking-wider rounded-xl transition-all cursor-pointer text-center"
                    >
                      Close
                    </button>
                    <button
                      type="button"
                      disabled={!selectedMode}
                      onClick={handleContinue}
                      className={`flex-1 py-2 font-black text-[11px] uppercase tracking-wider rounded-xl transition-all text-center flex items-center justify-center gap-1 cursor-pointer ${
                        selectedMode
                          ? "bg-accent hover:opacity-90 text-brand-bg shadow-md shadow-accent/10"
                          : "bg-brand-overlay-normal text-gray-500 border border-brand-border/40 cursor-not-allowed"
                      }`}
                    >
                      Continue
                    </button>
                  </div>
                </motion.div>
              ) : view === "create" ? (
                <motion.div
                  key="password-setup"
                  initial={{ opacity: 0, x: 15 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -15 }}
                  className="space-y-4 font-sans"
                >
                  <div className="bg-brand-bg/60 border border-brand-border/60 rounded-xl p-3 flex gap-2.5 items-start">
                    <KeyRound className="w-4.5 h-4.5 text-accent shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-extrabold text-accent uppercase tracking-wider font-mono">Create Privacy Password</span>
                      <p className="text-[9px] text-gray-400 leading-relaxed font-normal">
                        Your password is verified using a salted, one-way local hash. Never use a wallet recovery phrase here.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center">
                      <label className="text-[9px] font-black uppercase tracking-wider text-gray-400 font-mono">
                        Create Local Password
                      </label>
                      <button
                        type="button"
                        onClick={handleGeneratePassword}
                        className="text-[9px] font-bold text-accent hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Generate Strong Password</span>
                      </button>
                    </div>

                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        value={passwordInput}
                        onChange={(e) => {
                          setPasswordInput(e.target.value);
                          setPwError("");
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            handleSaveAnonymousPassword();
                          }
                        }}
                        placeholder="Type password (minimum 8 chars)"
                        className="w-full bg-black/40 border border-brand-border hover:border-brand-text/30 rounded-xl pl-3 py-2 text-xs font-mono text-brand-text focus:outline-none focus:ring-1 focus:ring-accent/50 focus:border-accent/50 transition-all"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-brand-text cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    {pwError && (
                      <p className="text-[9px] font-mono font-bold text-rose-400 mt-1 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span>{pwError}</span>
                      </p>
                    )}
                  </div>

                  {/* Password creation actions */}
                  <div className="flex gap-2.5 pt-1 relative">
                    <button
                      type="button"
                      onClick={() => {
                        setView("modes");
                        setPasswordInput("");
                        setPwError("");
                      }}
                      className="flex-1 py-2 bg-brand-bg hover:bg-brand-overlay-subtle border border-brand-border text-gray-400 hover:text-brand-text font-black text-[11px] uppercase tracking-wider rounded-xl transition-all cursor-pointer text-center"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      disabled={!passwordInput || passwordInput.length < 8}
                      onClick={handleSaveAnonymousPassword}
                      className={`flex-1 py-2 font-black text-[11px] uppercase tracking-wider rounded-xl transition-all text-center flex items-center justify-center gap-1 cursor-pointer ${
                        passwordInput && passwordInput.length >= 8
                          ? "bg-accent hover:opacity-90 text-brand-bg shadow-md shadow-accent/10"
                          : "bg-brand-overlay-normal text-gray-500 border border-brand-border/40 cursor-not-allowed"
                      }`}
                    >
                      <span>Enable {selectedMode === "PRIVATE" ? "Private" : "Anonymous"}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="password-verify"
                  initial={{ opacity: 0, x: 15 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -15 }}
                  className="space-y-4 font-sans"
                >
                  <div className="bg-brand-bg/60 border border-brand-border/60 rounded-xl p-3 flex gap-2.5 items-start">
                    <Lock className="w-4.5 h-4.5 text-accent shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-extrabold text-accent uppercase tracking-wider font-mono">Unlock {selectedMode === "PRIVATE" ? "Private" : "Anonymous"} Mode</span>
                      <p className="text-[9px] text-gray-400 leading-relaxed font-normal">
                        Please enter your local privacy password to unlock your secure session and activate {selectedMode === "PRIVATE" ? "Private" : "Anonymous"} Mode.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center">
                      <label className="text-[9px] font-black uppercase tracking-wider text-gray-400 font-mono">
                        Enter Privacy Password
                      </label>
                    </div>

                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        value={passwordInput}
                        onChange={(e) => {
                          setPasswordInput(e.target.value);
                          setPwError("");
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            handleVerifyPassword();
                          }
                        }}
                        placeholder="Enter password to unlock"
                        className="w-full bg-black/40 border border-brand-border hover:border-brand-text/30 rounded-xl pl-3 py-2 text-xs font-mono text-brand-text focus:outline-none focus:ring-1 focus:ring-accent/50 focus:border-accent/50 transition-all"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-brand-text cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    {pwError && (
                      <p className="text-[9px] font-mono font-bold text-rose-400 mt-1 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span>{pwError}</span>
                      </p>
                    )}
                  </div>

                  {/* Password verification actions */}
                  <div className="flex gap-2.5 pt-1 relative">
                    <button
                      type="button"
                      onClick={() => {
                        setView("modes");
                        setPasswordInput("");
                        setPwError("");
                      }}
                      className="flex-1 py-2 bg-brand-bg hover:bg-brand-overlay-subtle border border-brand-border text-gray-400 hover:text-brand-text font-black text-[11px] uppercase tracking-wider rounded-xl transition-all cursor-pointer text-center"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      disabled={!passwordInput}
                      onClick={handleVerifyPassword}
                      className={`flex-1 py-2 font-black text-[11px] uppercase tracking-wider rounded-xl transition-all text-center flex items-center justify-center gap-1 cursor-pointer ${
                        passwordInput
                          ? "bg-accent hover:opacity-90 text-brand-bg shadow-md shadow-accent/10"
                          : "bg-brand-overlay-normal text-gray-500 border border-brand-border/40 cursor-not-allowed"
                      }`}
                    >
                      <span>Unlock & Activate</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
