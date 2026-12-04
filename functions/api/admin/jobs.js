import {json,isAdmin} from '../../_shared.js';
export async function onRequestGet({request,env}) {
  if (!await isAdmin(request,env)) return json({error:'Nicht angemeldet.'},401);
  const {results=[]}=await env.DB.prepare("SELECT id,title,company,location,employment_type,category,description,apply_url,contact_email,status,created_at FROM jobs WHERE status IN ('pending','approved') ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END,created_at DESC LIMIT 200").all();
  return json({jobs:results});
}