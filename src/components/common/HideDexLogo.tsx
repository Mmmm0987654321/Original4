/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * HideDex Official Logo Component
 * Matches official HideDex gold geometric branding
 */

import React from "react";

interface HideDexLogoProps {
  size?: number | string;
  showText?: boolean;
  textSize?: string;
  className?: string;
}

export const HideDexLogo: React.FC<HideDexLogoProps> = ({
  size = 32,
  showText = true,
  textSize = "text-lg",
  className = "",
}) => {
  return (
    <div className={`flex items-center gap-2.5 select-none ${className}`}>
      {/* Official HideDex Gold Geometric Icon Mark */}
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 transition-transform duration-300 group-hover:scale-105"
      >
        <defs>
          <linearGradient id="hdGoldGrad1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFF2B2" />
            <stop offset="35%" stopColor="#F5D061" />
            <stop offset="70%" stopColor="#D4A017" />
            <stop offset="100%" stopColor="#996E00" />
          </linearGradient>

          <linearGradient id="hdGoldGrad2" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFDE6A" />
            <stop offset="50%" stopColor="#C89116" />
            <stop offset="100%" stopColor="#7A4E00" />
          </linearGradient>

          <linearGradient id="hdGoldEdge" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#FFECA8" />
            <stop offset="50%" stopColor="#D4A017" />
            <stop offset="100%" stopColor="#805300" />
          </linearGradient>

          <radialGradient id="hdGoldGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#F5D061" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#D4A017" stopOpacity="0" />
          </radialGradient>

          <filter id="goldBloom" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* Ambient Subtle Glow */}
        <circle cx="50" cy="50" r="44" fill="url(#hdGoldGlow)" />

        {/* Outer Hexagonal Shield Contour */}
        <path
          d="M50 6 L88 26 V74 L50 94 L12 74 V26 Z"
          fill="#0B0E14"
          stroke="url(#hdGoldGrad1)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {/* Left Wing / Stealth Facet */}
        <path
          d="M20 32 L50 16 L50 36 L28 48 L28 66 L20 62 Z"
          fill="url(#hdGoldGrad1)"
        />

        {/* Right Wing / Stealth Facet */}
        <path
          d="M80 32 L50 16 L50 36 L72 48 L72 66 L80 62 Z"
          fill="url(#hdGoldGrad2)"
        />

        {/* Center Monogram Geometric H-D Core */}
        <path
          d="M34 38 L44 32 V68 L34 62 Z"
          fill="url(#hdGoldGrad1)"
        />
        <path
          d="M66 38 L56 32 V68 L66 62 Z"
          fill="url(#hdGoldGrad2)"
        />
        {/* Horizontal Center Bar */}
        <path
          d="M34 47 H66 V53 H34 Z"
          fill="url(#hdGoldEdge)"
        />

        {/* Bottom Diamond Anchor */}
        <path
          d="M50 64 L62 72 L50 84 L38 72 Z"
          fill="url(#hdGoldGrad1)"
          stroke="#0B0E14"
          strokeWidth="1.5"
        />

        {/* Top Apex Accent */}
        <path
          d="M50 12 L56 16 L50 20 L44 16 Z"
          fill="#FFECA8"
        />
      </svg>

      {/* Brand Typography */}
      {showText && (
        <div className="flex flex-col">
          <span
            className={`font-black tracking-wider uppercase bg-gradient-to-r from-[#B47B00] via-[#8C5D00] to-[#5C3D00] dark:from-[#FFF0A0] dark:via-[#F5D061] dark:to-[#C89116] bg-clip-text text-transparent font-sans ${textSize}`}
            style={{ letterSpacing: "0.08em" }}
          >
            HIDEDEX
          </span>
        </div>
      )}
    </div>
  );
};

export default HideDexLogo;
