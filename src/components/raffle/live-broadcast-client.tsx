"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Share2,
  Sparkles,
  Radio,
  Trophy,
  Wifi,
  WifiOff,
} from "lucide-react";
import { formatGhs } from "@/lib/money";
import { createClient } from "@/lib/supabase/client";
import { GridRandomiserArena } from "./grid-randomiser-arena";
import { FinalSixStage } from "./final-six-stage";
import {
  WinnerCelebrationBanner,
  type WinnerCelebrationData,
} from "./winner-celebration-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type {
  PublicParticipant,
  RaffleEvent,
  RaffleRound,
  StageResult,
  Winner,
} from "@/types/database";

interface LiveBroadcastClientProps {
  initialRound: RaffleRound;
  initialParticipants: PublicParticipant[];
  initialStageResults: StageResult[];
  initialWinners: Winner[];
  initialEvents: RaffleEvent[];
  currentUserId?: string;
  embedded?: boolean;
  compact?: boolean;
  replayStage?: number | null;
  replayKey?: number;
  overrideFinalStageMode?: "shuffler" | "wheel";
}

export function LiveBroadcastClient({
  initialRound,
  initialParticipants,
  initialStageResults,
  initialWinners,
  initialEvents,
  currentUserId,
  embedded = false,
  compact = false,
  replayStage = null,
  replayKey = 0,
  overrideFinalStageMode,
}: LiveBroadcastClientProps) {
  const [round, setRound] = useState<RaffleRound>(initialRound);
  const [participants, setParticipants] = useState<PublicParticipant[]>(initialParticipants);
  const [stageResults, setStageResults] = useState<StageResult[]>(initialStageResults);
  const [winners, setWinners] = useState<Winner[]>(initialWinners);

  // Keep local state in sync when server props update (e.g., admin control room router.refresh())
  useEffect(() => {
    setRound(initialRound);
  }, [initialRound]);

  useEffect(() => {
    setParticipants(initialParticipants);
  }, [initialParticipants]);

  useEffect(() => {
    setStageResults(initialStageResults);
  }, [initialStageResults]);

  useEffect(() => {
    setWinners(initialWinners);
  }, [initialWinners]);
  const seenSeqRef = useRef<Set<number>>(
    new Set(initialEvents.map((e) => e.sequence_number))
  );

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [networkState, setNetworkState] = useState<"connecting" | "live" | "poor">("connecting");
  const wsSubscribedRef = useRef(false);
  const [finalSixDone, setFinalSixDone] = useState(
    initialRound.status === "completed" && initialWinners.length === 3
  );
  const wasCompletedOnMountRef = useRef(
    initialRound.status === "completed" && initialWinners.length === 3
  );
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      if (mq.matches) setReducedMotion(true);
    }
  }, []);

  const syncFullState = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setNetworkState("poor");
      return;
    }
    const startedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
    try {
      const res = await fetch(`/api/live/${round.id}`);
      if (!res.ok) {
        setNetworkState("poor");
        return;
      }
      const data = await res.json();
      if (data.round) setRound(data.round);
      if (data.participants) setParticipants(data.participants);
      if (data.stageResults) setStageResults(data.stageResults);
      if (data.winners) setWinners(data.winners);
      if (data.events) {
        for (const ev of data.events as RaffleEvent[]) {
          seenSeqRef.current.add(ev.sequence_number);
        }
      }
      const elapsed = (typeof performance !== "undefined" ? performance.now() : Date.now()) - startedAt;
      if (elapsed > 4500) {
        setNetworkState("poor");
      } else if (wsSubscribedRef.current) {
        setNetworkState("live");
      }
    } catch {
      setNetworkState("poor");
    }
  }, [round.id]);

  // Simultaneous Supabase Realtime sync (<100ms) with debounced state fetch & fallback polling
  const isInitiallyFinished =
    initialRound.status === "completed" || initialRound.status === "archived";

  useEffect(() => {
    if (replayStage !== null && replayStage !== undefined) return;
    if (isInitiallyFinished) return;

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setNetworkState("poor");
    }

    const supabase = createClient();
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;

    const scheduleSync = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        void syncFullState();
      }, 80);
    };

    const channel = supabase
      .channel(`live-round-${round.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "raffle_rounds",
          filter: `id=eq.${round.id}`,
        },
        (payload) => {
          setRound((prev) => ({ ...prev, ...(payload.new as Partial<RaffleRound>) }));
          scheduleSync();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "stage_results",
          filter: `round_id=eq.${round.id}`,
        },
        () => {
          scheduleSync();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "winners",
          filter: `round_id=eq.${round.id}`,
        },
        () => {
          scheduleSync();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "entries",
          filter: `round_id=eq.${round.id}`,
        },
        () => {
          scheduleSync();
        }
      )
      .subscribe((status) => {
        const isUp = status === "SUBSCRIBED";
        wsSubscribedRef.current = isUp;
        if (isUp) {
          setNetworkState(
            typeof navigator !== "undefined" && !navigator.onLine ? "poor" : "live"
          );
          // Catch up immediately on reconnect in case events were missed while offline
          void syncFullState();
        } else if (status === "TIMED_OUT" || status === "CHANNEL_ERROR" || status === "CLOSED") {
          setNetworkState("poor");
        }
      });

    // Adaptive fallback: 30s safety-net when WebSocket is healthy, 5s if WebSocket fails
    let tickCount = 0;
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      tickCount += 1;
      if (!wsSubscribedRef.current || tickCount % 6 === 0) {
        void syncFullState();
      }
    }, 5000);

    const handleOnline = () => void syncFullState();
    const handleOffline = () => setNetworkState("poor");
    const handleVisible = () => {
      if (document.visibilityState === "visible") void syncFullState();
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    document.addEventListener("visibilitychange", handleVisible);

    return () => {
      wsSubscribedRef.current = false;
      if (debounceTimer) clearTimeout(debounceTimer);
      clearInterval(timer);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      document.removeEventListener("visibilitychange", handleVisible);
      supabase.removeChannel(channel);
    };
  }, [round.id, isInitiallyFinished, replayStage, syncFullState]);

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      await containerRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      await navigator
        .share({
          title: `${round.name} — Last Man Standing Live`,
          text: `Watch ${round.name} live! Prize pool: ${formatGhs(round.prize_pool_pesewas)}`,
          url: shareUrl,
        })
        .catch(() => {});
    } else {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    }
  };

  const isReplaying = replayStage !== null && replayStage !== undefined;

  useEffect(() => {
    if (isReplaying) {
      setFinalSixDone(false);
    } else if (wasCompletedOnMountRef.current) {
      setFinalSixDone(true);
    }
  }, [isReplaying, replayKey]);

  const totalStages = round.num_stages || 5;
  const preFinalStageNum = totalStages - 1;

  const displayRound: RaffleRound = isReplaying
    ? {
        ...round,
        current_stage: replayStage,
        status: replayStage >= totalStages ? "completed" : "running",
      }
    : round;

  const displayStageResults = isReplaying
    ? stageResults.filter((s) => s.stage_number <= replayStage)
    : stageResults;

  const displayWinners = React.useMemo(
    () => (isReplaying ? (replayStage >= totalStages ? winners : []) : winners),
    [isReplaying, replayStage, totalStages, winners]
  );

  const preFinalResult = displayStageResults.find((s) => s.stage_number === preFinalStageNum);
  const finalStageResult = displayStageResults.find((s) => s.stage_number === totalStages) ?? null;

  const finalSixParticipants = React.useMemo(() => {
    if (!preFinalResult) return [];
    const survSet = new Set(preFinalResult.surviving_numbers);
    return participants.filter((p) => survSet.has(p.assigned_number));
  }, [participants, preFinalResult]);

  const latestStage = displayStageResults[displayStageResults.length - 1];
  const survivorsCount = latestStage
    ? latestStage.surviving_numbers.length
    : participants.length;

  const myWinRecord = React.useMemo(() => {
    if (!currentUserId || !finalSixDone) return null;
    const mine = displayWinners
      .filter((w) => w.user_id === currentUserId)
      .sort((a, b) => a.position - b.position);
    return mine[0] ?? null;
  }, [currentUserId, finalSixDone, displayWinners]);

  const myCelebration: WinnerCelebrationData | null = myWinRecord
    ? {
        id: myWinRecord.id,
        round_id: round.id,
        round_name: round.name,
        position: myWinRecord.position,
        display_name: myWinRecord.display_name,
        assigned_number: myWinRecord.assigned_number,
        prize_pesewas: myWinRecord.prize_pesewas,
      }
    : null;

  return (
    <div
      ref={containerRef}
      className={
        embedded
          ? "bg-[#080808] text-white w-full h-full"
          : "min-h-screen bg-[#080808] text-white px-4 py-6 sm:px-6 lg:px-8"
      }
    >
      {!compact && !embedded && <WinnerCelebrationBanner win={myCelebration} />}
      <div className={compact ? "h-full overflow-hidden" : embedded ? "space-y-6" : "mx-auto max-w-[1600px] space-y-6"}>
        {/* Broadcast Header (hidden in compact maximized stream mode) */}
        {!compact && (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#141414] p-4 sm:p-5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={displayRound.status === "running" ? "live" : "default"}>
                {displayRound.status === "running" && (
                  <Radio className="h-3 w-3 animate-pulse" />
                )}
                {isReplaying ? `REPLAY · ${displayRound.status.toUpperCase()}` : displayRound.status.toUpperCase()}
              </Badge>
              <span className="font-mono text-xs text-[#999999]">{displayRound.round_code}</span>
              {!isReplaying &&
                round.status !== "completed" &&
                round.status !== "archived" &&
                networkState === "poor" && (
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#FBBF24]"
                    title="Your network connection is weak. Live updates may be delayed until your connection recovers."
                  >
                    <WifiOff className="h-3 w-3 animate-pulse" />
                    Bad Network · Delayed
                  </span>
                )}
              {!isReplaying &&
                round.status !== "completed" &&
                round.status !== "archived" &&
                networkState === "live" && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#36B879]/30 bg-[#36B879]/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#36B879]">
                    <Wifi className="h-3 w-3" />
                    Live Sync
                  </span>
                )}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              {displayRound.name}
            </h1>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setSoundEnabled((v) => !v)}
              title="Toggle Sound"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-[#36B879]" />
              ) : (
                <VolumeX className="h-4 w-4 text-[#999999]" />
              )}
              <span className="hidden sm:inline">{soundEnabled ? "Sound On" : "Muted"}</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setReducedMotion((v) => !v)}
            >
              <Sparkles className="h-4 w-4" />
              <span className="hidden sm:inline">
                {reducedMotion ? "Reduced Motion" : "Full Motion"}
              </span>
            </Button>
            <Button variant="secondary" size="sm" onClick={toggleFullscreen}>
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </Button>
              <Button variant="primary" size="sm" onClick={handleShare}>
                <Share2 className="h-4 w-4" />
                {copiedShare ? "Copied!" : "Share"}
              </Button>
            </div>
          </div>
        )}

        {/* Live Telemetry Bar (hidden in compact maximized stream mode) */}
        {!compact && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl border border-white/10 bg-[#141414] p-4">
            <span className="text-[11px] uppercase tracking-wider text-[#999999]">
              Prize Pool
            </span>
            <p className="font-display text-xl font-bold text-[#D8B66B] tabular-nums mt-0.5">
              {formatGhs(round.prize_pool_pesewas)}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#141414] p-4">
            <span className="text-[11px] uppercase tracking-wider text-[#999999]">
              Entries
            </span>
            <p className="font-display text-xl font-bold text-white tabular-nums mt-0.5">
              {round.confirmed_entries_count} / {round.participant_capacity}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#141414] p-4">
            <span className="text-[11px] uppercase tracking-wider text-[#999999]">
              Current Stage
            </span>
            <p className="font-display text-xl font-bold text-white tabular-nums mt-0.5">
              {displayRound.current_stage === 0 ? "Pre-Draw" : `Phase ${displayRound.current_stage} / ${totalStages}`}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#141414] p-4">
              <span className="text-[11px] uppercase tracking-wider text-[#999999]">
                Survivors
              </span>
              <p className="font-display text-xl font-bold text-[#36B879] tabular-nums mt-0.5">
                {survivorsCount}
              </p>
            </div>
          </div>
        )}

        {/* Main Arena: Pre-Final Grid OR Final Six -> Smooth Podium Transition */}
        {displayRound.current_stage >= totalStages && finalSixParticipants.length > 0 ? (
          <FinalSixStage
            key={isReplaying ? `replay-f6-${replayKey}-${overrideFinalStageMode ?? displayRound.final_stage_mode ?? "shuffler"}` : `live-f6-${displayRound.final_stage_mode ?? "shuffler"}`}
            finalSixParticipants={finalSixParticipants}
            stage5Result={finalStageResult}
            winners={displayWinners}
            mode={overrideFinalStageMode ?? displayRound.final_stage_mode ?? "shuffler"}
            soundEnabled={soundEnabled}
            reducedMotion={reducedMotion}
            compact={compact}
            showPodiumImmediately={!isReplaying && finalSixDone}
            onComplete={() => setFinalSixDone(true)}
          />
        ) : (
          <GridRandomiserArena
            key={isReplaying ? `replay-grid-${replayKey}` : "live-grid"}
            participants={participants}
            stageResults={displayStageResults}
            currentStage={displayRound.current_stage}
            totalStages={totalStages}
            soundEnabled={soundEnabled}
            reducedMotion={reducedMotion}
            compact={compact}
          />
        )}

        {/* Quick Links (hidden in compact maximized stream mode) */}
        {!compact && (
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#111111] p-4 text-xs text-[#999999]">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-white">
                <Radio className="h-4 w-4 text-[#EF3038]" />
                Live Elimination Broadcast
              </div>
              <p>
                Stage updates sync automatically every few seconds during the live draw.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {myWinRecord && (
                <Link href={`/winners/trophy/${round.id}`}>
                  <Button variant="primary" size="sm">
                    <Trophy className="h-4 w-4 mr-1" />
                    My Winner Trophy
                  </Button>
                </Link>
              )}
              <Link href="/winners">
                <Button variant="ghost" size="sm">
                  <Trophy className="h-4 w-4 mr-1" />
                  Past Winners
                </Button>
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

