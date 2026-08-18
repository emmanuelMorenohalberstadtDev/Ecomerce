/**
 * Test-only helper for building syntactically-valid JWT access tokens (header.payload.signature)
 * whose payload matches `DecodedAccessToken`'s shape. Not a `.spec.ts` file — imported as a
 * dependency by spec files across `core/auth` and any component that consumes `SessionStore`.
 */
function base64UrlEncode(input: string): string {
  return btoa(input).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export interface FakeTokenPayload {
  readonly sub?: string;
  readonly roles?: readonly string[];
  readonly iat?: number;
  readonly exp?: number;
  readonly jti?: string;
  readonly [key: string]: unknown;
}

/** A well-formed token whose payload decodes successfully. */
export function makeAccessToken(overrides: FakeTokenPayload = {}): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'none', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: 'user-123',
      roles: ['CUSTOMER'],
      iat: 1_700_000_000,
      exp: 9_999_999_999,
      jti: 'jti-123',
      ...overrides,
    }),
  );
  return `${header}.${payload}.fake-signature`;
}

/** A token whose payload segment is valid base64 but not valid JSON. */
export function makeTokenWithInvalidJsonPayload(): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'none', typ: 'JWT' }));
  const payload = base64UrlEncode('not-json-{{{');
  return `${header}.${payload}.fake-signature`;
}

/** A token missing the payload segment entirely (no `.` separator producing one). */
export function makeTokenWithoutDot(): string {
  return 'not-a-jwt-at-all';
}
