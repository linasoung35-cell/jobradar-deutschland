import { html, esc } from './_shared.js';

export async function onRequestGet({ env, request }) {
  const origin = new URL(request.url).origin;
  let jobs = [];
  try {
    if (!env.DB) throw new Error('D1 binding unavailable');
    const result = await env.DB.prepare(
      "SELECT id,title,company,location,employment_type,description FROM jobs WHERE status='approved' ORDER BY published_at DESC LIMIT 100"
    ).all();
    jobs = result.results || [];
  } catch (error) {
    return html('<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="robots" content="noindex,follow"><title>Stellenangebote – JobRadar Deutschland</title></head><body><main><h1>Stellenangebote</h1><p>Die Stellenangebote können gerade nicht geladen werden. Bitte später erneut versuchen.</p><a href="/">Zur Startseite</a></main></body></html>', 503);
  }
  const employmentLabel = job => {
    const raw = String(job.employment_type || '').toUpperCase();
    const text = [job.title, job.description, job.category].join(' ');
    if (raw === 'FULL_TIME') return 'Vollzeit';
    if (raw === 'PART_TIME') return /minijob/i.test(text) ? 'Minijob / Teilzeit' : 'Teilzeit';
    if (raw === 'CONTRACTOR') return 'Freie Mitarbeit';
    if (raw === 'TEMPORARY') return 'Befristet';
    if (raw === 'INTERN') return 'Praktikum';
    if (raw === 'OTHER' && /minijob/i.test(text)) return 'Minijob';
    return 'Sonstige Beschäftigungsart';
  };
  const fixedJob = {
    title: 'Mitarbeiterin für Online-Verkauf im Homeoffice (m/w/d) – Minijob / Teilzeit',
    location: 'Deutschlandweit · 100 % Homeoffice',
    employment_type: 'PART_TIME',
    description: 'Verkaufsanzeigen für hochwertige Haushaltsgeräte mit bereitgestellten Vorlagen erstellen und veröffentlichen. Schriftliche Kundenanfragen beantworten; keine Telefonate. 633 € garantierte monatliche Festvergütung auf Minijob-Basis plus 10 % Provision.',
    url: '/stellenangebot/online-angebotsbetreuung'
  };
  const renderCard = (job, url) => {
    const company = 'JobRadar Deutschland';
    const meta = [company, job.location, employmentLabel(job)].filter(Boolean).map(esc).join(' · ');
    const description = String(job.description || '').replace(/\s+/g, ' ').trim().slice(0, 240);
    return '<article class="job-card"><h2><a href="' + url + '">' + esc(job.title || 'Stellenangebot') + '</a></h2>' +
      (meta ? '<p>' + meta + '</p>' : '') +
      (description ? '<p>' + esc(description) + '</p>' : '') +
      '<p><a href="' + url + '">Stellenangebot ansehen</a></p></article>';
  };
  const cards = [
    renderCard(fixedJob, fixedJob.url),
    ...jobs.map(job => renderCard(job, '/stellenangebot/' + Number(job.id)))
  ].join('\n');
  const body = cards || '<p>Aktuell sind keine freigegebenen Stellenangebote verfügbar.</p>';
  return html(`<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Alle Stellenangebote – JobRadar Deutschland</title>
<meta name="description" content="Alle freigegebenen Stellenangebote auf JobRadar Deutschland. Öffne Stellenanzeigen direkt und informiere dich über Aufgaben und Arbeitsbedingungen.">
<meta name="robots" content="index,follow"><link rel="canonical" href="${origin}/stellenangebote">
<link rel="stylesheet" href="/style.css"></head><body>
<header class="site-header"><a class="brand" href="/"><span class="brand-mark">JR</span><span>JobRadar <b>Deutschland</b></span></a><nav><a href="/">Startseite</a></nav></header>
<main class="content-section"><p class="eyebrow">JOBRADAR DEUTSCHLAND</p><h1>Alle Stellenangebote</h1><p>Freigegebene Stellenanzeigen – direkt aufrufbar.</p>
<div class="jobs-grid">${body}</div><p><a href="/">Zur Startseite</a></p></main>
<footer class="site-footer"><p>© JobRadar Deutschland</p><nav><a href="/impressum.html">Impressum</a><a href="/datenschutz.html">Datenschutz</a></nav></footer>
</body></html>`);
}
