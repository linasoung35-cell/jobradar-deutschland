const xml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'
}[ch]));

export async function onRequestGet({ request, env }) {
  try {
    const { results = [] } = await env.DB.prepare(
      "SELECT id,title,company,location,employment_type,category,description,apply_url,published_at FROM jobs WHERE status='approved' ORDER BY published_at DESC LIMIT 500"
    ).all();

    const origin = new URL(request.url).origin;
    const jobs = results.map(job => {
      const jobUrl = new URL('/stellenangebot/' + encodeURIComponent(job.id), origin).href;
      const defaultApplyUrl = new URL('/bewerbung.html?stelle=' + encodeURIComponent(job.id), origin).href;
      const externalApplyUrl = String(job.apply_url || '').trim();
      const applyUrl = /^https?:\/\//i.test(externalApplyUrl) ? externalApplyUrl : defaultApplyUrl;
      const location = String(job.location || 'Deutschlandweit').trim();
      const type = String(job.employment_type || '').toUpperCase();
      const hours = type.includes('PART') || type.includes('TEIL') ? 'part-time'
        : type.includes('FULL') || type.includes('VOLL') ? 'full-time'
        : type.includes('INTERN') ? 'internship'
        : type.includes('TEMP') || type.includes('BEFRIST') ? 'temporary'
        : 'other';

      return [
        '  <job>',
        '    <id>' + xml(job.id) + '</id>',
        '    <title>' + xml(job.title) + '</title>',
        '    <url>' + xml(jobUrl) + '</url>',
        '    <location><city>' + xml(location) + '</city><country>Germany</country></location>',
        '    <company>' + xml(job.company) + '</company>',
        '    <description>' + xml(job.description) + '</description>',
        '    <working_hours>' + xml(hours) + '</working_hours>',
        '    <apply_url>' + xml(applyUrl) + '</apply_url>',
        '  </job>'
      ].join('\n');
    });

    const body = '<?xml version="1.0" encoding="UTF-8"?>\n<jobs>\n' + jobs.join('\n') + '\n</jobs>';
    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
        'X-Content-Type-Options': 'nosniff'
      }
    });
  } catch (error) {
    return new Response('Job-Feed derzeit nicht verfügbar', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
}
