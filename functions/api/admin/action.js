import {json,isAdmin} from '../../_shared.js';
import {notifyIndexNow} from '../../_lib/indexnow.js';

const SITE = 'https://jobradar-deutschland.pages.dev';

export async function onRequestPost({request,env}) {
  if (!await isAdmin(request,env)) return json({error:'Nicht angemeldet.'},401);
  const b = await request.json().catch(()=>({}));
  if (!Number.isInteger(b.id) || !['approve','reject','delete','edit','refresh'].includes(b.action)) {
    return json({error:'Ungültige Aktion.'},400);
  }

  if (b.action === 'refresh') {
    const result = await env.DB.prepare("UPDATE jobs SET published_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='approved'").bind(b.id).run();
    if (!result.meta?.changes) return json({error:'Freigegebene Anzeige nicht gefunden.'},404);
    await notifyIndexNow(SITE + '/stellenangebot/' + b.id, env);
    return json({ok:true});
  }

  if (b.action === 'edit') {
    const fields = ['title','company','location','employment_type','category','description','apply_url','contact_email'];
    for (const field of ['title','company','location','employment_type','description','contact_email']) {
      if (typeof b[field] !== 'string' || !b[field].trim()) return json({error:'Bitte fülle alle Pflichtfelder aus.'},400);
    }
    const email = b.contact_email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({error:'Bitte gib eine gültige Kontakt-E-Mail ein.'},400);
    const applyUrl = typeof b.apply_url === 'string' ? b.apply_url.trim() : '';
    if (applyUrl) {
      try { const u = new URL(applyUrl); if (!['http:','https:'].includes(u.protocol)) throw new Error(); }
      catch { return json({error:'Der Bewerbungslink muss eine gültige http- oder https-Adresse sein.'},400); }
    }
    const values = fields.map(field => typeof b[field] === 'string' ? b[field].trim() : '');
    const result = await env.DB.prepare(
      'UPDATE jobs SET title=?,company=?,location=?,employment_type=?,category=?,description=?,apply_url=?,contact_email=?,updated_at=CURRENT_TIMESTAMP WHERE id=?'
    ).bind(...values,b.id).run();
    if (!result.meta?.changes) return json({error:'Anzeige nicht gefunden.'},404);
    const current = await env.DB.prepare('SELECT status FROM jobs WHERE id=?').bind(b.id).first();
    if (current?.status === 'approved') await notifyIndexNow(SITE + '/stellenangebot/' + b.id, env);
    return json({ok:true});
  }

  if (b.action === 'delete') {
    const before = await env.DB.prepare('SELECT status FROM jobs WHERE id=?').bind(b.id).first();
    const result = await env.DB.prepare('DELETE FROM jobs WHERE id=?').bind(b.id).run();
    if (!result.meta?.changes) return json({error:'Anzeige nicht gefunden.'},404);
    if (before?.status === 'approved') await notifyIndexNow(SITE + '/stellenangebot/' + b.id, env, true);
    return json({ok:true});
  }

  const status = b.action === 'approve' ? 'approved' : 'rejected';
  const result = await env.DB.prepare(
    "UPDATE jobs SET status=?,updated_at=CURRENT_TIMESTAMP,published_at=CASE WHEN ?='approved' THEN CURRENT_TIMESTAMP ELSE NULL END WHERE id=? AND status IN ('pending','approved')"
  ).bind(status,status,b.id).run();
  if (!result.meta?.changes) return json({error:'Anzeige nicht gefunden oder nicht änderbar.'},404);
  if (b.action === 'approve') await notifyIndexNow(SITE + '/stellenangebot/' + b.id, env);
  return json({ok:true});
}