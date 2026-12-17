/**
 * Teste de fumaça das integrações. Rode no servidor (ou local com as variáveis preenchidas):
 *   pnpm --filter @nd/api smoke -- --phone 5511999990000 --email voce@exemplo.com
 * Cada integração sem variáveis definidas é pulada.
 */
import { optionalEnv, r2Env, resendEnv, wahaEnv } from '@nd/shared';
import sharp from 'sharp';
import { createR2 } from '../integrations/r2.js';
import { createMailer } from '../integrations/resend.js';
import { createWaha } from '../integrations/waha.js';

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const phone = arg('phone');
const email = arg('email');
let failed = 0;

async function step(name: string, fn: () => Promise<string>) {
  try {
    console.log(`✔ ${name}: ${await fn()}`);
  } catch (e) {
    failed++;
    console.error(`✘ ${name}: ${(e as Error).message}`);
  }
}

const r2 = optionalEnv(r2Env);
if (r2) {
  await step('R2 upload WebP', async () => {
    const png = await sharp({ create: { width: 64, height: 64, channels: 3, background: '#D4AF37' } })
      .png()
      .toBuffer();
    const out = await createR2(r2).putImage('smoke', png);
    return `${out.key} (${out.width}x${out.height})`;
  });
} else console.log('- R2: sem variáveis, pulado');

const waha = optionalEnv(wahaEnv);
if (waha) {
  const client = createWaha(waha);
  await step('WAHA sessão', () => client.sessionStatus());
  if (phone)
    await step(
      'WAHA mensagem',
      async () => (
        await client.sendText(phone, 'Nação Digital: teste de envio. Código 000000.'),
        `enviado para ${phone}`
      ),
    );
} else console.log('- WAHA: sem variáveis, pulado');

const mail = optionalEnv(resendEnv);
if (mail && email) {
  await step('Resend e-mail', () =>
    createMailer(mail).send({
      to: email,
      subject: 'Nação Digital — teste',
      html: '<p>Teste de envio da Nação Digital.</p>',
    }),
  );
} else console.log('- Resend: sem variáveis ou sem --email, pulado');

process.exit(failed ? 1 : 0);
