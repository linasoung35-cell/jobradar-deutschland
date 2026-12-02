export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });

export const html = (body, status = 200) =>
  new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' } });

const base64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

export async function signedCookie(env, payload) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.SESSION_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const data = base64url(new TextEncoder().encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return data + '.' + base64url(signature);
}

export async function isAdmin(request, env) {
  try {
    if (!env.SESSION_SECRET) return false;
    const raw = request.headers.get('Cookie') || '';
    const token = raw.split(';').map(part => part.trim()).find(part => part.startsWith('jr_admin='))?.slice(9);
    if (!token) return false;
    const [data, signature] = token.split('.');
    if (!data || !signature) return false;
    const decode = value => Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - value.length % 4) % 4)), c => c.charCodeAt(0));
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.SESSION_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    if (!await crypto.subtle.verify('HMAC', key, decode(signature), new TextEncoder().encode(data))) return false;
    const payload = JSON.parse(new TextDecoder().decode(decode(data)));
    return Number(payload.exp) > Date.now();
  } catch { return false; }
}

export const cookie = (value, maxAge = 28800) =>
  'jr_admin=' + value + '; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=' + maxAge;

export const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
