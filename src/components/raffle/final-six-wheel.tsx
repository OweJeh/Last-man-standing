"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { playEliminationPulse, playScannerTick } from "@/lib/sound";
import { cn } from "@/lib/utils";
import type { PublicParticipant } from "@/types/database";

interface FinalSixWheelProps {
  participants: PublicParticipant[];
  eliminationSequence: number[];
  soundEnabled: boolean;
  compact?: boolean;
  onEliminationsComplete: () => void;
}

const SPIN_DURATION_MS = 5000;
const ELIM_HOLD_MS = 1500;

function polarToCartesian(cx: number, cy: number, r: number, angleDegFromTop: number) {
  const rad = ((angleDegFromTop - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeWedge(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number
) {
  const start = polarToCartesian(cx, cy, r, endDeg);
  const end = polarToCartesian(cx, cy, r, startDeg);
  const largeArc = endDeg - startDeg <= 180 ? "0" : "1";
  return [
    "M",
    cx,
    cy,
    "L",
    start.x,
    start.y,
    "A",
    r,
    r,
    0,
    largeArc,
    0,
    end.x,
    end.y,
    "Z",
  ].join(" ");
}

export function FinalSixWheel({
  participants,
  eliminationSequence,
  soundEnabled,
  compact = false,
  onEliminationsComplete,
}: FinalSixWheelProps) {
  const [remaining, setRemaining] = useState<PublicParticipant[]>(() =>
    [...participants].sort((a, b) => a.assigned_number - b.assigned_number)
  );
  const [rotationDeg, setRotationDeg] = useState(0);
  const [pointerTilt, setPointerTilt] = useState(0);
  const [highlightedNumber, setHighlightedNumber] = useState<number | null>(null);
  const [eliminatedBanner, setEliminatedBanner] = useState<PublicParticipant | null>(null);
  const [statusText, setStatusText] = useState("FINAL SIX WHEEL · READY");

  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;
  const onDoneRef = useRef(onEliminationsComplete);
  onDoneRef.current = onEliminationsComplete;
  const startedRef = useRef(false);
  const finishedRef = useRef(false);

  const seqKey = eliminationSequence.slice(0, 3).join(",");
  const seqRef = useRef(eliminationSequence);
  seqRef.current = eliminationSequence;

  const initialRemaining = useMemo(
    () => [...participants].sort((a, b) => a.assigned_number - b.assigned_number),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [participants.map((p) => p.assigned_number).join(",")]
  );
  const initialRemainingRef = useRef(initialRemaining);
  initialRemainingRef.current = initialRemaining;

  useEffect(() => {
    const seq = seqRef.current;
    if (startedRef.current || finishedRef.current || seq.length < 3) return;
    startedRef.current = true;

    let cancelled = false;
    let rafId = 0;
    const timeouts = new Set<ReturnType<typeof setTimeout>>();

    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        const id = setTimeout(() => {
          timeouts.delete(id);
          resolve();
        }, ms);
        timeouts.add(id);
      });

    const spinOnce = (
      currentPool: PublicParticipant[],
      targetNum: number,
      spinIndex: number,
      startRot: number
    ) =>
      new Promise<number>((resolve) => {
        const n = currentPool.length;
        const sliceDeg = 360 / n;
        const targetIdx = Math.max(
          0,
          currentPool.findIndex((p) => p.assigned_number === targetNum)
        );
        // Center of target wedge in wheel coordinates (clockwise from 12 o'clock)
        const wedgeCenter = (targetIdx + 0.5) * sliceDeg;
        // Slight natural offset inside the wedge so it looks organic, never near a border
        const jitter = ((spinIndex % 2 === 0 ? 1 : -1) * sliceDeg) * 0.14;
        const desiredMod = ((360 - (wedgeCenter + jitter)) % 360 + 360) % 360;
        const currentMod = ((startRot % 360) + 360) % 360;
        const deltaMod = ((desiredMod - currentMod) % 360 + 360) % 360;
        const extraTurns = (9 + spinIndex) * 360; // Very fast spin
        const endRot = startRot + extraTurns + deltaMod;

        const startTime = performance.now();
        let lastSliceTick = Math.floor((startRot * n) / 360);
        let kickTimer: ReturnType<typeof setTimeout> | null = null;

        const frame = (now: number) => {
          if (cancelled) return;
          const elapsed = now - startTime;
          const t = Math.min(1, elapsed / SPIN_DURATION_MS);
          // Quartic ease-out: blazing fast start, smooth dramatic deceleration
          const eased = 1 - Math.pow(1 - t, 4);
          const currentRot = startRot + (endRot - startRot) * eased;
          setRotationDeg(currentRot);

          const currentSliceTick = Math.floor((currentRot * n) / 360);
          if (currentSliceTick !== lastSliceTick) {
            lastSliceTick = currentSliceTick;
            playScannerTick(soundRef.current);
            setPointerTilt(-22);
            if (kickTimer) clearTimeout(kickTimer);
            kickTimer = setTimeout(() => {
              if (!cancelled) setPointerTilt(0);
            }, 65);
          }

          if (t < 1) {
            rafId = requestAnimationFrame(frame);
          } else {
            setPointerTilt(0);
            resolve(endRot);
          }
        };

        rafId = requestAnimationFrame(frame);
      });

    const runAllSpins = async () => {
      let pool = [...initialRemainingRef.current];
      let currentRot = 0;

      await wait(450);
      if (cancelled) return;

      for (let step = 0; step < 3; step += 1) {
        if (cancelled) return;
        const targetNum = seqRef.current[step];
        const targetParticipant =
          pool.find((p) => p.assigned_number === targetNum) ?? pool[0];

        setHighlightedNumber(null);
        setEliminatedBanner(null);
        setStatusText(`SPIN ${step + 1} OF 3 · ${pool.length} ON THE WHEEL`);

        currentRot = await spinOnce(pool, targetNum, step, currentRot);
        if (cancelled) return;

        // Highlight stopped wedge in red & show eliminated person below
        setHighlightedNumber(targetNum);
        setEliminatedBanner(targetParticipant);
        setStatusText(`#${targetNum} ELIMINATED`);
        playEliminationPulse(soundRef.current);

        await wait(ELIM_HOLD_MS);
        if (cancelled) return;

        // Shrink wheel to remaining participants
        pool = pool.filter((p) => p.assigned_number !== targetNum);
        setHighlightedNumber(null);
        setRemaining(pool);
        currentRot = 0;
        setRotationDeg(0);

        if (step < 2) {
          await wait(350);
        }
      }

      if (cancelled) return;
      finishedRef.current = true;
      onDoneRef.current();
    };

    void runAllSpins();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      for (const id of timeouts) clearTimeout(id);
      timeouts.clear();
      if (!finishedRef.current) {
        startedRef.current = false;
      }
    };
  }, [seqKey]);

  const n = remaining.length;
  const sliceDeg = 360 / Math.max(1, n);
  const cx = 200;
  const cy = 200;
  const r = 178;

  return (
    <div
      className={cn(
        "rounded-2xl border border-white/15 bg-[#111111] flex flex-col items-center justify-center text-center space-y-5",
        compact ? "p-4 h-full overflow-hidden" : "p-6 sm:p-8"
      )}
    >
      <div className="space-y-1">
        <span className="inline-block rounded-full border border-[#EF3038]/40 bg-[#EF3038]/15 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-[#EF3038]">
          {statusText}
        </span>
        <h2 className={cn("font-display font-bold text-white", compact ? "text-xl" : "text-2xl sm:text-3xl")}>
          Final Six Elimination Wheel
        </h2>
      </div>

      {/* Wheel + Red Bar Pointer */}
      <div className={cn("relative flex items-center justify-center", compact ? "w-64 h-64 sm:w-72 sm:h-72" : "w-72 h-72 sm:w-88 sm:h-88")}>
        {/* Red Bar Pointer at 12 o'clock — clicks with wedge dividers */}
        <div
          className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none"
          style={{
            transform: `translateX(-50%) rotate(${pointerTilt}deg)`,
            transformOrigin: "50% 6px",
            transition: "transform 55ms ease-out",
          }}
        >
          <div className="w-3.5 h-10 rounded-b-full bg-[#EF3038] border-2 border-white shadow-[0_4px_16px_rgba(239,48,56,0.8)]" />
        </div>

        <svg
          viewBox="0 0 400 400"
          className="w-full h-full drop-shadow-[0_18px_40px_rgba(0,0,0,0.85)]"
          style={{ transform: `rotate(${rotationDeg}deg)` }}
        >
          {/* Outer Dark Metallic Rim */}
          <circle cx={cx} cy={cy} r={r + 12} fill="#18181B" stroke="#3F3F46" strokeWidth="4" />

          {remaining.map((p, idx) => {
            const startDeg = idx * sliceDeg;
            const endDeg = (idx + 1) * sliceDeg;
            const midDeg = startDeg + sliceDeg / 2;
            const isEliminatedHighlight = highlightedNumber === p.assigned_number;
            const fill = isEliminatedHighlight
              ? "#EF3038"
              : idx % 2 === 0
              ? "#FFFFFF"
              : "#F1F5F9";
            const textColor = isEliminatedHighlight ? "#FFFFFF" : "#111111";

            // Position label along the radial bisector
            const labelRadius = r * 0.62;
            const labelPos = polarToCartesian(cx, cy, labelRadius, midDeg);
            const pinPos = polarToCartesian(cx, cy, r + 5, startDeg);

            return (
              <g key={p.assigned_number}>
                <path
                  d={describeWedge(cx, cy, r, startDeg, endDeg)}
                  fill={fill}
                  stroke="#CBD5E1"
                  strokeWidth="2.5"
                />
                {/* Rim divider pin that clicks the red pointer */}
                <circle cx={pinPos.x} cy={pinPos.y} r="3.5" fill="#EF3038" stroke="#FFFFFF" strokeWidth="1" />

                <g transform={`translate(${labelPos.x}, ${labelPos.y}) rotate(${midDeg})`}>
                  <text
                    x="0"
                    y="-4"
                    textAnchor="middle"
                    fill={textColor}
                    fontSize={n <= 4 ? "22" : "19"}
                    fontWeight="900"
                    style={{ fontFamily: "var(--font-space-grotesk), sans-serif" }}
                  >
                    #{p.assigned_number}
                  </text>
                  <text
                    x="0"
                    y="14"
                    textAnchor="middle"
                    fill={isEliminatedHighlight ? "#FEE2E2" : "#475569"}
                    fontSize="11"
                    fontWeight="700"
                  >
                    {p.display_name.slice(0, 12)}
                  </text>
                </g>
              </g>
            );
          })}

          {/* Center Hub */}
          <circle cx={cx} cy={cy} r="28" fill="#0D0D0F" stroke="#EF3038" strokeWidth="4" />
          <text
            x={cx}
            y={cy + 4}
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="12"
            fontWeight="900"
            letterSpacing="1.5"
            style={{ fontFamily: "var(--font-space-grotesk), sans-serif" }}
          >
            LMS
          </text>
        </svg>
      </div>

      {/* Eliminated Person Callout Below the Wheel */}
      <div className="min-h-[56px] flex items-center justify-center w-full max-w-md">
        {eliminatedBanner ? (
          <motion.div
            key={eliminatedBanner.assigned_number}
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            className="w-full rounded-xl border border-[#EF3038] bg-[#EF3038]/15 px-4 py-3 text-center"
          >
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#EF3038]">
              Eliminated
            </p>
            <p className="font-display text-lg font-bold text-white">
              #{eliminatedBanner.assigned_number} · {eliminatedBanner.display_name}
            </p>
          </motion.div>
        ) : (
          <p className="text-xs text-[#999999]">
            {n} contenders remaining · Red pointer locks the eliminated number
          </p>
        )}
      </div>
    </div>
  );
}

