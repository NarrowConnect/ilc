import { api } from './api';

/**
 * Muda um parâmetro da Configuração (só admin). O servidor recusa mudança sem motivo, que vai para a
 * auditoria: botão que liga ou desliga algo manda o que fez, e a tela de Configuração, o que a pessoa escreveu.
 */
export const saveSetting = (key: string, value: unknown, reason: string) =>
  api(`/admin/settings/${encodeURIComponent(key)}`, { method: 'PATCH', body: { value, reason } });
