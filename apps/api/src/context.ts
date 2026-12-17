import type { ActivityRegistry } from '@nd/core';
import type { Db } from '@nd/db';
import type { GoogleVerifier } from './auth/google.js';
import type { Messenger } from './auth/messenger.js';
import type { OtpService } from './auth/otp.js';
import type { TokenService } from './auth/tokens.js';
import type { R2 } from './integrations/r2.js';

/** Dependências do domínio, injetadas no app (os testes usam versões falsas das integrações). */
export interface DomainContext {
  db: Db;
  tokens: TokenService;
  otp: OtpService;
  messenger: Messenger;
  google: GoogleVerifier | null;
  googleClientId: string | null;
  adminEmails: string[];
  tz: string;
  secureCookies: boolean;
  r2: R2 | null;
  /** Catálogo de atividades (mini jogos do Mundo). Vazio até os mini jogos existirem. */
  activities: ActivityRegistry;
  /** Limite por minuto, por IP, nas rotas de login e código (padrão 10). */
  authRateLimitPerMinute?: number;
}

export interface AuthUser {
  id: string;
  email: string;
  roles: string[];
  onboarded: boolean;
}

declare module 'fastify' {
  interface FastifyRequest {
    user?: AuthUser;
  }
}
