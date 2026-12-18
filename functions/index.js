import { esc } from './_shared.js';

export async function onRequestGet(context) {
  const { request, env } = context;
  const asset = await context.next();
  if (!asset.ok) return asset;

  let jobs = [];
  try {
    const { results = [] } = await env.DB.prepare(
      "SELECT id,title,company,location,employment_type FROM jobs WHERE status='approved' ORDER BY published_at DESC LIMIT 100"
    ).all();
    jobs = results;
  } catch {
    return asset;
  }

  const links = jobs
    .filter(job => Number.isSafeInteger(Number(job.id)) && Number(job.id) > 0)
    .map(job => {
      const url = '/stellenangebot/' + Number(job.id);
      return '<article class="job-card seo-job-link">' +
        '<h3><a href="' + url + '">' + esc(job.title || 'Stellenangebot') + '</a></h3>' +
        '<p>' + esc(job.company || '') + (job.location ? ' · ' + esc(job.location) : '') + '</p>' +
        '<p><a href="' + url + '">Stellenanzeige ansehen</a></p>' +
        '</article>';
    }).join('');

  if (!links) return asset;

  let html = await asset.text();
  const marker = /(<div id="jobsList" class="jobs-grid">)[\s\S]*?(<\/div>)/;
  if (!marker.test(html)) return asset;
  html = html.replace(marker, '$1' + links + '$2');

  const headers = new Headers(asset.headers);
  headers.set('content-type', 'text/html; charset=utf-8');
  headers.set('cache-control', 'public, max-age=60');
  return new Response(html, { status: asset.status, statusText: asset.statusText, headers });
}
