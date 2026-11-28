import { z } from "zod";
import { sanitizeDisplayName } from "./utils";
import { validateGhanaPhone } from "./ghana-phone";

// ---------------------------------------------------------------------------
// Phone ↔ synthetic-email helpers
// Phone numbers are stored as digits@lms.com in Supabase auth so we never
// expose a real email to users while keeping standard email+password auth.
// ---------------------------------------------------------------------------

/** Strip all non-digit characters and return the synthetic email address. */
export function phoneToEmail(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return `${digits}@lms.com`;
}

/** Extract the display phone number from a synthetic @lms.com email. */
export function emailToPhone(email: string): string {
  return email.replace(/@lms\.com$/, "");
}

// Ghana phone: 10 digits starting with 0 and valid MTN/Telecel/AT prefix (or +233 equivalent)
const ghanaPhoneField = z
  .string()
  .trim()
  .refine((val) => validateGhanaPhone(val).valid, {
    message:
      "Enter a valid 10-digit Ghana mobile number (MTN, Telecel, or AT, e.g. 0241234567)",
  });

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(80),
    phone: ghanaPhoneField,
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  phone: z
    .string()
    .trim()
    .min(9, "Enter your phone number")
    .max(20, "Phone number is too long"),
  password: z.string().min(1, "Password is required"),
});

export const createRaffleSchema = z
  .object({
    name: z.string().trim().min(3, "Raffle name is required").max(100),
    roundCode: z
      .string()
      .trim()
      .min(3)
      .max(30)
      .regex(/^[A-Z0-9-]+$/, "Use uppercase letters, numbers, and hyphens only"),
    description: z.string().trim().max(500).optional(),
    entryFeeGhs: z.coerce.number().positive("Entry price must be greater than 0"),
    participantCapacity: z.coerce.number().int().min(8).max(1000).default(100),
    numStages: z.coerce.number().int().min(3).max(5).default(5),
    ownerProfitGhs: z.coerce.number().min(0, "Owner profit cannot be negative"),
    allocationMethod: z.enum(["auto_50_30_20", "custom"]).default("auto_50_30_20"),
    firstPrizeGhs: z.coerce.number().min(0).optional(),
    secondPrizeGhs: z.coerce.number().min(0).optional(),
    thirdPrizeGhs: z.coerce.number().min(0).optional(),
    momoInstructions: z.string().trim().max(1000).optional(),
  })
  .refine((data) => data.participantCapacity >= 5 + data.numStages, {
    message: "Participant capacity must be at least 5 + number of stages (e.g. 10 for 5 stages, 8 for 3 stages)",
    path: ["participantCapacity"],
  });

export const paymentSubmissionSchema = z.object({
  roundId: z.string().uuid("Invalid raffle round"),
  momoProvider: z.enum(["MTN MoMo", "Telecel Cash", "AT Money"]),
  senderName: z
    .string()
    .trim()
    .min(2, "Enter the MoMo account name")
    .max(80, "MoMo account name is too long"),
  senderPhone: z.string().trim().max(20).optional().default(""),
  transactionReference: z
    .string()
    .trim()
    .max(80)
    .optional()
    .default(""),
});

export const claimNumberSchema = z.object({
  roundId: z.string().uuid("Invalid raffle round"),
  paymentId: z.string().uuid("Invalid payment"),
  displayName: z
    .string()
    .transform((v) => sanitizeDisplayName(v))
    .refine((v) => v.length >= 2 && v.length <= 30, {
      message: "Display name must be between 2 and 30 characters",
    }),
  number: z.coerce.number().int().min(1),
});

export const adminPaymentReviewSchema = z.object({
  paymentId: z.string().uuid(),
  decision: z.enum(["approve", "reject"]),
  adminNotes: z.string().trim().max(500).optional(),
});

