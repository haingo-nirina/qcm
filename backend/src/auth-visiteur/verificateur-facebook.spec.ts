import { UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { VerificateurFacebook } from './verificateur-facebook.js';

const config = (valeurs: Record<string, string | undefined>) =>
  ({ get: (cle: string) => valeurs[cle] }) as unknown as ConfigService;
const configure = () => new VerificateurFacebook(config({ FACEBOOK_APP_ID: '123', FACEBOOK_APP_SECRET: 'secret' }));

/** Simule l'API Graph : réponse de /debug_token puis de /me. */
function graph(debug: unknown, profil: unknown) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
    const corps = String(url).includes('/debug_token') ? debug : profil;
    return Promise.resolve(new Response(JSON.stringify(corps), { status: 200 }));
  });
}

const JETON = 'jeton-facebook-de-test';

describe('VerificateurFacebook', () => {
  afterEach(() => vi.restoreAllMocks());

  it('renvoie l’identité quand le jeton est valide et émis pour notre application', async () => {
    const appels = graph(
      { data: { is_valid: true, app_id: '123', user_id: '42' } },
      { id: '42', name: 'Rakoto', email: 'Rakoto@Exemple.MG', picture: { data: { url: 'https://p/42.jpg' } } },
    );
    await expect(configure().verifier(JETON)).resolves.toEqual({
      id: '42',
      email: 'rakoto@exemple.mg',
      nom: 'Rakoto',
      photo_url: 'https://p/42.jpg',
    });
    // /me est appelé avec la preuve appsecret_proof
    expect(String(appels.mock.calls[1][0])).toContain('appsecret_proof=');
  });

  it('accepte un compte sans e-mail ni photo (créé avec un numéro de téléphone)', async () => {
    graph(
      { data: { is_valid: true, app_id: '123', user_id: '42' } },
      { id: '42', name: 'Koto', picture: { data: { url: 'https://p/x.jpg', is_silhouette: true } } },
    );
    await expect(configure().verifier(JETON)).resolves.toMatchObject({ email: null, photo_url: null });
  });

  it('refuse un jeton émis pour une autre application', async () => {
    graph({ data: { is_valid: true, app_id: '999', user_id: '42' } }, { id: '42', name: 'X' });
    await expect(configure().verifier(JETON)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('refuse un jeton invalide ou expiré', async () => {
    graph({ data: { is_valid: false, app_id: '123', user_id: '42' } }, { id: '42', name: 'X' });
    await expect(configure().verifier(JETON)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('refuse si le profil lu ne correspond pas au titulaire du jeton', async () => {
    graph({ data: { is_valid: true, app_id: '123', user_id: '42' } }, { id: '43', name: 'X' });
    await expect(configure().verifier(JETON)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('refuse quand Facebook n’est pas configuré, sans appeler Meta', async () => {
    const appels = vi.spyOn(globalThis, 'fetch');
    await expect(new VerificateurFacebook(config({})).verifier(JETON)).rejects.toThrow('pas configurée');
    expect(appels).not.toHaveBeenCalled();
  });
});
