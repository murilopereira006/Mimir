/**
 * Which server addresses are accepted (ADR 0008). HTTPS anywhere. Plain HTTP only when the address
 * itself shows it cannot leave the local network: this machine, or an IP of a private range. A name is
 * never enough, because it can resolve to anywhere.
 */

const isLoopback = (host: string): boolean => host === 'localhost' || host === '[::1]' || /^127(\.\d+){3}$/.test(host);

/** `host` as a parsed URL gives it: IPv4 in dotted form, IPv6 in brackets. */
function isPrivateIp(host: string): boolean {
  const v4 = /^(\d+)\.(\d+)\.\d+\.\d+$/.exec(host);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254);
  }
  // Unique local IPv6, fc00::/7.
  return /^\[f[cd][0-9a-f]{2}:/.test(host);
}

/** "mimir.home:8443" becomes "https://mimir.home:8443"; null for what is not accepted. */
export function normalizeAddress(input: string): string | null {
  const text = input.trim();
  if (!text) return null;
  try {
    const url = new URL(/^[a-z]+:\/\//i.test(text) ? text : `https://${text}`);
    const plain = url.protocol === 'http:' && (isLoopback(url.hostname) || isPrivateIp(url.hostname));
    if (url.protocol !== 'https:' && !plain) return null;
    // A password in the address would be kept and shown with it.
    if (url.username || url.password) return null;
    return `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
  } catch {
    return null;
  }
}

/** True when what is sent to this address crosses a network without encryption. */
export function isUnencrypted(address: string): boolean {
  const url = normalizeAddress(address);
  return url?.startsWith('http://') === true && !isLoopback(new URL(url).hostname);
}

/** Addresses for which Android 17 asks the user for access to the local network. */
export function isLocalNetwork(address: string): boolean {
  const url = normalizeAddress(address);
  if (!url) return false;
  const host = new URL(url).hostname;
  return (
    isPrivateIp(host) ||
    /\.(local|lan|home\.arpa)$/.test(host) ||
    !(host.includes('.') || isLoopback(host) || host.startsWith('['))
  );
}
