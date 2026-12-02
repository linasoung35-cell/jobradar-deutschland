import { json, signedCookie, cookie } from '../../_shared.js';

export async function onRequestPost({ request, env }) {
  const missing = ['ADMIN_PASSWORD', 'SESSION_SECRET'].filter((name) => !env[name]);
  if (missing.length) {
    return json({ error: 'Cloudflare stellt diese Variable(n) der Funktion nicht bereit: ' + missing.join(', ') + '. Bitte in der Production-Umgebung unter Variables and secrets eintragen.' }, 503);
  }
  const body = await request.json().catch(() => ({}));
  if (typeof body.password !== 'string' || body.password !== env.ADMIN_PASSWORD) {
    return json({ error: 'Das Passwort ist nicht korrekt.' }, 401);
  }
  const token = await signedCookie(env, { exp: Date.now() + 8 * 60 * 60 * 1000 });
  return json({ ok: true }, 200, { 'set-cookie': cookie(token) });
}
