import { describe, expect, it } from 'vitest';
import { resumeStep } from './push-resume';

const s = { support: 'ok' as const, here: false, off: false, wanted: true, granted: true };

describe('avisos ao abrir o app', () => {
  it('volta sozinho quando o aparelho esqueceu e a permissão continua', () => {
    expect(resumeStep(s)).toBe('registrar');
    expect(resumeStep({ ...s, here: true, wanted: false })).toBe('registrar');
  });
  it('sem a permissão, lembra a pessoa em vez de fingir que está ligado', () => {
    expect(resumeStep({ ...s, granted: false })).toBe('lembrar');
    expect(resumeStep({ ...s, here: true, granted: false })).toBe('lembrar');
  });
  it('respeita quem desligou, quem nunca ligou e quem bloqueou', () => {
    expect(resumeStep({ ...s, off: true })).toBe('nada');
    expect(resumeStep({ ...s, wanted: false })).toBe('nada');
    expect(resumeStep({ ...s, here: true, support: 'bloqueado', granted: false })).toBe('nada');
  });
});
