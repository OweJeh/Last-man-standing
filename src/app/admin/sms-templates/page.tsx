import React from "react";
import { requireAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import {
  DEFAULT_SMS_TEMPLATES,
  type SmsEventKey,
  type SmsTemplateRow,
} from "@/lib/sms/templates";
import { SmsTemplatesClient } from "@/components/admin/sms-templates-client";

export const dynamic = "force-dynamic";

const EVENT_ORDER: SmsEventKey[] = [
  "payment_approved",
  "joined_raffle",
  "eliminated",
  "winner",
  "password_reset",
];

export default async function AdminSmsTemplatesPage() {
  await requireAdmin();
  const supabase = createAdminSupabaseClient();

  const { data } = await supabase.from("sms_templates").select("*");
  const byKey = new Map<string, SmsTemplateRow>();
  for (const row of (data ?? []) as SmsTemplateRow[]) {
    byKey.set(row.event_key, row);
  }

  const ordered: SmsTemplateRow[] = EVENT_ORDER.map((key) => {
    const existing = byKey.get(key);
    if (existing) return existing;
    return {
      ...DEFAULT_SMS_TEMPLATES[key],
      updated_at: new Date().toISOString(),
    };
  });

  const apiConfigured = Boolean(process.env.ARKESEL_API_KEY);

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold">
          SMS Templates & Triggers
        </h1>
        <p className="text-sm text-[#999999]">
          Choose which of the 3 templates is active for each automated Arkesel SMS event, or
          customize the message text.
        </p>
      </div>

      {!apiConfigured && (
        <div className="rounded-lg border border-[#D8B66B]/40 bg-[#D8B66B]/10 px-4 py-3 text-xs text-[#D8B66B]">
          <strong>Arkesel API key not yet set:</strong> Templates and triggers are live and
          ready. Add <code className="font-mono">ARKESEL_API_KEY</code> to{" "}
          <code className="font-mono">.env.local</code> (and Vercel) to start sending real SMS
          messages.
        </div>
      )}

      <SmsTemplatesClient templates={ordered} />
    </div>
  );
}

