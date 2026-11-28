"use client";

import React, { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { detectGhanaTelco, validateGhanaPhone } from "@/lib/ghana-phone";
import { cn } from "@/lib/utils";

interface GhanaPhoneInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  /** Optional external validation error (e.g. from react-hook-form). */
  externalError?: string;
}

export const GhanaPhoneInput = React.forwardRef<
  HTMLInputElement,
  GhanaPhoneInputProps
>(
  (
    {
      className,
      externalError,
      value,
      defaultValue,
      onChange,
      onBlur,
      ...props
    },
    ref
  ) => {
    const [internalVal, setInternalVal] = useState<string>(() =>
      String(value ?? defaultValue ?? "")
    );
    const [touched, setTouched] = useState(false);
    const [shaking, setShaking] = useState(false);

    const currentVal = value !== undefined ? String(value) : internalVal;
    const digits = currentVal.replace(/\D/g, "");
    const telco = detectGhanaTelco(currentVal);
    const validation = validateGhanaPhone(currentVal);

    // Show error immediately if prefix is invalid (>= 3 digits) or length > 10,
    // or after blur when incomplete/empty.
    const hasImmediateInvalid =
      (digits.length >= 1 && !digits.startsWith("0") && !digits.startsWith("233")) ||
      (digits.length >= 3 && !telco) ||
      digits.length > 10;

    const showInlineError = Boolean(
      externalError || (hasImmediateInvalid && digits.length > 0) || (touched && !validation.valid)
    );

    const errorMessage = externalError || (showInlineError ? validation.error : null);

    const triggerShake = () => {
      setShaking(false);
      requestAnimationFrame(() => setShaking(true));
    };

    useEffect(() => {
      if (externalError) {
        triggerShake();
      }
    }, [externalError]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const next = e.target.value;
      if (value === undefined) setInternalVal(next);

      const nextDigits = next.replace(/\D/g, "");
      const nextTelco = detectGhanaTelco(next);
      if (
        (nextDigits.length >= 3 && !nextTelco) ||
        nextDigits.length > 10 ||
        (nextDigits.length >= 1 && !nextDigits.startsWith("0") && !nextDigits.startsWith("233"))
      ) {
        triggerShake();
      }

      onChange?.(e);
    };

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      setTouched(true);
      const res = validateGhanaPhone(e.target.value);
      if (e.target.value.trim().length > 0 && !res.valid) {
        triggerShake();
      }
      onBlur?.(e);
    };

    return (
      <div className="space-y-1">
        <div
          className={cn("relative", shaking && "animate-lms-shake")}
          onAnimationEnd={() => setShaking(false)}
        >
          <Input
            ref={ref}
            type="tel"
            inputMode="tel"
            value={value}
            defaultValue={defaultValue}
            onChange={handleChange}
            onBlur={handleBlur}
            className={cn(
              "pr-20",
              showInlineError &&
                "border-[#FF2020] focus:border-[#FF2020] focus:ring-[#FF2020]",
              !showInlineError &&
                validation.valid &&
                "border-[#36B879]/60 focus:border-[#36B879] focus:ring-[#36B879]",
              className
            )}
            {...props}
          />

          {/* Far-right telco / validation tag inside the input */}
          <div className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center">
            {telco ? (
              <span
                className={cn(
                  "inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-bold tracking-wider uppercase",
                  telco.badgeClass
                )}
              >
                {telco.code}
              </span>
            ) : showInlineError ? (
              <span className="inline-flex items-center rounded border border-[#FF2020]/40 bg-[#FF2020]/15 px-1.5 py-0.5 text-[10px] font-bold tracking-wider uppercase text-[#FF2020]">
                ERR
              </span>
            ) : (
              <span className="inline-flex items-center rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase text-[#666666]">
                10 DIGITS
              </span>
            )}
          </div>
        </div>

        {errorMessage && (
          <p className="text-xs text-[#FF2020] leading-snug">{errorMessage}</p>
        )}
      </div>
    );
  }
);
GhanaPhoneInput.displayName = "GhanaPhoneInput";

