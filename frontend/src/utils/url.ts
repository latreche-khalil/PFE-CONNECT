/**
 * Returns a sanitized external URL only when using a safe protocol (http/https or relative /api/v1/).
 * Blocks javascript:, data:, vbscript:, and other unsafe schemes to prevent stored XSS.
 */
export function safeExternalHref(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('https://') || lower.startsWith('http://') || lower.startsWith('/api/v1/')) {
    return trimmed;
  }
  return null;
}
