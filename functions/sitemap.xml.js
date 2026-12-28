export async function onRequestGet({ env, request }) {
  const origin = new URL(request.url).origin;
  let results = [];

  // Keep the sitemap available even if D1 is temporarily unavailable.
  if (env.DB) {
    try {
      ({ results = [] } = await env.DB.prepare(
        "SELECT id, published_at, updated_at FROM jobs WHERE status='approved' ORDER BY published_at DESC"
      ).all());
    } catch (error) {
      results = [];
    }
  }

  // Only include URLs that have a matching route. Legacy text slugs return 404
  // because the detail route accepts numeric database IDs only.
  const entries = [
    '<url><loc>' + origin + '/</loc></url>',
    '<url><loc>' + origin + '/stellenangebote</loc></url>',
    // These two legacy listings still have dedicated, live detail-page handlers.
    '<url><loc>' + origin + '/stellenangebot/online-angebotsbetreuung</loc></url>',
    '<url><loc>' + origin + '/stellenangebot/verkaufsbetreuung-flexibel</loc></url>',
  ];

  for (const job of results) {
    const id = Number(job.id);
    if (!Number.isSafeInteger(id) || id <= 0) continue;
    const rawDate = job.updated_at || job.published_at || '';
    const parsedDate = rawDate ? new Date(String(rawDate).replace(' ', 'T')) : null;
    const lastmod = parsedDate && !Number.isNaN(parsedDate.getTime())
      ? '<lastmod>' + parsedDate.toISOString().slice(0, 10) + '</lastmod>'
      : '';
    entries.push('<url><loc>' + origin + '/stellenangebot/' + id + '</loc>' + lastmod + '</url>');
  }

  const xml = '<?xml version="1.0" encoding="UTF-8"?>' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    entries.join('') + '</urlset>';

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=UTF-8',
      'Cache-Control': 'public, max-age=300'
    }
  });
}
