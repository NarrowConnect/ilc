import { describe, expect, it } from 'vitest';
import { installOffer, versionCodeOf, type InstallState } from './install';

const base: InstallState = {
  native: false,
  standalone: false,
  relatedInstalled: false,
  relatedOutdated: false,
  markedInstalled: false,
  snoozed: false,
  updateSnoozed: false,
  platform: 'android',
  hasApk: true,
  hasPwaPrompt: false,
};

describe('pergunta de instalação', () => {
  it('não pergunta a quem já tem o app (APK ou PWA)', () => {
    expect(installOffer({ ...base, native: true })).toBeNull();
    expect(installOffer({ ...base, standalone: true })).toBeNull();
    expect(installOffer({ ...base, relatedInstalled: true })).toBeNull();
    expect(installOffer({ ...base, markedInstalled: true })).toBeNull();
  });

  it('respeita o "Agora não"', () => {
    expect(installOffer({ ...base, snoozed: true })).toBeNull();
  });

  it('site aberto com um APK antigo instalado: oferece atualizar', () => {
    const old = { ...base, relatedInstalled: true, relatedOutdated: true, markedInstalled: true };
    expect(installOffer(old)).toBe('update');
    expect(installOffer({ ...old, snoozed: true })).toBe('update');
    expect(installOffer({ ...old, updateSnoozed: true })).toBeNull();
    expect(installOffer({ ...old, native: true })).toBeNull();
    expect(versionCodeOf('2.1.4')).toBe(20104);
    expect(versionCodeOf('')).toBeNull();
  });

  it('Android: oferece APK ou PWA; sem nenhum dos dois, não pergunta', () => {
    expect(installOffer(base)).toBe('android');
    expect(installOffer({ ...base, hasApk: false, hasPwaPrompt: true })).toBe('android');
    expect(installOffer({ ...base, hasApk: false })).toBeNull();
  });

  it('iPhone: sempre explica a Tela de Início; computador só com PWA disponível', () => {
    expect(installOffer({ ...base, platform: 'ios', hasApk: false })).toBe('ios');
    expect(installOffer({ ...base, platform: 'desktop' })).toBeNull();
    expect(installOffer({ ...base, platform: 'desktop', hasPwaPrompt: true })).toBe('desktop');
  });
});
