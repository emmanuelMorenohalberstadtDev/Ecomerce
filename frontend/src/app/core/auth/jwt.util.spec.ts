import { decodeAccessToken } from './jwt.util';
import { makeAccessToken, makeTokenWithInvalidJsonPayload, makeTokenWithoutDot } from '../../testing/fake-jwt';

function base64UrlEncode(input: string): string {
  return btoa(input).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

describe('decodeAccessToken', () => {
  it('returns null when the token has no "." separator (no payload segment)', () => {
    expect(decodeAccessToken(makeTokenWithoutDot())).toBeNull();
  });

  it('returns null when the payload segment is valid base64 but invalid JSON', () => {
    expect(decodeAccessToken(makeTokenWithInvalidJsonPayload())).toBeNull();
  });

  it('returns null when the payload JSON is missing "sub"', () => {
    const header = base64UrlEncode(JSON.stringify({ alg: 'none' }));
    const payload = base64UrlEncode(JSON.stringify({ roles: ['CUSTOMER'], exp: 123 }));
    expect(decodeAccessToken(`${header}.${payload}.sig`)).toBeNull();
  });

  it('returns null when the payload JSON is missing "roles"', () => {
    const header = base64UrlEncode(JSON.stringify({ alg: 'none' }));
    const payload = base64UrlEncode(JSON.stringify({ sub: 'user-1', exp: 123 }));
    expect(decodeAccessToken(`${header}.${payload}.sig`)).toBeNull();
  });

  it('returns null when the payload JSON is missing "exp"', () => {
    const header = base64UrlEncode(JSON.stringify({ alg: 'none' }));
    const payload = base64UrlEncode(JSON.stringify({ sub: 'user-1', roles: ['CUSTOMER'] }));
    expect(decodeAccessToken(`${header}.${payload}.sig`)).toBeNull();
  });

  it('returns null when "roles" is present but not all elements are strings', () => {
    const token = makeAccessToken({ roles: ['CUSTOMER', 42] as unknown as string[] });
    expect(decodeAccessToken(token)).toBeNull();
  });

  it('returns null when "roles" is not an array', () => {
    const token = makeAccessToken({ roles: 'CUSTOMER' as unknown as string[] });
    expect(decodeAccessToken(token)).toBeNull();
  });

  it('decodes a well-formed token correctly', () => {
    const token = makeAccessToken({ sub: 'user-42', roles: ['CUSTOMER', 'ADMIN'], exp: 12345, jti: 'j-1' });
    const decoded = decodeAccessToken(token);
    expect(decoded).toEqual({
      sub: 'user-42',
      roles: ['CUSTOMER', 'ADMIN'],
      iat: 1_700_000_000,
      exp: 12345,
      jti: 'j-1',
    });
  });

  it('correctly replaces base64url "-" and "_" characters before decoding', () => {
    // Find an ASCII payload whose *standard* base64 encoding contains "+" or "/" so this test
    // actually exercises the url-safe substitution step, not a coincidentally-safe encoding.
    const header = base64UrlEncode(JSON.stringify({ alg: 'none' }));
    let standardBase64 = '';
    for (let i = 0; i < 500; i++) {
      // Varied (not periodic) printable-ASCII filler so the underlying byte pattern isn't stuck
      // avoiding the base64 "+"/"/" symbols by coincidence of repetition.
      const filler = Array.from({ length: 40 }, (_, k) =>
        String.fromCharCode(33 + ((i * 31 + k * 17 + i * k) % 94)),
      ).join('');
      const json = JSON.stringify({ sub: 'user-1', roles: ['CUSTOMER'], exp: 1, filler });
      standardBase64 = btoa(json);
      if (standardBase64.includes('+') || standardBase64.includes('/')) {
        break;
      }
    }
    expect(standardBase64.includes('+') || standardBase64.includes('/')).toBeTrue();

    const base64url = standardBase64.replace(/\+/g, '-').replace(/\//g, '_');
    const decoded = decodeAccessToken(`${header}.${base64url}.sig`);
    expect(decoded?.sub).toBe('user-1');
    expect(decoded?.roles).toEqual(['CUSTOMER']);
  });
});
