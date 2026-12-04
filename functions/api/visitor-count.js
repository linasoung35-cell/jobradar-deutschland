import { json } from '../_shared.js';

const STATIC_PAGES = new Set(['online-angebote-betreuung', 'online-angebotsbetreuung', 'verkaufsbetreuung-flexibel']);

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: 'Datenbankbindung DB fehlt.' }, 503);
  const url = new URL(request.url);
  const jobIdRaw = url.searchParams.get('jobId');
  const page = url.searchParams.get('page');
  let pageKey;

  if (jobIdRaw !== null) {
    const jobId = Number(jobIdRaw);
    if (!Number.isInteger(jobId) || jobId < 1) return json({ error: 'Ungültige Stellenanzeige.' }, 400);
    const job = await env.DB.prepare("SELECT id FROM jobs WHERE id = ? AND status = 'approved'").bind(jobId).first();
    if (!job) return json({ error: 'Stellenanzeige nicht gefunden.' }, 404);
    pageKey = 'job:' + jobId;
  } else if (STATIC_PAGES.has(page || '')) {
    pageKey = page;
  } else {
    return json({ error: 'Ungültige Anzeige.' }, 400);
  }

  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS job_page_views (page_key TEXT PRIMARY KEY, views INTEGER NOT NULL DEFAULT 0)").run();
    const row = await env.DB.prepare(
      "INSERT INTO job_page_views (page_key, views) VALUES (?, 1) ON CONFLICT(page_key) DO UPDATE SET views = views + 1 RETURNING views"
    ).bind(pageKey).first();
    return json({ count: row?.views ?? 0 });
  } catch (error) {
    return json({ error: 'Zähler derzeit nicht verfügbar.' }, 503);
  }
}
