import React from "react";
import Link from "next/link";
import { LayoutDashboard, Ticket, CreditCard, User, LogOut, Radio } from "lucide-react";
import { requireUser, getCurrentProfile } from "@/lib/auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { signOutAction } from "@/app/actions/auth";
import { emailToPhone } from "@/lib/validations";
import { Wordmark } from "@/components/brand/wordmark";
import { Button } from "@/components/ui/button";
import {
  WinnerCelebrationBanner,
  type WinnerCelebrationData,
} from "@/components/raffle/winner-celebration-banner";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  const profile = await getCurrentProfile();
  const supabase = await createServerSupabaseClient();

  const { data: latestWin } = await supabase
    .from("winners")
    .select("id, round_id, position, display_name, assigned_number, prize_pesewas, raffle_rounds(name)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const winCelebration: WinnerCelebrationData | null = latestWin
    ? {
        id: latestWin.id,
        round_id: latestWin.round_id,
        round_name: (latestWin.raffle_rounds as unknown as { name?: string } | null)?.name,
        position: latestWin.position as 1 | 2 | 3,
        display_name: latestWin.display_name,
        assigned_number: latestWin.assigned_number,
        prize_pesewas: latestWin.prize_pesewas,
      }
    : null;

  const navItems = [
    { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
    { href: "/dashboard/entries", label: "My Entries", icon: Ticket },
    { href: "/dashboard/payments", label: "Payments", icon: CreditCard },
    { href: "/dashboard/profile", label: "Profile", icon: User },
  ];

  return (
    <div className="min-h-screen bg-[#080808] text-white flex flex-col md:flex-row">
      <aside className="sticky top-0 z-40 w-full md:w-64 md:h-screen md:overflow-y-auto border-b md:border-b-0 md:border-r border-white/10 bg-[#111111]/95 backdrop-blur-md p-3 sm:p-4 md:p-5 flex flex-col justify-between shrink-0">
        <div className="space-y-2.5 md:space-y-6">
          <div className="flex items-center justify-between gap-2">
            <Wordmark compact />
            <div className="flex items-center gap-1.5">
              <Link href="/raffles">
                <Button variant="ghost" size="sm">
                  <Radio className="h-3.5 w-3.5 text-[#EF3038]" />
                  Raffles
                </Button>
              </Link>
              <form action={signOutAction} className="md:hidden">
                <Button variant="ghost" size="sm" aria-label="Sign out" title="Sign Out">
                  <LogOut className="h-4 w-4 text-[#999999]" />
                </Button>
              </form>
            </div>
          </div>

          <div className="hidden md:block rounded-lg border border-white/10 bg-[#181818] p-3">
            <p className="text-xs font-semibold text-white truncate">
              {profile?.full_name}
            </p>
            <p className="text-[11px] text-[#999999] truncate">
              {profile?.phone ||
                (profile?.email ? emailToPhone(profile.email) : "")}</p>
          </div>

          <nav className="flex md:flex-col gap-1 overflow-x-auto pb-1 md:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-[#999999] hover:bg-white/5 hover:text-white whitespace-nowrap shrink-0"
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <form action={signOutAction} className="hidden md:block pt-6 border-t border-white/10">
          <Button variant="ghost" size="sm" className="w-full justify-start text-[#999999]">
            <LogOut className="h-4 w-4" />
            Sign Out
          </Button>
        </form>
      </aside>

      <main className="flex-1 min-w-0 w-full p-4 sm:p-6 lg:p-8 xl:p-10">
        <WinnerCelebrationBanner win={winCelebration} />
        {children}
      </main>
    </div>
  );
}

