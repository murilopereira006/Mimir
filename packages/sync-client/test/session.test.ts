import { describe, expect, it } from 'vitest';
import { ApiClient, type TokenStore } from '../src/http.ts';

const tokens: TokenStore = { web: false, get: async () => 'refresh', set: async () => {} };

/** A server at `base` that says it is `serverId`; records what reached it. */
function client(base: string, serverId: string, expected: string | null) {
  const sent: string[] = [];
  const api = new ApiClient(
    base,
    tokens,
    async (url, init) => {
      sent.push(`${new URL(url).pathname} ${typeof init?.body === 'string' ? init.body : ''}`.trim());
      const body = url.endsWith('/v1/server')
        ? { name: 'mimir', protocol: 1, serverId }
        : url.endsWith('/v1/auth/refresh')
          ? { accessToken: 'access' }
          : [];
      return new Response(JSON.stringify(body));
    },
    expected,
  );
  return { api, sent };
}

describe('a session over plain HTTP', () => {
  it('is not sent to a different server at the same address', async () => {
    const { api, sent } = client('http://192.168.0.10', 'stranger', 'home');
    await expect(api.devices()).rejects.toMatchObject({ code: 'other-server' });
    expect(sent).toEqual(['/v1/server']);
  });

  it('goes to the server it came from, checked again after the network changes', async () => {
    const { api, sent } = client('http://192.168.0.10', 'home', 'home');
    await api.devices();
    api.forgetAccess();
    await api.devices();
    expect(sent.filter((s) => s === '/v1/server')).toHaveLength(2);
  });

  it('needs no check over HTTPS', async () => {
    const { api, sent } = client('https://mimir.casa', 'home', 'home');
    await api.devices();
    expect(sent).not.toContain('/v1/server');
  });
});
