export async function onRequestGet({ env, request }) {
  const { results = [] } = await env.DB.prepare(
    "SELECT id, published_at, updated_at FROM jobs WHERE status='approved' ORDER BY published_at DESC"
  ).all();
  const origin = new URL(request.url).origin;
  const urls = [{ loc: origin + '/', lastmod: null }, ...['online-angebotsbetreuung', 'verkaufsbetreuung-flexibel'].map(slug => ({ loc: origin + '/stellenangebot/' + slug, lastmod: '2026-12-03' })), ...results.map(job => ({
    loc: origin + '/stellenangebot/' + job.id,
    lastmod: (job.updated_at || job.published_at) ? new Date((job.updated_at || job.published_at).replace(' ', 'T') + ((job.updated_at || job.published_at).endsWith('Z') ? '' : 'Z')).toISOString().slice(0,10) : null
  }))];
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    urls.map(item => '<url><loc>' + item.loc + '</loc>' + (item.lastmod ? '<lastmod>' + item.lastmod + '</lastmod>' : '') + '</url>').join('') +
    '</urlset>';
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=300' } });
}
