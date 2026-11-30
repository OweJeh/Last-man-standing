import React from "react";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { formatGhs } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function DashboardEntriesPage() {
  const user = await requireUser();
  const supabase = await createServerSupabaseClient();

  const [{ data }, { data: winsData }] = await Promise.all([
    supabase
      .from("entries")
      .select("*, raffle_rounds(id, round_code, name, entry_fee_pesewas)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("winners")
      .select("entry_id, position")
      .eq("user_id", user.id),
  ]);

  const entries = data ?? [];
  const winPosByEntryId = new Map<string, 1 | 2 | 3>();
  for (const w of winsData ?? []) {
    if (w.entry_id && (w.position === 1 || w.position === 2 || w.position === 3)) {
      winPosByEntryId.set(w.entry_id, w.position);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl sm:text-3xl font-bold">My Entries</h1>

      {entries.length === 0 ? (
        <Card className="bg-[#141414] border-white/10 p-8 text-center text-sm text-[#999999]">
          No confirmed entries yet.
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
          {entries.map((e) => {
            const round = e.raffle_rounds as {
              id: string;
              round_code: string;
              name: string;
              entry_fee_pesewas: number;
            } | null;

            return (
              <Card
                key={e.id}
                className="bg-[#141414] border-white/10 hover:border-white/25 transition-colors p-5 flex items-center justify-between gap-3 h-full"
              >
                <Link href={`/dashboard/entries/${e.id}`} className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-[#999999]">
                      {round?.round_code}
                    </span>
                    <Badge
                      variant={
                        e.status === "winner"
                          ? "gold"
                          : e.status === "alive"
                          ? "success"
                          : "muted"
                      }
                    >
                      {e.status === "eliminated"
                        ? `ELIMINATED IN ROUND ${e.eliminated_stage}`
                        : e.status.toUpperCase()}
                    </Badge>
                  </div>
                  <p className="font-display text-lg font-bold">{e.display_name}</p>
                  <p className="text-xs text-[#999999]">
                    {round?.name} ·{" "}
                    {round ? formatGhs(round.entry_fee_pesewas) : ""}
                  </p>
                  <p className="text-[11px] text-[#666666]">
                    Entered {formatDateTime(e.created_at)}
                  </p>
                </Link>
                <div className="flex items-center gap-2.5 shrink-0">
                  {e.status === "winner" && round?.id && (() => {
                    const pos = winPosByEntryId.get(e.id) ?? 1;
                    const btnClass =
                      pos === 1
                        ? "border-[#D8B66B]/60 bg-[#D8B66B]/15 text-[#D8B66B] hover:bg-[#D8B66B]/25"
                        : pos === 2
                        ? "border-[#D1D5DB]/60 bg-[#D1D5DB]/15 text-[#E5E7EB] hover:bg-[#D1D5DB]/25"
                        : "border-[#CD7F32]/60 bg-[#CD7F32]/15 text-[#E09B5B] hover:bg-[#CD7F32]/25";
                    const label = pos === 1 ? "Gold" : pos === 2 ? "Silver" : "Bronze";
                    return (
                      <Link href={`/winners/trophy/${round.id}?entry=${e.id}`}>
                        <Button variant="secondary" size="sm" className={btnClass}>
                          <Trophy className="h-3.5 w-3.5" />
                          {label}
                        </Button>
                      </Link>
                    );
                  })()}
                  <Link href={`/dashboard/entries/${e.id}`}>
                    <div className="flex h-16 w-16 items-center justify-center rounded-lg bg-white text-[#080808] font-display text-2xl font-bold tabular-nums">
                      {e.assigned_number}
                    </div>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

