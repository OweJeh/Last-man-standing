"use client";

import React, { useState } from "react";
import { Check, X, Search } from "lucide-react";
import { reviewPaymentAction } from "@/app/actions/payments";
import { formatGhs } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

export interface AdminPaymentRow {
  id: string;
  round_id: string;
  amount_pesewas: number;
  momo_provider: string;
  sender_name?: string | null;
  sender_phone: string;
  transaction_reference: string;
  status: string;
  admin_notes: string | null;
  created_at: string;
  profiles?: { full_name: string; email: string } | null;
  raffle_rounds?: { name: string; round_code: string } | null;
}

type TabKey = "pending" | "approved" | "rejected" | "consumed";

const PAGE_SIZE = 15;

export function PaymentReviewClient({
  payments,
  onPaymentUpdate,
}: {
  payments: AdminPaymentRow[];
  /**
   * Called by this component after a successful approve/reject so the parent
   * (PaymentReviewRealtime) can patch the shared state immediately — no reload.
   */
  onPaymentUpdate?: (id: string, patch: Partial<AdminPaymentRow>) => void;
}) {
  const [tab, setTab] = useState<TabKey>("pending");
  const [search, setSearch] = useState("");
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const collapseAnchorRef = React.useRef<HTMLDivElement>(null);

  // Collapse back to 15 whenever the active tab or search query changes
  React.useEffect(() => { setExpanded(false); }, [tab, search]);

  const filtered = payments.filter((p) => {
    if (p.status !== tab) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      p.transaction_reference.toLowerCase().includes(q) ||
      (p.sender_name ?? "").toLowerCase().includes(q) ||
      p.sender_phone.toLowerCase().includes(q) ||
      (p.profiles?.full_name ?? "").toLowerCase().includes(q)
    );
  });

  const handleReview = async (
    paymentId: string,
    decision: "approve" | "reject"
  ) => {
    setBusyId(paymentId);
    setError(null);

    // Optimistic: move the row to its new status immediately
    const nextStatus = decision === "approve" ? "approved" : "rejected";
    onPaymentUpdate?.(paymentId, { status: nextStatus });

    const res = await reviewPaymentAction({
      paymentId,
      decision,
      adminNotes: notesById[paymentId] || undefined,
    });

    setBusyId(null);

    if (!res.ok) {
      // Rollback optimistic patch
      onPaymentUpdate?.(paymentId, { status: "pending" });
      setError(res.error || "Failed to review payment");
    }
    // On success: Realtime UPDATE event will also arrive and confirm the patch
  };

  return (
    <div className="space-y-5">

      {error && (
        <div className="rounded-md border border-[#FF2020]/40 bg-[#FF2020]/10 p-3 text-sm text-[#FF2020]">
          {error}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(["pending", "approved", "rejected", "consumed"] as const).map((t) => (
            <Button
              key={t}
              variant={tab === t ? "primary" : "secondary"}
              size="sm"
              onClick={() => setTab(t)}
            >
              {t.toUpperCase()} ({payments.filter((p) => p.status === t).length})
            </Button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 text-[#666666] absolute left-3 top-3.5" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, ref, MoMo phone..."
            className="pl-9"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card className="bg-[#141414] border-white/10 p-8 text-center text-sm text-[#999999]">
          No {tab} payments found.
        </Card>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-1 2xl:grid-cols-2 gap-3">
            {(expanded ? filtered : filtered.slice(0, PAGE_SIZE)).map((p) => (
              <Card key={p.id} className="bg-[#141414] border-white/10 p-4 sm:p-5 space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          p.status === "approved"
                            ? "success"
                            : p.status === "rejected"
                            ? "danger"
                            : p.status === "consumed"
                            ? "gold"
                            : "default"
                        }
                      >
                        {p.status.toUpperCase()}
                      </Badge>
                      <span className="font-mono text-xs text-white font-bold break-all">
                        Ref: {p.transaction_reference || "—"}
                      </span>
                      <span className="text-xs text-[#999999]">
                        {p.raffle_rounds?.round_code}
                      </span>
                    </div>
                    <p className="font-display text-lg font-bold truncate">
                      {p.sender_name || p.profiles?.full_name || "MoMo Sender"} ·{" "}
                      {formatGhs(p.amount_pesewas)}
                    </p>
                    <p className="text-xs text-[#999999] break-words">
                      {p.momo_provider} · {p.sender_phone} · Account:{" "}
                      {p.profiles?.full_name ?? "User"} · {formatDateTime(p.created_at)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {p.status === "pending" && (
                      <>
                        <Input
                          placeholder="Admin note (optional)"
                          value={notesById[p.id] ?? ""}
                          onChange={(e) =>
                            setNotesById((prev) => ({ ...prev, [p.id]: e.target.value }))
                          }
                          className="h-9 w-full sm:w-44 text-xs"
                        />
                        <Button
                          variant="success"
                          size="sm"
                          disabled={busyId === p.id}
                          onClick={() => handleReview(p.id, "approve")}
                        >
                          <Check className="h-3.5 w-3.5" />
                          Approve
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={busyId === p.id}
                          onClick={() => handleReview(p.id, "reject")}
                        >
                          <X className="h-3.5 w-3.5" />
                          Reject
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {/* ── Show all / Collapse button — only when list exceeds PAGE_SIZE ── */}
          {filtered.length > PAGE_SIZE && (
            <div ref={collapseAnchorRef} className="pt-1">
              <button
                type="button"
                onClick={() => {
                  if (expanded) {
                    // Scroll back up to the top of the list before collapsing
                    collapseAnchorRef.current?.scrollIntoView({
                      behavior: "smooth",
                      block: "start",
                    });
                    // Small delay so scroll finishes before the DOM shrinks
                    setTimeout(() => setExpanded(false), 320);
                  } else {
                    setExpanded(true);
                  }
                }}
                className="w-full flex items-center justify-center gap-2 rounded-lg border border-white/10 bg-[#1a1a1a] hover:bg-[#222] transition-colors py-3 text-sm font-medium text-[#999999] hover:text-white"
              >
                {expanded ? (
                  <>
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
                    </svg>
                    Collapse — showing all {filtered.length}
                  </>
                ) : (
                  <>
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                    </svg>
                    Show all {filtered.length} payments ({filtered.length - PAGE_SIZE} more)
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
