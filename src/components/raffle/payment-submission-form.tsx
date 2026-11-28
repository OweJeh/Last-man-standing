"use client";

import React, { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2, CheckCircle2, Smartphone, Copy, Check } from "lucide-react";
import { submitPaymentAction } from "@/app/actions/payments";
import { formatGhs } from "@/lib/money";
import { normalizeLocalGhanaPhone, validateGhanaPhone } from "@/lib/ghana-phone";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { GhanaPhoneInput } from "@/components/ui/ghana-phone-input";

interface PaymentSubmissionFormProps {
  roundId: string;
  entryFeePesewas: number;
  momoInstructions: string | null;
  defaultMomoNetwork: string;
  defaultMomoNumber: string;
  defaultMomoAccountName: string;
  defaultSenderPhone?: string;
}

const RATE_LIMIT_MAX = 4;
const RATE_LIMIT_WINDOW_MS = 6 * 60 * 1000;
const RATE_LIMIT_STORAGE_KEY = "lms_momo_pay_timestamps";

function getRecentAttemptTimestamps(): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RATE_LIMIT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const cutoff = Date.now() - RATE_LIMIT_WINDOW_MS;
    return parsed.filter((t): t is number => typeof t === "number" && t > cutoff);
  } catch {
    return [];
  }
}

