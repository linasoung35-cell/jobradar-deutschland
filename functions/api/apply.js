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
  let jobTitle = 'Allgemeine Bewerbung';
  if (jobId) {
    const job = await env.DB.prepare("SELECT id,title FROM jobs WHERE id=? AND status='approved'").bind(jobId).first();
    if (!job) return json({error:'Diese Stellenanzeige ist nicht mehr verfügbar.'},404);
    jobTitle = job.title;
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
  const applicantName = data.applicant_name.trim().slice(0,160);
  const phone = (data.phone||'').trim().slice(0,40);
  const applicantMessage = data.message.trim().slice(0,5000);
  await env.DB.prepare('INSERT INTO applications (job_id,applicant_name,applicant_email,phone,message) VALUES (?,?,?,?,?)')
    .bind(jobId,applicantName,email.slice(0,254),phone,applicantMessage).run();

  let emailSent = false;
  if (env.EMAILJS_SERVICE_ID && env.EMAILJS_TEMPLATE_ID && env.EMAILJS_PUBLIC_KEY) {
    try {
      const emailResponse = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({
          service_id: env.EMAILJS_SERVICE_ID,
          template_id: env.EMAILJS_TEMPLATE_ID,
          user_id: env.EMAILJS_PUBLIC_KEY,
          ...(env.EMAILJS_PRIVATE_KEY ? {accessToken:env.EMAILJS_PRIVATE_KEY} : {}),
          template_params: {
            to_email: 'Lina.soung35@gmail.com',
            applicant_name: applicantName,
            applicant_email: email,
            applicant_phone: phone || 'Nicht angegeben',
            application_message: applicantMessage,
            job_title: jobTitle,
            job_id: jobId || 'Keine Stellen-ID'
          }
        })
      });
      emailSent = emailResponse.ok;
    } catch (error) {
      emailSent = false;
    }
  }
  return json({ok:true,email_sent:emailSent,email_configured:Boolean(env.EMAILJS_SERVICE_ID && env.EMAILJS_TEMPLATE_ID && env.EMAILJS_PUBLIC_KEY)});
}
