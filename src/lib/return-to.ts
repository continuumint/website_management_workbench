/**
 * L1 pure utility — validation for sign-in `returnTo` targets.
 *
 * Deep links survive sign-in only if the target is a same-origin path. An
 * attacker-supplied `returnTo` must never redirect off-site (plan §6).
 * Pure on purpose: it runs in the edge middleware and in server actions and
 * imports nothing from higher layers.
 */

/** Accepts /path, /path?query#fragment. Rejects everything else. */
export function sanitizeReturnTo(
  value: FormDataEntryValue | string | null | undefined,
): string | null {
  if (typeof value !== "string") return null;

  const candidate = value.trim();
  if (candidate.length === 0 || candidate.length > 2048) return null;

  // Control characters (CRLF injection, null bytes) are never legitimate.
  if (/[\u0000-\u001f\u007f]/.test(candidate)) return null;

  // Backslash tricks: some URL parsers fold "\" into "/", so "/\evil.com"
  // could become a protocol-relative redirect.
  if (candidate.includes("\\")) return null;

  // Absolute URLs ("https://evil.com"), schemes ("javascript:", "data:")
  // and anything not rooted at our origin are rejected outright.
  if (!candidate.startsWith("/")) return null;

  // Protocol-relative URLs ("//evil.com", "///evil.com") are other-origin.
  if (candidate.startsWith("//")) return null;

  return candidate;
}
