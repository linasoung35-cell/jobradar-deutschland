import {json,isAdmin} from '../../_shared.js';
import {notifyIndexNow} from '../../_lib/indexnow.js';

const SITE = 'https://jobradar-deutschland.pages.dev';

export async function onRequestPost({request,env}) {
  if (!await isAdmin(request,env)) return json({error:'Nicht angemeldet.'},401);
  const b = await request.json().catch(()=>({}));
  if (!Number.isInteger(b.id) || !['approve','reject','delete'].includes(b.action)) {
    return json({error:'Ungültige Aktion.'},400);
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