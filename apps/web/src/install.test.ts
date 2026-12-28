import { describe, expect, it } from 'vitest';
import { installOffer, iosWay, versionCodeOf, type InstallState } from './install';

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

  it('iPhone: cada navegador ganha o seu caminho', () => {
    const os =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ';
    const end = 'Mobile/15E148 Safari/604.1';
    expect(iosWay(`${os}Version/26.1 ${end}`)).toEqual({ browser: 'safari', dots: true, ipad: false });
    expect(iosWay(`${os}Version/18.5 ${end}`)).toEqual({ browser: 'safari', dots: false, ipad: false });
    expect(iosWay(`${os}CriOS/143.0 ${end}`).browser).toBe('chrome');
    expect(iosWay(`${os}Mobile/15E148 Instagram 400.0.0`).browser).toBe('meta');
    expect(iosWay(`${os}Mobile/15E148 [FBAN/FBIOS;FBAV/500.0]`).browser).toBe('meta');
    expect(iosWay(`${os}FxiOS/145.0 ${end}`).browser).toBe('outro');
    expect(iosWay(`${os}GSA/390.0 ${end}`).browser).toBe('outro');
    expect(iosWay(`${os}Mobile/15E148`).browser).toBe('outro');
    const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) ';
    expect(iosWay(`${mac}Version/26.0 Safari/605.1.15`)).toEqual({
      browser: 'safari',
      dots: false,
      ipad: true,
    });
  });
});
