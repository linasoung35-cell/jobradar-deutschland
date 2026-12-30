import {json} from '../_shared.js';
export async function onRequestGet({request,env}) {
  const u=new URL(request.url),q=(u.searchParams.get('q')||'').slice(0,100),loc=(u.searchParams.get('location')||'').slice(0,100);
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS job_page_views (page_key TEXT PRIMARY KEY, views INTEGER NOT NULL DEFAULT 0)").run();
  let sql="SELECT j.id,j.title,j.company,j.location,j.employment_type,j.category,j.description,j.published_at,COALESCE(v.views,0) AS views FROM jobs j LEFT JOIN job_page_views v ON v.page_key = 'job:' || j.id WHERE j.status='approved'";
  const args=[];
  if(q){sql+=" AND (j.title LIKE ? OR j.company LIKE ? OR j.category LIKE ? OR j.description LIKE ?)";args.push(...Array(4).fill('%'+q+'%'))}
  if(loc){sql+=" AND j.location LIKE ?";args.push('%'+loc+'%')}
  sql+=" ORDER BY j.published_at DESC LIMIT 100";
  const {results=[]}=await env.DB.prepare(sql).bind(...args).all();
  return json({jobs:results.map(job=>({...job,company:"JobRadar Deutschland"}))});
}
