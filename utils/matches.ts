/**
 * Local development hosts Localform is allowed to run on.
 * Match patterns without a port match every port.
 */
export const LOCAL_MATCHES = [
  'http://localhost/*',
  'https://localhost/*',
  'http://127.0.0.1/*',
  'https://127.0.0.1/*',
  'http://0.0.0.0/*',
  'http://*.localhost/*',
  'https://*.localhost/*',
];

export function isLocalUrl(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    const h = u.hostname;
    return (
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h === '0.0.0.0' ||
      h === '[::1]' ||
      h.endsWith('.localhost')
    );
  } catch {
    return false;
  }
}
