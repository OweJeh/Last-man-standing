"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, History, Trophy } from "lucide-react";
import { formatGhs } from "@/lib/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { RaffleRound } from "@/types/database";

function RaffleCard({ round }: { round: RaffleRound }) {
  const isCompleted = round.status === "completed" || round.status === "archived";
  const isRunning = round.status === "running" || round.status === "locked";

  return (
    <Card className="bg-[#141414] border-white/10 flex flex-col justify-between">
      <CardHeader>
        <div className="flex items-center justify-between mb-2">
          <span className="font-mono text-xs text-[#999999]">{round.round_code}</span>
          <Badge
            variant={
              round.status === "live" || round.status === "running"
                ? "live"
                : isCompleted
                ? "success"
                : "default"
            }
          >
            {round.status.toUpperCase()}
          </Badge>
        </div>
        <CardTitle className="text-xl">{round.name}</CardTitle>
        {round.description && (
          <p className="text-xs text-[#999999] mt-1 line-clamp-2">{round.description}</p>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex justify-between text-sm">
          <span className="text-[#999999]">Entry Fee</span>
          <span className="font-display font-bold tabular-nums">
            {formatGhs(round.entry_fee_pesewas)}
          </span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-[#999999]">Prize Pool</span>
          <span className="font-display font-bold text-[#D8B66B] tabular-nums">
            {formatGhs(round.prize_pool_pesewas)}
          </span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-[#999999]">Slots</span>
          <span className="font-display font-bold tabular-nums">
            {round.confirmed_entries_count} / {round.participant_capacity}
          </span>
        </div>

        <div className="flex gap-2 pt-2">
          <Link href={`/raffles/${round.id}`} className="flex-1">
            <Button variant={round.status === "live" ? "primary" : "secondary"} className="w-full">
              {round.status === "live" ? "Enter Now" : "Details"}
            </Button>
          </Link>
          {isRunning && (
            <Link href={`/live/${round.id}`}>
              <Button variant="outline">Live View</Button>
            </Link>
          )}
          {isCompleted && (
            <Link href={`/winners/${round.id}`}>
              <Button variant="outline">
                <Trophy className="h-3.5 w-3.5 text-[#D8B66B]" />
                Results
              </Button>
            </Link>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function RafflesListClient({
  activeRounds,
  pastRounds,
}: {
  activeRounds: RaffleRound[];
  pastRounds: RaffleRound[];
}) {
  const [showPast, setShowPast] = useState(false);
  const [visiblePastCount, setVisiblePastCount] = useState(5);

  const displayedPast = pastRounds.slice(0, visiblePastCount);
  const hasMorePast = pastRounds.length > visiblePastCount;

  return (
    <div className="space-y-8">
      {activeRounds.length === 0 ? (
        <Card className="bg-[#141414] border-white/10 p-10 text-center text-[#999999]">
          No live or upcoming raffles right now. Check past raffles below.
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {activeRounds.map((r) => (
            <RaffleCard key={r.id} round={r} />
          ))}
        </div>
      )}

      {pastRounds.length > 0 && (
        <div className="space-y-5 pt-4 border-t border-white/10">
          <div className="flex items-center justify-between">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowPast((v) => !v)}
              className="gap-2"
            >
              <History className="h-4 w-4 text-[#D8B66B]" />
              Past Raffles ({pastRounds.length})
              {showPast ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </Button>
          </div>

          {showPast && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {displayedPast.map((r) => (
                  <RaffleCard key={r.id} round={r} />
                ))}
              </div>

              {hasMorePast && (
                <div className="flex justify-center">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setVisiblePastCount((c) => c + 5)}
                  >
                    Show More ({pastRounds.length - visiblePastCount} remaining)
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

