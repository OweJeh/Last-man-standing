"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAdminSession } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { ActionResult } from "./admin-raffles";

const updateSmsTemplateSchema = z.object({
  eventKey: z.enum([
    "payment_approved",
    "joined_raffle",
    "eliminated",
    "winner",
    "password_reset",
  ]),
  enabled: z.boolean(),
  selectedIndex: z.coerce.number().int().min(1).max(3),
  template1: z.string().trim().min(10, "Template 1 must be at least 10 characters").max(480),
  template2: z.string().trim().min(10, "Template 2 must be at least 10 characters").max(480),
  template3: z.string().trim().min(10, "Template 3 must be at least 10 characters").max(480),
});

export async function updateSmsTemplateAction(input: unknown): Promise<ActionResult> {
  try {
    const admin = await assertAdminSession();
    const parsed = updateSmsTemplateSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message || "Invalid template data" };
    }

    const v = parsed.data;
    const supabase = createAdminSupabaseClient();

    const { error } = await supabase
      .from("sms_templates")
      .update({
        enabled: v.enabled,
        selected_index: v.selectedIndex,
        template_1: v.template1,
        template_2: v.template2,
        template_3: v.template3,
        updated_at: new Date().toISOString(),
      })
      .eq("event_key", v.eventKey);

    if (error) return { ok: false, error: error.message };

    await supabase.from("audit_logs").insert({
      actor_id: admin.id,
      action: "SMS_TEMPLATE_UPDATED",
      target_type: "sms_template",
      target_id: v.eventKey,
      new_value: { enabled: v.enabled, selected_index: v.selectedIndex },
    });

    revalidatePath("/admin/sms-templates");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to update SMS template",
    };
  }
}

