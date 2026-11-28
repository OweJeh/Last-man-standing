export type GhanaTelcoCode = "MTN" | "TEL" | "AT";

export interface GhanaTelcoInfo {
  code: GhanaTelcoCode;
  name: string;
  badgeClass: string;
}

const PREFIX_MAP: Record<string, GhanaTelcoInfo> = {
  // MTN Ghana
  "024": { code: "MTN", name: "MTN Ghana", badgeClass: "bg-[#FFCC00]/15 text-[#FFCC00] border-[#FFCC00]/40" },
  "054": { code: "MTN", name: "MTN Ghana", badgeClass: "bg-[#FFCC00]/15 text-[#FFCC00] border-[#FFCC00]/40" },
  "055": { code: "MTN", name: "MTN Ghana", badgeClass: "bg-[#FFCC00]/15 text-[#FFCC00] border-[#FFCC00]/40" },
  "059": { code: "MTN", name: "MTN Ghana", badgeClass: "bg-[#FFCC00]/15 text-[#FFCC00] border-[#FFCC00]/40" },
  "053": { code: "MTN", name: "MTN Ghana", badgeClass: "bg-[#FFCC00]/15 text-[#FFCC00] border-[#FFCC00]/40" },
  "025": { code: "MTN", name: "MTN Ghana", badgeClass: "bg-[#FFCC00]/15 text-[#FFCC00] border-[#FFCC00]/40" },
  // Telecel Ghana (Vodafone)
  "020": { code: "TEL", name: "Telecel", badgeClass: "bg-[#EF3038]/15 text-[#EF3038] border-[#EF3038]/40" },
  "050": { code: "TEL", name: "Telecel", badgeClass: "bg-[#EF3038]/15 text-[#EF3038] border-[#EF3038]/40" },
  // AT (AirtelTigo)
  "026": { code: "AT", name: "AT Money", badgeClass: "bg-[#3B82F6]/15 text-[#60A5FA] border-[#3B82F6]/40" },
  "056": { code: "AT", name: "AT Money", badgeClass: "bg-[#3B82F6]/15 text-[#60A5FA] border-[#3B82F6]/40" },
  "027": { code: "AT", name: "AT Money", badgeClass: "bg-[#3B82F6]/15 text-[#60A5FA] border-[#3B82F6]/40" },
  "057": { code: "AT", name: "AT Money", badgeClass: "bg-[#3B82F6]/15 text-[#60A5FA] border-[#3B82F6]/40" },
};

/** Normalize +233xxxxxxxxx or 233xxxxxxxxx to local 10-digit 0xxxxxxxxx format. */
export function normalizeLocalGhanaPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("233") && digits.length === 12) {
    return `0${digits.slice(3)}`;
  }
  return digits;
}

/** Detect Ghana telco from phone prefix (returns null if unknown or < 3 digits). */
export function detectGhanaTelco(raw: string): GhanaTelcoInfo | null {
  const local = normalizeLocalGhanaPhone(raw);
  if (local.length < 3) return null;
  return PREFIX_MAP[local.slice(0, 3)] ?? null;
}

export interface GhanaPhoneValidationResult {
  valid: boolean;
  telco: GhanaTelcoInfo | null;
  error: string | null;
  normalized: string;
}

/**
 * Validate a Ghana mobile phone number (must be 10 digits starting with 0
 * and match a recognized MTN, Telecel, or AT prefix).
 */
export function validateGhanaPhone(raw: string): GhanaPhoneValidationResult {
  const local = normalizeLocalGhanaPhone(raw.trim());

  if (!local) {
    return {
      valid: false,
      telco: null,
      error: "Enter a 10-digit Ghana phone number (e.g. 0241234567).",
      normalized: local,
    };
  }

  if (!local.startsWith("0")) {
    return {
      valid: false,
      telco: null,
      error: "Ghana numbers must start with 0 (e.g. 0241234567).",
      normalized: local,
    };
  }

  const telco = local.length >= 3 ? PREFIX_MAP[local.slice(0, 3)] ?? null : null;

  if (local.length >= 3 && !telco) {
    return {
      valid: false,
      telco: null,
      error:
        "Invalid Ghana network prefix. Use MTN (024/054/055/059/053/025), Telecel (020/050), or AT (026/056/027/057).",
      normalized: local,
    };
  }

  if (local.length < 10) {
    return {
      valid: false,
      telco,
      error: `Enter all 10 digits (${local.length}/10 entered, e.g. 0241234567).`,
      normalized: local,
    };
  }

  if (local.length > 10) {
    return {
      valid: false,
      telco,
      error: "Phone number is too long — Ghana numbers have 10 digits.",
      normalized: local,
    };
  }

  return { valid: true, telco, error: null, normalized: local };
}

