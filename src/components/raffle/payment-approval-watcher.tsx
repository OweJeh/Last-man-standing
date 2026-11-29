"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/toast";

/**
 * Listens for the signed-in user's payment_submissions turning "approved"
 * via Supabase Realtime and immediately routes them to the number-claiming grid
 * without requiring a manual page refresh.
 */
export function PaymentApprovalWatcher() {
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();
  const handledIdsRef = useRef<Set<string>>(new Set());
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    const setup = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!active || !user) return;

      channel = supabase
        .channel(`user-payment-approval-${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "payment_submissions",
            filter: `user_id=eq.${user.id}`,
          },
          (payload) => {
            const row = payload.new as {
              id?: string;
              round_id?: string;
              status?: string;
            };
            if (!row?.id || !row?.round_id || row.status !== "approved") return;
            if (handledIdsRef.current.has(row.id)) return;
            handledIdsRef.current.add(row.id);

            toast({
              title: "Payment Approved!",
              description: "Taking you to claim your number.",
              variant: "success",
            });

            const targetPath = `/raffles/${row.round_id}`;
            if (pathnameRef.current === targetPath) {
              router.refresh();
              const el = document.getElementById("number-grid");
              el?.scrollIntoView({ behavior: "smooth", block: "start" });
            } else {
              router.push(`${targetPath}#number-grid`);
              router.refresh();
            }
          }
        )
        .subscribe();
    };

    void setup();

    return () => {
      active = false;
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [router, toast]);

  return null;
}
