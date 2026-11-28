"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { assertAdminSession, getCurrentUser } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { adminPaymentReviewSchema, paymentSubmissionSchema, emailToPhone } from "@/lib/validations";
import { normalizeLocalGhanaPhone } from "@/lib/ghana-phone";
import { formatGhs } from "@/lib/money";
import { sendTemplatedSms } from "@/lib/sms/templates";
import type { ActionResult } from "./admin-raffles";

export async function submitPaymentAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  try {
    const user = await getCurrentUser();
    if (!user) return { ok: false, error: "Please sign in first." };

    const parsed = paymentSubmissionSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || "Check your payment details." };
    }

    const v = parsed.data;
    const supabase = createAdminSupabaseClient();

    // Verify round is LIVE
    const { data: round } = await supabase
      .from("raffle_rounds")
      .select("id, status, entry_fee_pesewas, participant_capacity, confirmed_entries_count")
      .eq("id", v.roundId)
      .single();

    if (!round) return { ok: false, error: "Raffle not found." };
    if (round.status !== "live") {
      return { ok: false, error: "This raffle is closed." };
    }
    if (round.confirmed_entries_count >= round.participant_capacity) {
      return { ok: false, error: "This raffle is full." };
    }

    // Rate limit: max 4 payment submissions per user every 6 minutes
    const sixMinutesAgo = new Date(Date.now() - 6 * 60 * 1000).toISOString();
    const { count: recentCount } = await supabase
      .from("payment_submissions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", sixMinutesAgo);

    if ((recentCount ?? 0) >= 4) {
      return {
        ok: false,
        error: "Too many attempts. Wait 6 minutes.",
      };
    }

    // Check max entries (3 slots per user per raffle) + admin MoMo number guard
    const { data: settings } = await supabase
      .from("platform_settings")
      .select("max_entries_per_user_per_raffle, default_momo_number")
      .eq("id", 1)
      .single();

    const normalizedSenderPhone = normalizeLocalGhanaPhone(v.senderPhone);
    const normalizedAdminMomo = normalizeLocalGhanaPhone(settings?.default_momo_number ?? "");
    if (normalizedAdminMomo && normalizedSenderPhone === normalizedAdminMomo) {
      return {
        ok: false,
        error: "Enter your own MoMo number.",
      };
    }

    const maxEntries = settings?.max_entries_per_user_per_raffle ?? 3;

    const { count: existingPaymentsCount } = await supabase
      .from("payment_submissions")
      .select("id", { count: "exact", head: true })
      .eq("round_id", v.roundId)
      .eq("user_id", user.id)
      .in("status", ["pending", "approved", "consumed"]);

    if ((existingPaymentsCount ?? 0) >= maxEntries) {
      return {
        ok: false,
        error: `Maximum of ${maxEntries} slots reached for this raffle.`,
      };
    }

    // Generate a unique reference when omitted so the DB UNIQUE constraint never collides
    const rawRef = v.transactionReference?.trim() ?? "";
    if (rawRef) {
      const { data: dup } = await supabase
        .from("payment_submissions")
        .select("id")
        .eq("transaction_reference", rawRef.toUpperCase())
        .maybeSingle();

      if (dup) {
        return {
          ok: false,
          error: "Transaction ID already used.",
        };
      }
    }

    const normalizedRef = rawRef
      ? rawRef.toUpperCase()
      : `MOMO-${randomBytes(5).toString("hex").toUpperCase()}`;

    const { data, error } = await supabase
      .from("payment_submissions")
      .insert({
        round_id: v.roundId,
        user_id: user.id,
        amount_pesewas: round.entry_fee_pesewas,
        momo_provider: v.momoProvider,
        sender_name: v.senderName,
        sender_phone: normalizedSenderPhone,
        transaction_reference: normalizedRef,
        status: "pending",
      })
      .select("id")
      .single();

    if (error) {
      console.error("[Payment Insert Error]", error.message);
      return { ok: false, error: "Could not submit payment. Try again." };
    }

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/payments");
    revalidatePath(`/raffles/${v.roundId}`);
    revalidatePath("/admin/payments");
    return { ok: true, data: { id: data.id } };
  } catch (err) {
    console.error("[Payment Submit Error]", err);
    return { ok: false, error: "Payment submission failed. Try again." };
  }
}

