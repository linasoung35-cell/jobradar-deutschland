import { html, esc } from '../_shared.js';

export async function onRequestGet({ params, env, request }) {
  const id = Number(params.id);
  if ([2,3,4,5,6].includes(id)) return html('<!doctype html><html lang="de"><meta charset="utf-8"><title>Stellenanzeige nicht mehr verfügbar – JobRadar Deutschland</title><meta name="robots" content="noindex,follow"><h1>Diese Stellenanzeige ist nicht mehr aktuell.</h1><p>Bitte sieh dir die aktuellen Stellenangebote an.</p><a href="/">Zu den aktuellen Stellenangeboten</a></html>', 410);
  if (!Number.isInteger(id) || id < 1) return html('<h1>Stellenanzeige nicht gefunden</h1>', 404);
  const job = await env.DB.prepare("SELECT id,title,company,location,employment_type,category,description,apply_url,published_at,updated_at FROM jobs WHERE id=? AND status='approved'").bind(id).first();
  if (!job) return html('<!doctype html><html lang="de"><meta charset="utf-8"><title>Nicht gefunden – JobRadar Deutschland</title><h1>Stellenanzeige nicht gefunden</h1><p>Diese Anzeige ist nicht verfügbar.</p><a href="/">Zur Startseite</a></html>', 404);
  const url = 'https://jobradar-deutschland.pages.dev/stellenangebot/' + job.id;
  const title = esc(job.title);
  const rawPageTitle = String(job.title || 'Stellenangebot');
  const pageTitle = esc((rawPageTitle.length > 50 ? rawPageTitle.slice(0, 47).trimEnd() + '…' : rawPageTitle) + ' – JobRadar Deutschland');
  const storedCompany = String(job.company || '').trim();
  const company = !storedCompany || /lina online shop/i.test(storedCompany) ? 'JobRadar Deutschland' : storedCompany;
  const location = esc(job.location);
  const description = esc(job.description);
  const validEmploymentTypes = new Set(['FULL_TIME','PART_TIME','CONTRACTOR','TEMPORARY','INTERN','VOLUNTEER','PER_DIEM','OTHER']);
  const employmentType = validEmploymentTypes.has(job.employment_type) ? job.employment_type : 'OTHER';
  const employmentLabel = employmentType === 'PART_TIME' ? 'Teilzeit' : employmentType === 'FULL_TIME' ? 'Vollzeit' : employmentType === 'CONTRACTOR' ? 'Freie Mitarbeit' : employmentType;
  const type = esc(employmentType);
  const date = job.published_at ? new Date(job.published_at).toISOString().slice(0,10) : null;
  const modifiedDate = job.updated_at ? new Date(String(job.updated_at).replace(' ','T') + (String(job.updated_at).endsWith('Z') ? '' : 'Z')) : null;
  const dateModified = modifiedDate && !Number.isNaN(modifiedDate.getTime()) ? modifiedDate.toISOString().slice(0,10) : null;
  const isRemote = /deutschlandweit|100\s*%\s*(homeoffice|remote)|vollständig von zu hause|vollstaendig von zu hause/i.test((job.location || '') + ' ' + (job.description || ''));
  const schemaDescription = esc(job.description).split(/\n{2,}/).map(part => '<p>' + part.replace(/\r?\n/g, '<br>') + '</p>').join('');
  const schema = {
    '@context':'https://schema.org',
    '@type':'JobPosting',
    title:job.title,
    description:schemaDescription,
    ...(date ? {datePosted:date} : {}),
    ...(dateModified ? {dateModified} : {}),
    employmentType,
    hiringOrganization:{'@type':'Organization',name:company},
    ...(isRemote ? {
      jobLocationType:'TELECOMMUTE',
      applicantLocationRequirements:{'@type':'Country',name:'Germany'}
    } : {
      jobLocation:{'@type':'Place',address:{'@type':'PostalAddress',addressLocality:job.location,addressCountry:'DE'}}
    }),
    url
  };
  return html(`<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${pageTitle}</title><meta name="description" content="${description.slice(0,155)}"><meta name="robots" content="index,follow">
<link rel="canonical" href="${url}"><script type="application/ld+json">${JSON.stringify(schema).replace(/</g,'\\u003c')}</script>
<link rel="stylesheet" href="/style.css"><style>.job-view-counter{margin-top:22px;padding-top:12px;border-top:1px solid #e4eaf2;color:#66748a;font-size:13px}</style></head><body>
<header class="site-header"><a class="brand" href="/"><span class="brand-mark">JR</span><span>JobRadar <b>Deutschland</b></span></a><nav><a href="/">Alle Stellenangebote</a></nav></header>
<main class="admin-wrap"><p class="eyebrow">AKTUELLES STELLENANGEBOT</p><article class="admin-card"><h1>${title}</h1><p><strong>${company}</strong> · ${location}</p><p>${esc(employmentLabel)}</p>${dateModified ? '<p class="last-updated">Zuletzt aktualisiert am '+new Date(dateModified+'T00:00:00Z').toLocaleDateString('de-DE')+'</p>' : ''}<p>${description}</p>${job.category ? '<p>Kategorie: '+esc(job.category)+'</p>' : ''}${job.apply_url ? '<p><a class="btn secondary" href="'+esc(job.apply_url)+'" rel="nofollow noopener" target="_blank">Externe Bewerbung</a></p>' : ''}<p><a class="btn primary" href="/bewerbung.html?stelle=${job.id}">Jetzt bewerben</a></p><p class="job-view-counter">Aufrufe: <strong id="jobViewCount">…</strong></p><p><a href="/">← Zurück zu allen Stellenangeboten</a></p></article></main><script>(async()=>{const target=document.getElementById("jobViewCount");try{const response=await fetch("/api/visitor-count?jobId=${job.id}",{cache:"no-store"});if(!response.ok)throw new Error();const data=await response.json();target.textContent=Number(data.count).toLocaleString("de-DE")}catch(error){target.textContent="–"}})();</script></body></html>`);
}
