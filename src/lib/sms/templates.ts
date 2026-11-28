import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { sendArkeselSms, type SmsResult } from "./arkesel";

export type SmsEventKey =
  | "payment_approved"
  | "joined_raffle"
  | "eliminated"
  | "winner"
  | "password_reset";

export interface SmsTemplateRow {
  event_key: SmsEventKey;
  label: string;
  description: string;
  enabled: boolean;
  selected_index: 1 | 2 | 3;
  template_1: string;
  template_2: string;
  template_3: string;
  updated_at: string;
}

export const DEFAULT_SMS_TEMPLATES: Record<SmsEventKey, Omit<SmsTemplateRow, "updated_at">> = {
  payment_approved: {
    event_key: "payment_approved",
    label: "MoMo Payment Approved",
    description:
      "Sent to the MoMo number used for payment once admin approves. Placeholders: {name}, {raffle}, {amount}",
    enabled: true,
    selected_index: 1,
    template_1:
      "Hi {name}, your MoMo payment of {amount} for {raffle} is APPROVED! Log in now to pick your lucky number and aim for the Top 3. Good luck! - Last Man Standing",
    template_2:
      "Payment confirmed for {name}! Your {amount} entry for {raffle} is verified. Pick your number on the grid now — may you survive to the Top 3! - Last Man Standing",
    template_3:
      "{name}, you are cleared to play! Your {amount} MoMo transfer for {raffle} has been approved. Choose your number now and good luck! - Last Man Standing",
  },
  joined_raffle: {
    event_key: "joined_raffle",
    label: "Joined Raffle (Number Claimed)",
    description:
      "Sent to the MoMo number when the player claims their number. Placeholders: {name}, {number}, {raffle}",
    enabled: true,
    selected_index: 1,
    template_1:
      "Welcome to {raffle}, {name}! Your lucky number #{number} is locked in. Stay tuned for the live draw — wishing you the best of luck to make the Top 3! - Last Man Standing",
    template_2:
      "You are in, {name}! Number #{number} is officially yours in {raffle}. Watch the live elimination and aim for the Top 3! - Last Man Standing",
    template_3:
      "Confirmed: {name} (#{number}) has entered {raffle}! Keep your eyes on the live draw — wishing you luck to be Last Man Standing! - Last Man Standing",
  },
  eliminated: {
    event_key: "eliminated",
    label: "Stage Elimination (Consolation)",
    description:
      "Sent when a player is eliminated during a live stage. Placeholders: {name}, {number}, {stage}, {raffle}",
    enabled: true,
    selected_index: 1,
    template_1:
      "Tough luck {name} (#{number}) — you were eliminated in {stage} of {raffle}. Thank you for playing! Try again in the next round, your win could be next. - Last Man Standing",
    template_2:
      "Heads up {name}! Your number #{number} bowed out in {stage} of {raffle}. Better luck next time — jump into the next raffle and claim your spot! - Last Man Standing",
    template_3:
      "So close, {name}! #{number} was eliminated in {stage} of {raffle}. Do not give up — enter the next round and bounce back stronger! - Last Man Standing",
  },
  winner: {
    event_key: "winner",
    label: "Top 3 Winner Congratulations",
    description:
      "Sent to 1st, 2nd, and 3rd place winners when Final Six finishes. Placeholders: {name}, {number}, {place}, {prize}, {raffle}",
    enabled: true,
    selected_index: 1,
    template_1:
      "CONGRATS {name}! You won {place} in {raffle} (#{number}) — Prize: {prize}! Our team will contact you shortly for MoMo payout. - Last Man Standing",
    template_2:
      "CHAMPION ALERT! {name} (#{number}) finished {place} in {raffle} and won {prize}! Expect our MoMo payout call soon. - Last Man Standing",
    template_3:
      "Big win, {name}! Your number #{number} survived to {place} in {raffle} for {prize}. Payout processing begins shortly! - Last Man Standing",
  },
  password_reset: {
    event_key: "password_reset",
    label: "Password Reset OTP",
    description: "Sent when a user requests a password reset code. Placeholders: {otp}",
    enabled: true,
    selected_index: 1,
    template_1:
      "Your Last Man Standing password reset code is {otp}. It expires in 10 minutes. Do not share this code.",
    template_2:
      "LMS Security: Use code {otp} to reset your password. Valid for 10 minutes only. Keep it private.",
    template_3:
      "Password reset verification code: {otp}. Enter this within 10 minutes on Last Man Standing. Ignore if you did not request this.",
  },
};

export function renderSmsTemplate(
  template: string,
  vars: Record<string, string | number>
): string {
  return template.replace(/\{(\w+)\}/g, (match, key) => {
    return key in vars ? String(vars[key]) : match;
  });
}

export async function getActiveSmsTemplate(eventKey: SmsEventKey): Promise<{
  enabled: boolean;
  body: string;
}> {
  const fallback = DEFAULT_SMS_TEMPLATES[eventKey];
  try {
    const supabase = createAdminSupabaseClient();
    const { data } = await supabase
      .from("sms_templates")
      .select("enabled, selected_index, template_1, template_2, template_3")
      .eq("event_key", eventKey)
      .maybeSingle();

    if (!data) {
      return { enabled: fallback.enabled, body: fallback.template_1 };
    }

    const idx = data.selected_index as 1 | 2 | 3;
    const body =
      idx === 2
        ? data.template_2
        : idx === 3
        ? data.template_3
        : data.template_1;

    return { enabled: Boolean(data.enabled), body: body || fallback.template_1 };
  } catch {
    return { enabled: fallback.enabled, body: fallback.template_1 };
  }
}

export async function sendTemplatedSms(
  eventKey: SmsEventKey,
  recipientPhone: string,
  vars: Record<string, string | number>
): Promise<SmsResult> {
  const { enabled, body } = await getActiveSmsTemplate(eventKey);
  if (!enabled) {
    return { ok: true };
  }
  const message = renderSmsTemplate(body, vars);
  return sendArkeselSms(recipientPhone, message);
}

