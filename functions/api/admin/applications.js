import {json,isAdmin} from '../../_shared.js';
export async function onRequestGet({request,env}) {
  if (!await isAdmin(request,env)) return json({error:'Nicht angemeldet.'},401);
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    job_id INTEGER,
    applicant_name TEXT NOT NULL,
    applicant_email TEXT NOT NULL,
    phone TEXT,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`).run();
  const {results=[]}=await env.DB.prepare("SELECT a.id,a.job_id,a.applicant_name,a.applicant_email,a.phone,a.message,a.created_at,j.title AS job_title FROM applications a LEFT JOIN jobs j ON j.id=a.job_id ORDER BY a.created_at DESC LIMIT 200").all();
  return json({applications:results});
}

export async function onRequestDelete({request,env}) {
  if (!await isAdmin(request,env)) return json({error:'Nicht angemeldet.'},401);
  const url = new URL(request.url);
  const id = Number(url.searchParams.get('id'));
  if (!Number.isInteger(id) || id < 1) return json({error:'Ungültige Bewerbungs-ID.'},400);
  const result = await env.DB.prepare('DELETE FROM applications WHERE id=?').bind(id).run();
  if (!result.meta?.changes) return json({error:'Bewerbung nicht gefunden.'},404);
  return json({ok:true});
}
