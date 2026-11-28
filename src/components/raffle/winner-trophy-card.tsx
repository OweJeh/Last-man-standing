"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import confetti from "canvas-confetti";
import { ArrowLeft, Camera, RotateCcw, Sparkles } from "lucide-react";
import { formatGhs } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface WinnerTrophyCardProps {
  roundId: string;
  roundName: string;
  roundCode: string;
  displayName: string;
  assignedNumber: number;
  position: 1 | 2 | 3;
  prizePesewas: number;
}

const TROPHY_TIERS: Record<
  1 | 2 | 3,
  {
    rankLabel: string;
    medalName: string;
    cupGradientStart: string;
    cupGradientMid: string;
    cupGradientEnd: string;
    rimColor: string;
    lmsTextColor: string;
    borderClass: string;
    glowBg: string;
    badgeClass: string;
    accentText: string;
    confettiColors: string[];
  }
> = {
  1: {
    rankLabel: "1ST PLACE · GOLD CHAMPION",
    medalName: "GOLD",
    cupGradientStart: "#FFF3C4",
    cupGradientMid: "#D8B66B",
    cupGradientEnd: "#8F6B24",
    rimColor: "#FFF6D6",
    lmsTextColor: "#241804",
    borderClass: "border-[#D8B66B]/70 shadow-[0_0_90px_rgba(216,182,107,0.28)]",
    glowBg: "bg-[radial-gradient(circle_at_center,rgba(216,182,107,0.34),transparent_65%)]",
    badgeClass: "border-[#D8B66B]/60 bg-[#D8B66B]/20 text-[#FFF3C4]",
    accentText: "text-[#D8B66B]",
    confettiColors: ["#D8B66B", "#FFF3C4", "#FFFFFF", "#EF3038"],
  },
  2: {
    rankLabel: "2ND PLACE · SILVER WINNER",
    medalName: "SILVER",
    cupGradientStart: "#F9FAFB",
    cupGradientMid: "#C0C7D1",
    cupGradientEnd: "#6B7280",
    rimColor: "#FFFFFF",
    lmsTextColor: "#111827",
    borderClass: "border-[#D1D5DB]/70 shadow-[0_0_80px_rgba(209,213,219,0.22)]",
    glowBg: "bg-[radial-gradient(circle_at_center,rgba(209,213,219,0.28),transparent_65%)]",
    badgeClass: "border-[#D1D5DB]/50 bg-[#D1D5DB]/15 text-[#F3F4F6]",
    accentText: "text-[#E5E7EB]",
    confettiColors: ["#E5E7EB", "#9CA3AF", "#FFFFFF"],
  },
  3: {
    rankLabel: "3RD PLACE · BRONZE WINNER",
    medalName: "BRONZE",
    cupGradientStart: "#F7C59F",
    cupGradientMid: "#CD7F32",
    cupGradientEnd: "#6E3D11",
    rimColor: "#FDE2CC",
    lmsTextColor: "#241102",
    borderClass: "border-[#CD7F32]/70 shadow-[0_0_80px_rgba(205,127,50,0.24)]",
    glowBg: "bg-[radial-gradient(circle_at_center,rgba(205,127,50,0.28),transparent_65%)]",
    badgeClass: "border-[#CD7F32]/60 bg-[#CD7F32]/20 text-[#F4C493]",
    accentText: "text-[#E09B5B]",
    confettiColors: ["#CD7F32", "#E09B5B", "#FFFFFF"],
  },
};

