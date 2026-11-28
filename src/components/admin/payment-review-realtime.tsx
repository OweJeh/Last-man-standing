"use client";

/**
 * PaymentReviewRealtime
 *
 * Keeps an in-memory list of payments that is patched live via Supabase
 * Realtime WebSocket events — no full page reload required.
 *
 * Strategy
 * --------
 * • INSERT  → fetch the full new row (with joins) from the server action,
 *             then prepend it to state.
 * • UPDATE  → patch only the changed fields on the matching row in state;
 *             if the row is not yet in state (edge case), fetch and prepend.
 * • DELETE  → remove the row from state by id.
 *
 * The Realtime payload for a Postgres change already contains `new` / `old`
 * but it only carries columns on the base table — not joined columns (profiles,
 * raffle_rounds).  For INSERT we therefore call a lightweight server action to
 * re-fetch the single row with its joins.  For UPDATE we can patch base columns
 * directly (status, admin_notes, etc.) and leave join columns untouched.
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  PaymentReviewClient,
  type AdminPaymentRow,
} from "@/components/admin/payment-review-client";
import { fetchSinglePaymentAction } from "@/app/actions/payments";

// ─── toast helper (lightweight, no external lib) ────────────────────────────

function LiveToast({ message }: { message: string }) {
  return (
    <div className="fixed bottom-5 right-5 z-50 animate-slide-up rounded-lg border border-[#FFD700]/30 bg-[#141414] px-4 py-3 text-sm text-white shadow-xl">
      <span className="mr-2 text-[#FFD700]">⚡</span>
      {message}
    </div>
  );
}

// ─── component ───────────────────────────────────────────────────────────────

export function PaymentReviewRealtime({
  payments: initial,
}: {
  payments: AdminPaymentRow[];
}) {
  const [payments, setPayments] = useState<AdminPaymentRow[]>(initial);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  // Keep initial payments in sync when the server component re-renders
  // (e.g. on first load or hard navigation).
  const initialRef = useRef(initial);
  useEffect(() => {
    if (initial !== initialRef.current) {
      initialRef.current = initial;
      setPayments(initial);
    }
  }, [initial]);

  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel("admin-payments-ws", {
        config: { broadcast: { self: false } },
      })
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "payment_submissions",
        },
        async (payload) => {
          // Fetch the full row (with joins) so we can display name & raffle
          const id = (payload.new as { id: string }).id;
          const row = await fetchSinglePaymentAction(id);
          if (!row) return;
          setPayments((prev) => {
            // Avoid duplicates (Realtime can fire twice on reconnect)
            if (prev.some((p) => p.id === row.id)) return prev;
            return [row, ...prev];
          });
          showToast(`New payment from ${row.sender_name ?? row.sender_phone}`);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "payment_submissions",
        },
        (payload) => {
          const updated = payload.new as Partial<AdminPaymentRow> & {
            id: string;
          };
          setPayments((prev) => {
            const idx = prev.findIndex((p) => p.id === updated.id);
            if (idx === -1) {
              // Row not in view yet — ignore (admin reviewed before page loaded)
              return prev;
            }
            const next = [...prev];
            next[idx] = { ...next[idx], ...updated };
            return next;
          });
          // No toast for UPDATE — the admin caused it themselves
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "payment_submissions",
        },
        (payload) => {
          const id = (payload.old as { id: string }).id;
          setPayments((prev) => prev.filter((p) => p.id !== id));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [showToast]);

  return (
    <>
      <PaymentReviewClient
        payments={payments}
        onPaymentUpdate={(id, patch) =>
          setPayments((prev) => {
            const idx = prev.findIndex((p) => p.id === id);
            if (idx === -1) return prev;
            const next = [...prev];
            next[idx] = { ...next[idx], ...patch };
            return next;
          })
        }
      />
      {toast && <LiveToast message={toast} />}
    </>
  );
}
