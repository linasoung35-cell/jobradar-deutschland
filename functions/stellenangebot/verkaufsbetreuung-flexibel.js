const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const title = "Mitarbeiterin für Online-Verkauf im Homeoffice (m/w/d) – Minijob / Teilzeit";
const intro = "Für den Verkauf hochwertiger Haushaltsgeräte auf Kleinanzeigen suchen wir zuverlässige Unterstützung bei der Erstellung und Veröffentlichung von Online-Anzeigen sowie der schriftlichen Kundenbetreuung.";
const duties = [
  "Erstellen und Veröffentlichen von Verkaufsanzeigen auf Kleinanzeigen",
  "Schriftliche Beantwortung von Kundenanfragen und Betreuung von Interessenten",
  "Weitergabe der bereitgestellten Produktinformationen und Preise",
  "Pflege und Aktualisierung der Online-Angebote"
];
const benefits = [
  "100 % Homeoffice – deutschlandweit",
  "Flexible Zeiteinteilung",
  "Keine Telefonate und keine persönliche Kundenberatung – die Kommunikation erfolgt schriftlich",
  "Produktbilder, Vorlagen, Preise und Informationen werden bereitgestellt",
  "Verpackung, Versand und Logistik werden übernommen",
  "Keine Investitionskosten und kein Startkapital erforderlich"
];
const pay = "603 € garantierte monatliche Vergütung auf Minijob-Basis plus 10 % Provision pro erfolgreich verkauftem Artikel.";
const description = '<p>' + esc(intro) + '</p><h2>Aufgaben</h2><ul>' + duties.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul><h2>Das bieten wir</h2><ul>' + benefits.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul><h2>Vergütung</h2><p>' + esc(pay) + '</p>';
const schema = {
  "@context": "https://schema.org",
  "@type": "JobPosting",
  "title": title,
  "description": description,
  "datePosted": "2026-12-28",
  "employmentType": ["PART_TIME", "CONTRACTOR"],
  "hiringOrganization": {"@type":"Organization","name":"JobRadar Deutschland"},
  "jobLocationType": "TELECOMMUTE",
  "applicantLocationRequirements": {"@type":"Country","name":"Germany"},
  "url": "https://jobradar-deutschland.pages.dev/stellenangebot/verkaufsbetreuung-flexibel"
};
export async function onRequestGet() {
  const html = '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="robots" content="index,follow"><title>' + esc(title) + ' – JobRadar Deutschland</title>' +
    '<meta name="description" content="' + esc(intro.slice(0,155)) + '">' +
    '<link rel="canonical" href="https://jobradar-deutschland.pages.dev/stellenangebot/verkaufsbetreuung-flexibel">' +
    '<script type="application/ld+json">' + JSON.stringify(schema).replace(/</g,'\\u003c') + '</script>' +
    '<style>body{font:16px/1.7 system-ui,sans-serif;margin:0;padding:24px;color:#242424;background:#f7f7f7}main{max-width:850px;margin:30px auto;background:#fff;padding:28px;border:1px solid #ddd;border-radius:14px}h1{line-height:1.25}h2{margin-top:28px}li{margin:6px 0}.meta{color:#555}.pay{font-size:1.08rem;font-weight:700}</style></head>' +
    '<body><main><p><a href="/stellenangebote">← Alle Stellenangebote</a></p><p class="meta">100 % Homeoffice · Deutschlandweit · Minijob / Teilzeit</p>' +
    '<h1>' + esc(title) + '</h1><p>' + esc(intro) + '</p><h2>Deine Aufgaben</h2><ul>' + duties.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' +
    '<h2>Das bieten wir</h2><ul>' + benefits.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' +
    '<h2>Vergütung</h2><p class="pay">' + esc(pay) + '</p><p>Bewirb dich über die Kontaktmöglichkeit auf JobRadar Deutschland.</p></main></body></html>';
  return new Response(html, {headers: {'content-type':'text/html; charset=utf-8','cache-control':'public, max-age=300','x-content-type-options':'nosniff'}});
}
