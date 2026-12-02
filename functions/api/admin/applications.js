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