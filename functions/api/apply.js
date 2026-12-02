import {json} from '../_shared.js';

export async function onRequestPost({request,env}) {
  const data = await request.json().catch(()=>null);
  if (!data) return json({error:'Ungültige Anfrage.'},400);
  if (typeof data.website === 'string' && data.website.trim()) return json({ok:true});
  const required = ['applicant_name','applicant_email','message'];
  for (const field of required) {
    if (typeof data[field] !== 'string' || !data[field].trim()) return json({error:'Bitte fülle alle Pflichtfelder aus.'},400);
  }
  if (data.privacy_consent !== 'yes') return json({error:'Bitte bestätige die Datenschutzhinweise.'},400);
  const email = data.applicant_email.trim();
  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) return json({error:'Bitte gib eine gültige E-Mail-Adresse ein.'},400);
  const jobId = data.job_id ? Number(data.job_id) : null;
  if (data.job_id && (!Number.isInteger(jobId) || jobId < 1)) return json({error:'Ungültige Stellenanzeige.'},400);
  if (jobId) {
    const job = await env.DB.prepare("SELECT id FROM jobs WHERE id=? AND status='approved'").bind(jobId).first();
    if (!job) return json({error:'Diese Stellenanzeige ist nicht mehr verfügbar.'},404);
  }
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    job_id INTEGER,
    applicant_name TEXT NOT NULL,
    applicant_email TEXT NOT NULL,
    phone TEXT,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`).run();
  await env.DB.prepare('INSERT INTO applications (job_id,applicant_name,applicant_email,phone,message) VALUES (?,?,?,?,?)')
    .bind(jobId,data.applicant_name.trim().slice(0,160),email.slice(0,254),(data.phone||'').trim().slice(0,40),data.message.trim().slice(0,5000)).run();
  return json({ok:true});
}
