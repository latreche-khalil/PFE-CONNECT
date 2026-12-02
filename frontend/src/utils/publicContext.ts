/**
 * Lightweight sessionStorage bridge carrying a guest student's public matching profile
 * and selected topic seamlessly across /matching, /catalog -> /register or /login -> /student.
 */

export interface PublicGuestContext {
  academicDomain?: string;
  academicLevel?: string;
  skills?: string[];
  researchInterests?: string[];
  pendingTopicCode?: string;
  pendingTopicTitle?: string;
}

const STORAGE_KEY = 'pfe_public_guest_context_v1';

export function readPublicContext(): PublicGuestContext {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as PublicGuestContext) : {};
  } catch {
    return {};
  }
}

export function mergePublicContext(patch: Partial<PublicGuestContext>): PublicGuestContext {
  const next: PublicGuestContext = { ...readPublicContext(), ...patch };
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private-mode errors
  }
  return next;
}

export function clearPendingPublicTopic(): void {
  const current = readPublicContext();
  delete current.pendingTopicCode;
  delete current.pendingTopicTitle;
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage errors
  }
}

export function clearPublicContext(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function buildTopicAuthQuery(topicCode?: string | null): string {
  const cleaned = (topicCode || '').trim();
  return cleaned ? `?topic=${encodeURIComponent(cleaned)}` : '';
}
