/**
 * Client-side JWT payload decoding — NOT verification. This is UX-only (populating `SessionStore`
 * with the roles/subject already granted by a token the backend issued); the backend is the sole
 * authority that verifies the signature on every request (frontend-architecture.md §3: "Guards
 * are UX only ... the SPA is untrusted code and hides, never protects"). Claims are limited to
 * `sub`, `roles`, `iat`, `exp`, `jti` — no PII (security-architecture.md §6b) — so no email is
 * ever available from the token itself.
 */
export interface DecodedAccessToken {
  readonly sub: string;
  readonly roles: readonly string[];
  readonly iat: number;
  readonly exp: number;
  readonly jti: string;
}

function isDecodedAccessToken(value: unknown): value is DecodedAccessToken {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate['sub'] === 'string' &&
    Array.isArray(candidate['roles']) &&
    candidate['roles'].every((role) => typeof role === 'string') &&
    typeof candidate['exp'] === 'number'
  );
}

/** Returns `null` on any malformed/unparseable token rather than throwing. */
export function decodeAccessToken(token: string): DecodedAccessToken | null {
  const payloadSegment = token.split('.')[1];
  if (!payloadSegment) {
    return null;
  }
  try {
    const base64 = payloadSegment.replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(base64);
    const decoded: unknown = JSON.parse(json);
    return isDecodedAccessToken(decoded) ? decoded : null;
  } catch {
    return null;
  }
}
