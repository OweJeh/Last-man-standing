import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(
  _req: Request,
  context: { params: Promise<{ roundId: string }> }
) {
  const { roundId } = await context.params;
  if (!z.string().uuid().safeParse(roundId).success) {
    return NextResponse.json({ error: "Invalid raffle ID" }, { status: 400 });
  }
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const [{ data: profile }, { count: entryCount }] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", user.id).single(),
    supabase
      .from("entries")
      .select("id", { count: "exact", head: true })
      .eq("round_id", roundId)
      .eq("user_id", user.id),
  ]);

  const isAdmin = profile?.role === "admin";
  if (!isAdmin && (entryCount ?? 0) === 0) {
    return NextResponse.json(
      { error: "Only participants in this raffle can access the live stream" },
      { status: 403 }
    );
  }

  const { data: roundRaw } = await supabase
    .from("raffle_rounds")
    .select("*")
    .eq("id", roundId)
    .in("status", ["published", "live", "full", "locked", "running", "completed", "archived"])
    .single();

  if (!roundRaw) {
    return NextResponse.json({ error: "Raffle not found" }, { status: 404 });
  }

  // Strip sensitive/post-completion fields while round is still active
  const isFinished = roundRaw.status === "completed" || roundRaw.status === "archived";
  const round = {
    ...roundRaw,
    revealed_seed: isFinished ? roundRaw.revealed_seed : null,
    result_hash: isFinished ? roundRaw.result_hash : null,
  };

  const [{ data: participants }, { data: stageResults }, { data: winners }, { data: events }] =
    await Promise.all([
      supabase
        .from("public_participants")
        .select("*")
        .eq("round_id", roundId)
        .order("assigned_number", { ascending: true }),
      supabase
        .from("stage_results")
        .select("*")
        .eq("round_id", roundId)
        .order("stage_number", { ascending: true }),
      supabase
        .from("winners")
        .select("id, round_id, user_id, position, display_name, assigned_number, prize_pesewas, created_at")
        .eq("round_id", roundId)
        .order("position", { ascending: true }),
      supabase
        .from("raffle_events")
        .select("*")
        .eq("round_id", roundId)
        .order("sequence_number", { ascending: true }),
    ]);

  return NextResponse.json(
    {
      round,
      participants: participants ?? [],
      stageResults: stageResults ?? [],
      winners: winners ?? [],
      events: events ?? [],
    },
    {
      headers: {
        "Cache-Control": "private, no-store",
      },
    }
  );
}

