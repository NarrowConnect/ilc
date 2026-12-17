import { createRemoteJWKSet, jwtVerify } from 'jose';
import { ApiError } from '../errors.js';

export interface GoogleIdentity {
  sub: string;
  email: string;
  name?: string;
  picture?: string;
}
export type GoogleVerifier = (idToken: string) => Promise<GoogleIdentity>;

/** Valida o ID token do Google (assinatura, emissor, audiência, e-mail verificado). */
export function createGoogleVerifier(clientIds: string[]): GoogleVerifier {
  const jwks = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
  return async (idToken) => {
    try {
      const { payload } = await jwtVerify(idToken, jwks, {
        issuer: ['https://accounts.google.com', 'accounts.google.com'],
        audience: clientIds,
      });
      if (
        typeof payload.sub !== 'string' ||
        typeof payload.email !== 'string' ||
        payload.email_verified !== true
      ) {
        throw new Error('claims');
      }
      return {
        sub: payload.sub,
        email: payload.email.toLowerCase(),
        name: typeof payload.name === 'string' ? payload.name : undefined,
        picture: typeof payload.picture === 'string' ? payload.picture : undefined,
      };
    } catch {
      throw new ApiError(401, 'GOOGLE_TOKEN_INVALID', 'Não foi possível validar o login do Google');
    }
  };
}
