import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Lock } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getCurrentProfile } from "@/lib/auth";
import { Navbar } from "@/components/layout/navbar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { WinnerTrophyCard } from "@/components/raffle/winner-trophy-card";

export const dynamic = "force-dynamic";

export default async function WinnerTrophyPage({
  params,
  searchParams,
}: {
  params: Promise<{ roundId: string }>;
  searchParams: Promise<{ entry?: string; position?: string }>;
}) {
  const [{ roundId }, query] = await Promise.all([params, searchParams]);
  if (!z.string().uuid().safeParse(roundId).success) {
    notFound();
  }
  const supabase = await createServerSupabaseClient();
  const profile = await getCurrentProfile();

  const { data: round } = await supabase
    .from("raffle_rounds")
    .select("id, name, round_code, status")
    .eq("id", roundId)
    .single();

  if (!round) {
    notFound();
  }

  let myWin: {
    id: string;
    position: number;
    display_name: string;
    assigned_number: number;
    prize_pesewas: number;
  } | null = null;

  if (profile) {
    let q = supabase
      .from("winners")
      .select("id, position, display_name, assigned_number, prize_pesewas")
      .eq("round_id", roundId)
      .eq("user_id", profile.id);

    if (query.entry && z.string().uuid().safeParse(query.entry).success) {
      q = q.eq("entry_id", query.entry);
    } else if (query.position && ["1", "2", "3"].includes(query.position)) {
      q = q.eq("position", Number(query.position));
    }

    const { data } = await q.order("position", { ascending: true }).limit(1).maybeSingle();
    myWin = data;
  }

  if (!profile || !myWin) {
    return (
      <div className="min-h-screen bg-[#080808] text-white flex flex-col">
        <Navbar
          userEmail={profile?.email}
          isAdmin={profile?.role === "admin"}
          liveRoundId={roundId}
        />
        <main className="flex-1 flex items-center justify-center px-4 py-16">
          <Card className="w-full max-w-md border-white/10 bg-[#141414]">
            <CardHeader>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#D8B66B] mb-1">
                <Lock className="h-3.5 w-3.5" />
                Winners Only
              </div>
              <CardTitle className="text-2xl">{round.name}</CardTitle>
              <p className="text-sm text-[#999999]">
                This trophy page is reserved exclusively for Top 3 winners of this raffle.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              {!profile ? (
                <Link href={`/login?redirect=/winners/trophy/${roundId}`} className="block">
                  <Button className="w-full">Sign In</Button>
                </Link>
              ) : (
                <Link href={`/live/${roundId}`} className="block">
                  <Button variant="secondary" className="w-full">
                    Back to Raffle
                  </Button>
                </Link>
              )}
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#080808] text-white flex flex-col">
      <Navbar
        userEmail={profile.email}
        isAdmin={profile.role === "admin"}
        liveRoundId={roundId}
      />
      <main className="flex-1">
        <WinnerTrophyCard
          roundId={round.id}
          roundName={round.name}
          roundCode={round.round_code}
          displayName={myWin.display_name}
          assignedNumber={myWin.assigned_number}
          position={myWin.position as 1 | 2 | 3}
          prizePesewas={myWin.prize_pesewas}
        />
      </main>
    </div>
  );
}

