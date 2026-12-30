import { describe, expect, it } from 'vitest';
import { isLocalNetwork, isUnencrypted, normalizeAddress } from '../src/address.ts';

describe('server address', () => {
  it('accepts HTTPS anywhere and assumes it', () => {
    expect(normalizeAddress(' mimir.casa:8443/ ')).toBe('https://mimir.casa:8443');
    expect(normalizeAddress('8.8.8.8')).toBe('https://8.8.8.8');
    expect(normalizeAddress('não é endereço')).toBeNull();
  });

  it.each([
    'http://10.0.40.17',
    'http://172.16.0.1:3000',
    'http://172.31.255.255',
    'http://192.168.0.10:3000',
    'http://169.254.1.1',
    'http://[fd12:3456::1]:3000',
  ])('accepts plain HTTP on the local network, marked as unencrypted: %s', (address) => {
    expect(normalizeAddress(address)).toBe(address);
    expect(isUnencrypted(address)).toBe(true);
  });

  it.each([
    'http://8.8.8.8',
    'http://172.32.0.1',
    'http://172.15.0.1',
    'http://192.169.0.1',
    'http://100.64.0.1',
    'http://11.0.0.1',
    'http://[2001:db8::1]',
    'http://[::ffff:8.8.8.8]',
    // Names can resolve to anywhere, also the ones that look local.
    'http://mimir.casa',
    'http://mimir.local',
    'http://servidor',
    'http://10.0.0.1.example.com',
    'http://192.168.0.1.nip.io',
    'http://10.0.0.1@example.com',
    'http://ana:senha@10.0.0.1',
    // A public address written in another base is still public.
    'http://0x08080808',
    'ftp://10.0.0.1',
  ])('refuses %s', (address) => {
    expect(normalizeAddress(address)).toBeNull();
  });

  it('treats this machine as needing no warning', () => {
    expect(normalizeAddress('http://127.0.0.1:3000')).toBe('http://127.0.0.1:3000');
    expect(isUnencrypted('http://127.0.0.1:3000')).toBe(false);
    expect(isUnencrypted('https://192.168.0.10')).toBe(false);
  });

  it('knows which addresses are on the local network', () => {
    expect(['192.168.0.10', 'mimir.local', 'servidor:3000'].map(isLocalNetwork)).toEqual([true, true, true]);
    expect(['mimir.casa.exemplo.com', 'localhost', '8.8.8.8'].map(isLocalNetwork)).toEqual([false, false, false]);
  });
});
