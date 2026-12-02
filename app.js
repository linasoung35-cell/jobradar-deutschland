const $=s=>document.querySelector(s);
const escapeHtml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function loadJobs(){const q=$('#q').value.trim(),loc=$('#loc').value.trim();const box=$('#jobsList');box.innerHTML='<p class="muted">Suche läuft …</p>';try{const r=await fetch(`/api/jobs?q=${encodeURIComponent(q)}&location=${encodeURIComponent(loc)}`);const d=await r.json();if(!r.ok)throw Error(d.error||'Fehler');if(!d.jobs.length){box.innerHTML='<p class="muted">Aktuell wurden keine passenden Stellenangebote gefunden.</p>';return}box.innerHTML=d.jobs.map(j=>`<article class="job-card"><h3>${escapeHtml(j.title)}</h3><p>${escapeHtml(j.company)} · ${escapeHtml(j.location)}</p><div class="job-meta"><span class="pill">${escapeHtml(j.employment_type)}</span>${j.category?`<span class="pill">${escapeHtml(j.category)}</span>`:''}</div><p>${escapeHtml((j.description||'').slice(0,170))}${(j.description||'').length>170?'…':''}</p><a href="/stellenangebot/${encodeURIComponent(j.id)}">Stellenanzeige ansehen →</a></article>`).join('')}catch(e){box.innerHTML='<p class="muted">Die Stellenangebote konnten gerade nicht geladen werden.</p>'}}
$('#searchBtn').addEventListener('click',loadJobs);$('#q').addEventListener('keydown',e=>{if(e.key==='Enter')loadJobs()});$('#loc').addEventListener('keydown',e=>{if(e.key==='Enter')loadJobs()});
$('#submitForm').addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget,btn=f.querySelector('button[type=submit]'),msg=$('#submitMessage');btn.disabled=true;msg.textContent='Wird übermittelt …';try{const body=Object.fromEntries(new FormData(f).entries());const r=await fetch('/api/submit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(d.error||'Übermittlung fehlgeschlagen');f.reset();msg.textContent='Vielen Dank! Deine Anzeige wurde eingereicht und wird nach Prüfung freigeschaltet.'}catch(err){msg.textContent=err.message}finally{btn.disabled=false}});
$('#year').textContent=new Date().getFullYear();loadJobs();


// Gesamtbesuche zählen und im Footer anzeigen
async function loadVisitorCount(){
  const target=document.querySelector('#visitorCount');
  if(!target)return;
  try{
    const response=await fetch('/api/visitors',{cache:'no-store'});
    const data=await response.json();
    if(!response.ok)throw new Error(data.error||'Fehler');
    target.textContent=Number(data.total_visits).toLocaleString('de-DE');
  }catch(error){
    target.textContent='—';
  }
}
loadVisitorCount();
