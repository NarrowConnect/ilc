import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (name: string) => readFileSync(new URL(`../../../${name}`, import.meta.url), 'utf8');

/** Estágios de um Dockerfile, por nome, sem comentários de cabeçalho. */
function stages(text: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const part of text.split(/^(?=FROM )/m)) {
    const m = /^FROM \S+ AS (\w+)/.exec(part);
    if (m) out.set(m[1]!, part.trim());
  }
  return out;
}

describe('Dockerfiles por serviço (Easypanel)', () => {
  const main = stages(read('Dockerfile'));

  it.each(['api', 'worker', 'rooms'])(
    'Dockerfile.%s tem os mesmos estágios base, build e %s do Dockerfile',
    (svc) => {
      const own = stages(read(`Dockerfile.${svc}`));
      expect([...own.keys()]).toEqual(['base', 'build', svc]);
      for (const [name, body] of own) expect(body, name).toBe(main.get(name));
    },
  );

  it('o último estágio do Dockerfile é o web (o que o Easypanel constrói sem alvo)', () => {
    expect([...main.keys()].at(-1)).toBe('web');
  });
});
