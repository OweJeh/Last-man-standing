"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import confetti from "canvas-confetti";
import { Crown, Trophy, X, Sparkles, ArrowRight } from "lucide-react";
import { formatGhs } from "@/lib/money";
import { cn } from "@/lib/utils";

export interface WinnerCelebrationData {
  id: string;
  round_id: string;
  round_name?: string;
  position: 1 | 2 | 3;
  display_name: string;
  assigned_number: number;
  prize_pesewas: number;
}

const TIER_STYLES: Record<
  1 | 2 | 3,
  {
    tierName: string;
    subtitle: string;
    containerClass: string;
    badgeClass: string;
    iconBgClass: string;
    textAccentClass: string;
    barClass: string;
    confettiColors: string[];
  }
> = {
  1: {
    tierName: "GOLD CHAMPION · 1ST PLACE",
    subtitle: "You are the Last Man Standing!",
    containerClass:
      "border-[#D8B66B] bg-gradient-to-r from-[#1c1608] via-[#14110a] to-[#1c1608] shadow-[0_12px_50px_rgba(216,182,107,0.38)]",
    badgeClass: "border-[#D8B66B]/60 bg-[#D8B66B]/20 text-[#FFF3C4]",
    iconBgClass: "border-[#D8B66B] bg-[#D8B66B]/20 text-[#D8B66B]",
    textAccentClass: "text-[#D8B66B]",
    barClass: "bg-gradient-to-r from-[#D8B66B] via-[#FFF3C4] to-[#D8B66B]",
    confettiColors: ["#D8B66B", "#FFF3C4", "#FFFFFF"],
  },
  2: {
    tierName: "SILVER WINNER · 2ND PLACE",
    subtitle: "Incredible run to the Top 3!",
    containerClass:
      "border-[#D1D5DB] bg-gradient-to-r from-[#17191d] via-[#121316] to-[#17191d] shadow-[0_12px_45px_rgba(209,213,219,0.28)]",
    badgeClass: "border-[#D1D5DB]/50 bg-[#D1D5DB]/15 text-[#F3F4F6]",
    iconBgClass: "border-[#D1D5DB] bg-[#D1D5DB]/20 text-[#E5E7EB]",
    textAccentClass: "text-[#E5E7EB]",
    barClass: "bg-gradient-to-r from-[#9CA3AF] via-[#F9FAFB] to-[#9CA3AF]",
    confettiColors: ["#E5E7EB", "#9CA3AF", "#FFFFFF"],
  },
  3: {
    tierName: "BRONZE WINNER · 3RD PLACE",
    subtitle: "Podium finish secured!",
    containerClass:
      "border-[#CD7F32] bg-gradient-to-r from-[#1b120a] via-[#140e09] to-[#1b120a] shadow-[0_12px_45px_rgba(205,127,50,0.3)]",
    badgeClass: "border-[#CD7F32]/60 bg-[#CD7F32]/20 text-[#F4C493]",
    iconBgClass: "border-[#CD7F32] bg-[#CD7F32]/20 text-[#E09B5B]",
    textAccentClass: "text-[#E09B5B]",
    barClass: "bg-gradient-to-r from-[#CD7F32] via-[#F4C493] to-[#CD7F32]",
    confettiColors: ["#CD7F32", "#E09B5B", "#FFFFFF"],
  },
};

export function WinnerCelebrationBanner({
  win,
}: {
  win: WinnerCelebrationData | null;
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!win) {
      setVisible(false);
      return;
    }

    const storageKey = `lms_win_popup_seen_${win.id}`;
    try {
      if (window.localStorage.getItem(storageKey) === "1") {
        setVisible(false);
        return;
      }
      window.localStorage.setItem(storageKey, "1");
    } catch {
      // ignore storage errors
    }

    setVisible(true);
    const tier = TIER_STYLES[win.position];

    try {
      confetti({
        particleCount: win.position === 1 ? 85 : 55,
        spread: 80,
        startVelocity: 38,
        origin: { x: 0.5, y: 0.12 },
        colors: tier.confettiColors,
        ticks: 160,
      });
    } catch {
      // ignore confetti errors in headless/SSR
    }

    const timer = setTimeout(() => {
      setVisible(false);
    }, 5000);

    return () => clearTimeout(timer);
  }, [win]);

  if (!win) return null;
  const tier = TIER_STYLES[win.position];

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: -36, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -28, scale: 0.96 }}
          transition={{ type: "spring", stiffness: 260, damping: 22 }}
          className="fixed top-4 inset-x-0 z-50 mx-auto max-w-2xl px-4 pointer-events-none"
        >
          <div
            className={cn(
              "pointer-events-auto relative overflow-hidden rounded-2xl border-2 p-4 sm:p-5 backdrop-blur-md",
              tier.containerClass
            )}
          >
            <button
              type="button"
              onClick={() => setVisible(false)}
              aria-label="Close congratulations"
              className="absolute right-3 top-3 rounded-md p-1 text-[#999999] hover:bg-white/10 hover:text-white transition-colors"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 pr-6">
              <div
                className={cn(
                  "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2",
                  tier.iconBgClass
                )}
              >
                {win.position === 1 ? (
                  <Crown className="h-6 w-6" />
                ) : (
                  <Trophy className="h-6 w-6" />
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.16em]",
                      tier.badgeClass
                    )}
                  >
                    <Sparkles className="h-3 w-3" />
                    {tier.tierName}
                  </span>
                </div>
                <p className="font-display text-base sm:text-lg font-bold text-white truncate">
                  Congratulations, {win.display_name}! (#{win.assigned_number})
                </p>
                <p className="text-xs text-[#CCCCCC]">
                  {tier.subtitle}
                  {win.round_name ? ` · ${win.round_name}` : ""} ·{" "}
                  <span className={cn("font-bold", tier.textAccentClass)}>
                    {formatGhs(win.prize_pesewas)}
                  </span>
                </p>
              </div>

              <Link
                href={`/winners/trophy/${win.round_id}`}
                onClick={() => setVisible(false)}
                className="shrink-0"
              >
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold uppercase tracking-wider transition-transform hover:scale-[1.02]",
                    tier.badgeClass
                  )}
                >
                  My Trophy
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Link>
            </div>

            {/* 5-second countdown bar */}
            <motion.div
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: 5, ease: "linear" }}
              style={{ transformOrigin: "left" }}
              className={cn("absolute bottom-0 left-0 right-0 h-1", tier.barClass)}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