export function WinnerTrophyCard({
  roundId,
  roundName,
  roundCode,
  displayName,
  assignedNumber,
  position,
  prizePesewas,
}: WinnerTrophyCardProps) {
  const [animKey, setAnimKey] = useState(0);
  const [animating, setAnimating] = useState(true);
  const tier = TROPHY_TIERS[position];

  useEffect(() => {
    setAnimating(true);

    try {
      confetti({
        particleCount: 100,
        spread: 85,
        startVelocity: 46,
        origin: { x: 0.5, y: 0.45 },
        colors: tier.confettiColors,
        ticks: 210,
      });
    } catch {
      // ignore confetti errors
    }

    const midBurst = setTimeout(() => {
      try {
        confetti({
          particleCount: 55,
          angle: 60,
          spread: 55,
          origin: { x: 0.15, y: 0.6 },
          colors: tier.confettiColors,
          ticks: 170,
        });
        confetti({
          particleCount: 55,
          angle: 120,
          spread: 55,
          origin: { x: 0.85, y: 0.6 },
          colors: tier.confettiColors,
          ticks: 170,
        });
      } catch {
        // ignore
      }
    }, 1200);

    const endTimer = setTimeout(() => {
      setAnimating(false);
    }, 5000);

    return () => {
      clearTimeout(midBurst);
      clearTimeout(endTimer);
    };
  }, [animKey, tier.confettiColors]);

  return (
    <div className="mx-auto max-w-xl px-4 py-8 sm:py-12 space-y-6">
      {/* Top Action Bar (outside the screenshot card) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={`/live/${roundId}`}>
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4" />
            Back to Raffle
          </Button>
        </Link>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setAnimKey((k) => k + 1)}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Replay 5s Animation
          </Button>
        </div>
      </div>

      {/* Screenshot-Ready Official Trophy Poster */}
      <motion.div
        key={animKey}
        initial={{ opacity: 0, scale: 0.94, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
        className={cn(
          "relative overflow-hidden rounded-3xl border-2 bg-[#0B0B0C] p-7 sm:p-10 text-center",
          tier.borderClass
        )}
      >
        {/* Subtle arena grid + tier radial glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 arena-grid-bg opacity-45"
        />
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0.3, scale: 0.85 }}
          animate={{ opacity: [0.4, 0.95, 0.7], scale: [0.9, 1.08, 1] }}
          transition={{ duration: 2.4, ease: "easeInOut" }}
          className={cn("pointer-events-none absolute -top-10 inset-x-0 h-80 blur-2xl", tier.glowBg)}
        />

        <div className="relative z-10 flex flex-col items-center space-y-5">
          {/* Position Pill */}
          <motion.span
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25, duration: 0.5 }}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.2em]",
              tier.badgeClass
            )}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {tier.rankLabel}
          </motion.span>

          {/* Custom LMS Bold Trophy SVG */}
          <motion.div
            initial={{ opacity: 0, scale: 0.65, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 170, damping: 16, delay: 0.15 }}
            className="relative py-2"
          >
            <svg
              viewBox="0 0 220 220"
              className="h-48 w-48 sm:h-56 sm:w-56 drop-shadow-[0_14px_30px_rgba(0,0,0,0.75)]"
              role="img"
              aria-label={`LMS ${tier.medalName} Trophy`}
            >
              <defs>
                <linearGradient id={`trophy-grad-${position}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={tier.cupGradientStart} />
                  <stop offset="50%" stopColor={tier.cupGradientMid} />
                  <stop offset="100%" stopColor={tier.cupGradientEnd} />
                </linearGradient>
                <linearGradient id={`trophy-base-${position}`} x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#2A2A2E" />
                  <stop offset="100%" stopColor="#121215" />
                </linearGradient>
              </defs>

              {/* Left Handle */}
              <path
                d="M 55 48 C 24 48, 22 98, 58 106"
                fill="none"
                stroke={`url(#trophy-grad-${position})`}
                strokeWidth="10"
                strokeLinecap="round"
              />
              {/* Right Handle */}
              <path
                d="M 165 48 C 196 48, 198 98, 162 106"
                fill="none"
                stroke={`url(#trophy-grad-${position})`}
                strokeWidth="10"
                strokeLinecap="round"
              />

              {/* Main Cup Body */}
              <path
                d="M 52 36 L 168 36 L 156 105 C 151 132, 132 146, 110 146 C 88 146, 69 132, 64 105 Z"
                fill={`url(#trophy-grad-${position})`}
              />

              {/* Cup Top Rim */}
              <rect
                x="46"
                y="28"
                width="128"
                height="12"
                rx="6"
                fill={tier.rimColor}
              />

              {/* Stem */}
              <rect
                x="98"
                y="144"
                width="24"
                height="26"
                rx="4"
                fill={`url(#trophy-grad-${position})`}
              />

              {/* Base Collar */}
              <rect
                x="78"
                y="166"
                width="64"
                height="12"
                rx="5"
                fill={`url(#trophy-grad-${position})`}
              />

              {/* Pedestal Base */}
              <rect
                x="56"
                y="178"
                width="108"
                height="28"
                rx="6"
                fill={`url(#trophy-base-${position})`}
                stroke={tier.cupGradientMid}
                strokeWidth="2"
              />

              {/* Bold LMS engraved on the Trophy Cup */}
              <text
                x="110"
                y="96"
                textAnchor="middle"
                fill={tier.lmsTextColor}
                fontSize="36"
                fontWeight="900"
                letterSpacing="2"
                style={{ fontFamily: "var(--font-space-grotesk), sans-serif" }}
              >
                LMS
              </text>

              {/* Rank Plaque on Base */}
              <text
                x="110"
                y="196"
                textAnchor="middle"
                fill={tier.cupGradientStart}
                fontSize="12"
                fontWeight="800"
                letterSpacing="3"
                style={{ fontFamily: "var(--font-space-grotesk), sans-serif" }}
              >
                {tier.medalName}
              </text>
            </svg>
          </motion.div>

          {/* Raffle Name & Participant Name Beneath the Trophy */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.45, duration: 0.5 }}
            className="space-y-2 w-full"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#999999]">
              {roundName} · {roundCode}
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-white tracking-tight break-words">
              {displayName}
            </h1>
          </motion.div>

          {/* Winning Number & Prize Box */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.65, duration: 0.5 }}
            className="grid grid-cols-2 gap-3 w-full max-w-sm pt-2"
          >
            <div className="rounded-xl border border-white/10 bg-[#141414]/90 p-3.5">
              <span className="block text-[10px] font-semibold uppercase tracking-widest text-[#999999]">
                Winning Number
              </span>
              <span className="font-display text-2xl font-bold text-white tabular-nums">
                #{assignedNumber}
              </span>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#141414]/90 p-3.5">
              <span className="block text-[10px] font-semibold uppercase tracking-widest text-[#999999]">
                Prize Won
              </span>
              <span className={cn("font-display text-2xl font-bold tabular-nums", tier.accentText)}>
                {formatGhs(prizePesewas)}
              </span>
            </div>
          </motion.div>

          {/* Official Footer inside screenshot */}
          <div className="w-full pt-4 border-t border-white/10 flex items-center justify-between text-[11px] uppercase tracking-widest text-[#777777]">
            <span>Last Man Standing</span>
            <span className={tier.accentText}>Verified Winner</span>
          </div>
        </div>
      </motion.div>

      {/* Subtle status cue outside screenshot card */}
      <div className="flex items-center justify-center gap-2 text-xs text-[#999999]">
        <Camera className="h-3.5 w-3.5 text-[#36B879]" />
        <span>
          {animating
            ? "Celebrating your win — screenshot ready in a moment..."
            : "Ready to screenshot and share your victory!"}
        </span>
      </div>
    </div>
  );
}