/**
 * Fetch a single payment row with joins — called by PaymentReviewRealtime
 * on INSERT events so the full row (with profile name + raffle name) is in
 * state immediately after a WebSocket push.
 * Only admins can call this action.
 */
export async function fetchSinglePaymentAction(
  id: string
): Promise<import("@/components/admin/payment-review-client").AdminPaymentRow | null> {
  try {
    await assertAdminSession();
    const supabase = createAdminSupabaseClient();
    const { data } = await supabase
      .from("payment_submissions")
      .select("*, profiles:user_id(full_name, email), raffle_rounds(name, round_code)")
      .eq("id", id)
      .single();
    return (data as import("@/components/admin/payment-review-client").AdminPaymentRow) ?? null;
  } catch {
    return null;
  }
}

export async function reviewPaymentAction(input: unknown): Promise<ActionResult> {
  try {
    const admin = await assertAdminSession();
    const parsed = adminPaymentReviewSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || "Invalid review input" };
    }

    const { paymentId, decision, adminNotes } = parsed.data;
    const supabase = createAdminSupabaseClient();

    const { data: payment } = await supabase
      .from("payment_submissions")
      .select("*, profiles:user_id(full_name), raffle_rounds(name, entry_fee_pesewas, status)")
      .eq("id", paymentId)
      .single();

    if (!payment) return { ok: false, error: "Payment submission not found" };
    if (payment.status !== "pending") {
      return {
        ok: false,
        error: `Payment already ${payment.status}; repeated review is not permitted`,
      };
    }

    const nextStatus = decision === "approve" ? "approved" : "rejected";

    const { error } = await supabase
      .from("payment_submissions")
      .update({
        status: nextStatus,
        admin_notes: adminNotes || null,
        reviewed_by: admin.id,
        reviewed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", paymentId)
      .eq("status", "pending");

    if (error) return { ok: false, error: error.message };

    await supabase.from("audit_logs").insert({
      actor_id: admin.id,
      action: decision === "approve" ? "PAYMENT_APPROVED" : "PAYMENT_REJECTED",
      target_type: "payment_submission",
      target_id: paymentId,
      previous_value: { status: "pending" },
      new_value: { status: nextStatus, admin_notes: adminNotes || null },
    });

    // Send Arkesel SMS when payment is approved.
    // Prefer the stored sender_phone; fall back to the account's email-derived phone.
    if (decision === "approve") {
      const profRel = payment.profiles as unknown as { full_name?: string; email?: string } | null;
      const smsTarget = (payment.sender_phone && payment.sender_phone.length > 4)
        ? payment.sender_phone
        : profRel?.email
        ? emailToPhone(profRel.email)
        : null;
      if (smsTarget) {
        try {
          const roundRel = payment.raffle_rounds as unknown as {
            name?: string;
            entry_fee_pesewas?: number;
          } | null;
          const recipientName = payment.sender_name || profRel?.full_name || "Player";
          const raffleName = roundRel?.name || "Last Man Standing";
          const amountText = formatGhs(roundRel?.entry_fee_pesewas ?? payment.amount_pesewas);

          await sendTemplatedSms("payment_approved", smsTarget, {
            name: recipientName,
            raffle: raffleName,
            amount: amountText,
          });
        } catch (smsErr) {
          console.error("[Payment Approved SMS] Dispatch error:", smsErr);
        }
      }
    }

    revalidatePath("/admin/payments");
    revalidatePath("/dashboard/payments");
    revalidatePath(`/raffles/${payment.round_id}`);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Payment review failed" };
  }
}

