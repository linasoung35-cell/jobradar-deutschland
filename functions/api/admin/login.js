import { json, signedCookie, cookie } from '../../_shared.js';

export async function onRequestPost({ request, env }) {
  if (!env.ADMIN_PASSWORD || !env.SESSION_SECRET) {
    return json({ error: 'Admin-Zugang ist nicht eingerichtet.' }, 503);
  }
  const body = await request.json().catch(() => ({}));
  if (typeof body.password !== 'string' || body.password !== env.ADMIN_PASSWORD) {
    return json({ error: 'Das Passwort ist nicht korrekt.' }, 401);
  }
  const token = await signedCookie(env, { exp: Date.now() + 8 * 60 * 60 * 1000 });
  return json({ ok: true }, 200, { 'set-cookie': cookie(token) });
}
