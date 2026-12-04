import {json,isAdmin} from '../../_shared.js';
export async function onRequestGet({request,env}) {
  if (!await isAdmin(request,env)) return json({error:'Nicht angemeldet.'},401);
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS job_page_views (page_key TEXT PRIMARY KEY, views INTEGER NOT NULL DEFAULT 0)").run();
  const {results=[]}=await env.DB.prepare("SELECT j.id,j.title,j.company,j.location,j.employment_type,j.category,j.description,j.apply_url,j.contact_email,j.status,j.created_at,COALESCE(v.views,0) AS views FROM jobs j LEFT JOIN job_page_views v ON v.page_key = 'job:' || j.id WHERE j.status IN ('pending','approved') ORDER BY CASE j.status WHEN 'pending' THEN 0 ELSE 1 END,j.created_at DESC LIMIT 200").all();
  return json({jobs:results});
}