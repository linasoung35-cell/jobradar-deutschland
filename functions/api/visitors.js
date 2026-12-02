import { json } from '../_shared.js';

export async function onRequestGet({ env }) {
  try {
    await env.DB.prepare(
      'CREATE TABLE IF NOT EXISTS site_stats (id INTEGER PRIMARY KEY CHECK (id = 1), total_visits INTEGER NOT NULL DEFAULT 0)'
    ).run();
    await env.DB.prepare(
      'INSERT OR IGNORE INTO site_stats (id, total_visits) VALUES (1, 0)'
    ).run();
    const result = await env.DB.prepare(
      'UPDATE site_stats SET total_visits = total_visits + 1 WHERE id = 1 RETURNING total_visits'
    ).first();
    return json({ total_visits: result?.total_visits ?? 0 });
  } catch (error) {
    return json({ error: 'Besucherzahl konnte nicht geladen werden.' }, 500);
  }
}
