/** Indian mobile: 10 digits starting 6-9. The +91 prefix is fixed and shown separately. */
export const MOBILE_RE = /^[6-9]\d{9}$/;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Keeps the digits, drops a leading 91 or +91, and caps at 10 digits. */
export function mobileDigits(input: string): string {
  const digits = input.replace(/\D/g, "");
  const national = digits.length > 10 && digits.startsWith("91") ? digits.slice(2) : digits;
  return national.slice(0, 10);
}

/** "+91 98110 11223" */
export function formatMobile(digits: string): string {
  const national = mobileDigits(digits);
  return national.length === 10 ? `+91 ${national.slice(0, 5)} ${national.slice(5)}` : national;
}

export function initials(name: string): string {
  return name
    .replace(/\./g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}