function recordAttemptTimestamp(): number[] {
  const next = [...getRecentAttemptTimestamps(), Date.now()];
  try {
    window.localStorage.setItem(RATE_LIMIT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

/** Strips spaces so "024 000 0000" copies as "0240000000" */
function rawNumber(n: string) {
  return n.replace(/\s/g, "");
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(rawNumber(text));
    } catch {
      const ta = document.createElement("textarea");
      ta.value = rawNumber(text);
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  }, [text]);

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label="Copy number"
      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-all duration-200 select-none
        ${
          copied
            ? "bg-[#36B879]/20 text-[#36B879] border border-[#36B879]/30"
            : "bg-white/5 text-[#999999] hover:bg-white/10 hover:text-white border border-white/10"
        }`}
    >
      {copied ? (
        <>
          <Check className="h-3 w-3" />
          Copied!
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" />
          Copy
        </>
      )}
    </button>
  );
}

export function PaymentSubmissionForm({
  roundId,
  entryFeePesewas,
  momoInstructions,
  defaultMomoNetwork,
  defaultMomoNumber,
  defaultMomoAccountName,
}: PaymentSubmissionFormProps) {
  const router = useRouter();
  const [senderName, setSenderName] = useState("");
  // Intentionally starts empty (no auto-fill) so participant types their MoMo number
  const [senderPhone, setSenderPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [recentAttempts, setRecentAttempts] = useState<number[]>([]);

  useEffect(() => {
    setRecentAttempts(getRecentAttemptTimestamps());
  }, []);

  // Re-check rate limit window every 15s when limited so button re-enables automatically
  const isRateLimited = recentAttempts.length >= RATE_LIMIT_MAX;
  useEffect(() => {
    if (!isRateLimited) return;
    const timer = setInterval(() => {
      setRecentAttempts(getRecentAttemptTimestamps());
    }, 15000);
    return () => clearInterval(timer);
  }, [isRateLimited]);

  const phoneValidation = validateGhanaPhone(senderPhone);
  const normalizedAdminMomo = normalizeLocalGhanaPhone(defaultMomoNumber);
  const isAdminMomoNumber =
    phoneValidation.normalized.length === 10 &&
    normalizedAdminMomo.length > 0 &&
    phoneValidation.normalized === normalizedAdminMomo;

  const isNameFilled = senderName.trim().length >= 2;
  const isPhoneValid = phoneValidation.valid && !isAdminMomoNumber;
  const canSubmit = isNameFilled && isPhoneValid && !submitting && !isRateLimited;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    setSubmitting(true);
    setError(null);

    const updatedAttempts = recordAttemptTimestamp();
    setRecentAttempts(updatedAttempts);

    const res = await submitPaymentAction({
      roundId,
      momoProvider: defaultMomoNetwork as "MTN MoMo" | "Telecel Cash" | "AT Money",
      senderName,
      senderPhone,
      transactionReference: "",
    });

    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || "Payment submission failed");
      return;
    }

    setSubmitted(true);
    setSenderName("");
    setSenderPhone("");
    router.refresh();
  };

  if (submitted) {
    return (
      <div className="rounded-xl border border-[#36B879]/40 bg-[#141414] p-6 text-center space-y-3">
        <CheckCircle2 className="h-10 w-10 text-[#36B879] mx-auto" />
        <h3 className="font-display text-lg font-bold">Payment Submitted for Review</h3>
        <p className="text-sm text-[#999999]">
          Your payment is now <strong>PENDING</strong> admin verification.
          Once approved, you will receive an SMS on your MoMo number and can pick your number on the grid.
        </p>
        <Button variant="secondary" onClick={() => setSubmitted(false)}>
          Submit Another Entry Payment
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-white/10 bg-[#141414] p-6 space-y-5">

      {/* ── MoMo Transfer Instructions ─────────────────────────────────── */}
      <div className="rounded-lg border border-white/10 bg-[#0d0d0d] p-4 space-y-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#EF3038]">
          <Smartphone className="h-3.5 w-3.5" />
          Manual MoMo Transfer Instructions
        </div>

        {/* 3-column info grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-white/10 rounded-lg border border-white/10 overflow-hidden">
          {/* Amount */}
          <div className="flex flex-col gap-1 px-4 py-3 bg-[#111111]">
            <span className="text-[10px] uppercase tracking-widest font-semibold text-[#999999]">
              Amount
            </span>
            <span className="font-display text-xl font-bold text-white">
              {formatGhs(entryFeePesewas)}
            </span>
          </div>

          {/* Send To — network + number + copy */}
          <div className="flex flex-col gap-1 px-4 py-3 bg-[#111111]">
            <span className="text-[10px] uppercase tracking-widest font-semibold text-[#999999]">
              Send To
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold text-white text-sm leading-tight">
                {rawNumber(defaultMomoNumber)}
              </span>
              <CopyButton text={defaultMomoNumber} />
            </div>
            <span className="text-xs text-[#666666]">{defaultMomoNetwork}</span>
          </div>

          {/* Account Name */}
          <div className="flex flex-col gap-1 px-4 py-3 bg-[#111111]">
            <span className="text-[10px] uppercase tracking-widest font-semibold text-[#999999]">
              Account Name
            </span>
            <span className="font-semibold text-white text-sm leading-tight">
              {defaultMomoAccountName}
            </span>
          </div>
        </div>

        {momoInstructions && (
          <p className="text-xs text-[#999999] pt-2 border-t border-white/10">
            {momoInstructions}
          </p>
        )}
      </div>

      {/* ── Submission Form ────────────────────────────────────────────── */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-md border border-[#FF2020]/40 bg-[#FF2020]/10 px-3.5 py-2.5 text-sm text-[#FF2020]">
            {error}
          </div>
        )}

        {isRateLimited && (
          <div className="rounded-md border border-[#FF2020]/40 bg-[#FF2020]/10 px-3.5 py-2.5 text-sm text-[#FF2020]">
            Too many payment attempts. You can submit up to {RATE_LIMIT_MAX} times every 6 minutes — please wait a moment.
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="senderName">MoMo Account Name</Label>
            <Input
              id="senderName"
              required
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              placeholder="Name on your MoMo account"
            />
          </div>
          <div>
            <Label htmlFor="senderPhone">MoMo Phone Number</Label>
              <GhanaPhoneInput
              id="senderPhone"
              required
              autoComplete="off"
              value={senderPhone}
              onChange={(e) => setSenderPhone(e.target.value)}
              placeholder="Your MoMo number"
              externalError={
                isAdminMomoNumber
                  ? "This is the receiving MoMo number. Enter your own MoMo number."
                  : undefined
              }
            />
          </div>
        </div>

        {/* Instruction */}
        <p className="text-xs text-center text-[#999999]">
          Proceed after completing your MoMo payment — your submission will be reviewed by an admin.
        </p>

        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={!canSubmit}
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitting ? "Submitting…" : "I've Paid"}
        </Button>
      </form>
    </div>
  );
}
