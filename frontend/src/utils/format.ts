/**
 * UI display helpers for PFE CONNECT.
 * Keeps database pseudonym markers out of visual tables/cards while preserving clean academic presentation.
 */
export function cleanDisplayName(name: string | null | undefined): string {
  if (!name) return '';
  return name.replace(/\s*\[Fictif\]/gi, '').trim();
}
