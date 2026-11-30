import {json} from '../../_shared.js';

export async function onRequestPost({request, env}) {
  const data = await request.json();
  const required = ['title','company','location','employment_type','description','contact_email'];
  for (const field of required) {
    if (!data[field] || typeof data[field] !== 'string' || !data[field].trim()) {
      return json({error: 'Missing or empty field: ' + field}, 400);
    }
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(data.contact_email)) {
    return json({error: 'Invalid contact_email'}, 400);
  }
  const title = data.title.trim();
  const company = data.company.trim();
  const location = data.location.trim();
  const employment_type = data.employment_type.trim();
  const description = data.description.trim();
  const contact_email = data.contact_email.trim();
  const category = data.category || '';
  const apply_url = data.apply_url || '';
  await env.DB.prepare(
    'INSERT INTO jobs (title,company,location,employment_type,category,description,apply_url,contact_email,status) VALUES (?,?,?,?,?,?,?,?,?)'
  ).bind(title, company, location, employment_type, category, description, apply_url, contact_email, 'pending').run();
  return json({ok: true});
}
