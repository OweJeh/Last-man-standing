"use client";

import React, { useState } from "react";
import { Check, Loader2, MessageSquareText, Save } from "lucide-react";
import { updateSmsTemplateAction } from "@/app/actions/sms-templates";
import { renderSmsTemplate, type SmsEventKey, type SmsTemplateRow } from "@/lib/sms/templates";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const SAMPLE_VARS: Record<SmsEventKey, Record<string, string | number>> = {
  payment_approved: {
    name: "Kwame Mensah",
    raffle: "Friday Mega Draw",
    amount: "GHS 20.00",
  },
  joined_raffle: {
    name: "Kwame",
    number: 14,
    raffle: "Friday Mega Draw",
  },
  eliminated: {
    name: "Kwame",
    number: 14,
    stage: "Stage 2",
    raffle: "Friday Mega Draw",
  },
  winner: {
    name: "Kwame",
    number: 14,
    place: "1st Place",
    prize: "GHS 1,500.00",
    raffle: "Friday Mega Draw",
  },
  password_reset: {
    otp: "482910",
  },
};

function SmsTemplateCard({ row }: { row: SmsTemplateRow }) {
  const [enabled, setEnabled] = useState(row.enabled);
  const [selectedIndex, setSelectedIndex] = useState<1 | 2 | 3>(row.selected_index);
  const [templates, setTemplates] = useState<[string, string, string]>([
    row.template_1,
    row.template_2,
    row.template_3,
  ]);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const activeText = templates[selectedIndex - 1] ?? templates[0];
  const preview = renderSmsTemplate(activeText, SAMPLE_VARS[row.event_key]);

  const handleSave = async () => {
    setSaving(true);
    setStatus(null);
    const res = await updateSmsTemplateAction({
      eventKey: row.event_key,
      enabled,
      selectedIndex,
      template1: templates[0],
      template2: templates[1],
      template3: templates[2],
    });
    setSaving(false);
    if (!res.ok) {
      setStatus({ type: "err", text: res.error || "Failed to save" });
      return;
    }
    setStatus({ type: "ok", text: "Saved" });
  };

  return (
    <Card className="bg-[#141414] border-white/10 p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <MessageSquareText className="h-4 w-4 text-[#EF3038]" />
            <h2 className="font-display text-lg font-bold">{row.label}</h2>
            <Badge variant={enabled ? "success" : "default"}>
              {enabled ? "ENABLED" : "PAUSED"}
            </Badge>
          </div>
          <p className="text-xs text-[#999999] mt-1">{row.description}</p>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-white cursor-pointer select-none shrink-0">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            className="h-4 w-4 rounded border-white/20 bg-[#111111] accent-[#36B879] cursor-pointer"
          />
          Send SMS on this event
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3">
        {([1, 2, 3] as const).map((idx) => {
          const isSelected = selectedIndex === idx;
          return (
            <div
              key={idx}
              className={cn(
                "rounded-lg border p-3.5 transition-colors space-y-2",
                isSelected
                  ? "border-[#EF3038]/60 bg-[#EF3038]/5"
                  : "border-white/10 bg-[#0d0d0d]"
              )}
            >
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setSelectedIndex(idx)}
                  className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white cursor-pointer"
                >
                  <span
                    className={cn(
                      "flex h-4 w-4 items-center justify-center rounded-full border",
                      isSelected
                        ? "border-[#EF3038] bg-[#EF3038] text-white"
                        : "border-white/30 bg-transparent"
                    )}
                  >
                    {isSelected && <Check className="h-2.5 w-2.5" />}
                  </span>
                  Template {idx}
                  {isSelected && (
                    <span className="text-[10px] font-bold text-[#EF3038]">(ACTIVE)</span>
                  )}
                </button>
                <span className="text-[11px] text-[#666666] tabular-nums">
                  {templates[idx - 1].length}/480 chars
                </span>
              </div>

              <Textarea
                rows={2}
                value={templates[idx - 1]}
                onChange={(e) => {
                  const val = e.target.value;
                  setTemplates((prev) => {
                    const next: [string, string, string] = [...prev];
                    next[idx - 1] = val;
                    return next;
                  });
                }}
                className="min-h-[64px] text-xs"
              />
            </div>
          );
        })}
      </div>

      {/* Live Preview */}
      <div className="rounded-lg border border-white/10 bg-[#0a0a0a] p-3.5 space-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#999999]">
          Active SMS Preview (Template {selectedIndex})
        </p>
        <p className="text-xs text-white/90 leading-relaxed">{preview}</p>
      </div>

      <div className="flex items-center justify-between gap-3 pt-1">
        <div>
          {status && (
            <span
              className={cn(
                "text-xs font-medium",
                status.type === "ok" ? "text-[#36B879]" : "text-[#FF2020]"
              )}
            >
              {status.text}
            </span>
          )}
        </div>
        <Button onClick={handleSave} disabled={saving} size="sm">
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          Save {row.label}
        </Button>
      </div>
    </Card>
  );
}

export function SmsTemplatesClient({ templates }: { templates: SmsTemplateRow[] }) {
  return (
    <div className="space-y-5">
      {templates.map((row) => (
        <SmsTemplateCard key={row.event_key} row={row} />
      ))}
    </div>
  );
}

