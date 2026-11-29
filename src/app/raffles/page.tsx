import React from "react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { RafflesListClient } from "@/components/raffle/raffles-list-client";
import type { RaffleRound } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function RafflesPage() {
  const supabase = await createServerSupabaseClient();
  const profile = await getCurrentProfile();

  const { data } = await supabase
    .from("raffle_rounds")
    .select("*")
    .in("status", ["published", "live", "full", "locked", "running", "completed", "archived"])
    .order("created_at", { ascending: false });

  const rawRounds = (data ?? []) as RaffleRound[];
  const priority = (s: RaffleRound["status"]) =>
    s === "live" ? 0 : s === "running" ? 1 : s === "locked" ? 2 : 3;

  // Live raffles first, followed by all others ordered by most recent
  const rounds = [...rawRounds].sort((a, b) => {
    const pa = priority(a.status);
    const pb = priority(b.status);
    if (pa !== pb) return pa - pb;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
  const liveRound = rounds.find((r) => r.status === "running" || r.status === "live");
  const activeRounds = rounds.filter(
    (r) => r.status !== "completed" && r.status !== "archived"
  );
  const pastRounds = rounds.filter(
    (r) => r.status === "completed" || r.status === "archived"
  );

  return (
    <div className="min-h-screen bg-[#080808] text-white flex flex-col">
      <Navbar
        userEmail={profile?.email}
        isAdmin={profile?.role === "admin"}
        liveRoundId={liveRound?.id ?? null}
      />

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 space-y-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#EF3038]">
            Competitions
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold mt-1">
            Live & Past Raffles
          </h1>
          <p className="text-sm text-[#999999] mt-2">
            Only one raffle accepts entries at a time. Live and upcoming rounds appear
            first; expand Past Raffles below to view completed results.
          </p>
        </div>

        <RafflesListClient activeRounds={activeRounds} pastRounds={pastRounds} />
      </main>

      <Footer />
    </div>
  );
}

