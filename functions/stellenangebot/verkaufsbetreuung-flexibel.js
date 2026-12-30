export async function onRequestGet() {
  // Consolidate this legacy duplicate URL into the single canonical job page.
  return new Response(null, {
    status: 301,
    headers: {
      location: 'https://jobradar-deutschland.pages.dev/stellenangebot/online-angebotsbetreuung',
      'cache-control': 'public, max-age=3600'
    }
  });
}
