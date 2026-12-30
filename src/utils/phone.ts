import type { ChangeEvent } from 'react';
import { z } from 'zod';

/** Strictly matches exactly 10 numeric digits. */
export const PHONE_10_DIGIT_REGEX = /^\d{10}$/;

/** Strips non-digit characters and caps input at 10 digits. */
export function sanitizePhoneDigits(value: string): string {
  return value.replace(/\D/g, '').slice(0, 10);
}

/**
 * Normalizes a previously stored phone string (e.g. "+91 9876543210")
 * into at most 10 digits when hydrating existing records into forms.
 */
export function normalizeStoredPhone(value: string | null | undefined): string {
  const digits = (value ?? '').replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91') && digits.length <= 12) {
    return digits.slice(-10);
  }
  return digits.slice(0, 10);
}

/** Input onChange helper for React Hook Form `register(..., { onChange: handlePhoneInputChange })`. */
export function handlePhoneInputChange(e: ChangeEvent<HTMLInputElement>): void {
  e.target.value = sanitizePhoneDigits(e.target.value);
}

/** Shared Zod schema enforcing exactly 10 numeric digits. */
export const phoneNumberSchema = z
  .string()
  .trim()
  .regex(PHONE_10_DIGIT_REGEX, 'Please enter a valid 10-digit phone number.');
