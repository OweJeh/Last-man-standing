import { describe, expect, it } from "vitest";
import { detectGhanaTelco, validateGhanaPhone } from "@/lib/ghana-phone";
import { renderSmsTemplate } from "@/lib/sms/templates";

describe("Ghana phone validation & telco detection", () => {
  it("detects MTN, Telecel, and AT prefixes", () => {
    expect(detectGhanaTelco("0241234567")?.code).toBe("MTN");
    expect(detectGhanaTelco("0596842918")?.code).toBe("MTN");
    expect(detectGhanaTelco("0201234567")?.code).toBe("TEL");
    expect(detectGhanaTelco("0509998887")?.code).toBe("TEL");
    expect(detectGhanaTelco("0271234567")?.code).toBe("AT");
    expect(detectGhanaTelco("0561234567")?.code).toBe("AT");
  });

  it("rejects invalid prefixes, non-0 starts, and wrong lengths", () => {
    expect(validateGhanaPhone("0991234567").valid).toBe(false);
    expect(validateGhanaPhone("1241234567").valid).toBe(false);
    expect(validateGhanaPhone("02412345").valid).toBe(false);
    expect(validateGhanaPhone("02412345678").valid).toBe(false);
    expect(validateGhanaPhone("0241234567").valid).toBe(true);
    expect(validateGhanaPhone("+233241234567").valid).toBe(true);
  });
});

describe("SMS template placeholder rendering", () => {
  it("substitutes placeholders cleanly", () => {
    const out = renderSmsTemplate(
      "Hi {name}, #{number} in {raffle}!",
      { name: "Kwame", number: 7, raffle: "Mega Draw" }
    );
    expect(out).toBe("Hi Kwame, #7 in Mega Draw!");
  });
});

