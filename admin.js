const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(url,opts={}){const r=await fetch(url,{...opts,headers:{'Content-Type':'application/json',...(opts.headers||{})}});const d=await r.json();if(!r.ok)throw Error(d.error||'Fehler');return d}
async function load(){
  try{
    const d=await api('/api/admin/jobs');
    const applicationData=await api('/api/admin/applications');
    $('#loginPanel').hidden=true;
    $('#dashboard').hidden=false;
    $('#adminJobs').innerHTML=d.jobs.length?d.jobs.map(j=>'<article class="admin-item"><h3>'+esc(j.title)+'</h3><p>'+esc(j.company)+' · '+esc(j.location)+' · '+esc(j.status)+'</p><p>'+esc(j.description)+'</p><p>Kontakt: '+esc(j.contact_email)+'</p>'+(j.status==='pending'?'<button class="btn primary" data-id="'+j.id+'" data-action="approve">Freigeben</button><button class="btn danger" data-id="'+j.id+'" data-action="reject">Ablehnen</button>':'')+'<button class="btn danger" data-id="'+j.id+'" data-action="delete">Endgültig löschen</button></article>').join(''):'<p>Keine Anzeigen vorhanden.</p>';
    $('#adminApplications').innerHTML=applicationData.applications.length?applicationData.applications.map(a=>'<article class="admin-item"><h3>'+esc(a.applicant_name)+'</h3><p>'+esc(a.job_title||'Allgemeine Bewerbung')+' · '+esc(a.created_at)+'</p><p>E-Mail: <a href="mailto:'+esc(a.applicant_email)+'">'+esc(a.applicant_email)+'</a>'+(a.phone?' · Telefon: '+esc(a.phone):'')+'</p><p>'+esc(a.message)+'</p></article>').join(''):'<p>Noch keine Bewerbungen eingegangen.</p>';
  }catch(e){$('#loginPanel').hidden=false;$('#dashboard').hidden=true;$('#loginMsg').textContent=e.message}
}
$('#loginForm').addEventListener('submit',async e=>{e.preventDefault();try{await api('/api/admin/login',{method:'POST',body:JSON.stringify({password:new FormData(e.currentTarget).get('password')})});await load()}catch(err){$('#loginMsg').textContent=err.message}});
$('#adminJobs').addEventListener('click',async e=>{
  const b=e.target.closest('button[data-action]');
  if(!b)return;
  if(b.dataset.action==='delete'&&!confirm('Diese Stellenanzeige wirklich endgültig löschen?'))return;
  b.disabled=true;
  try{await api('/api/admin/action',{method:'POST',body:JSON.stringify({id:Number(b.dataset.id),action:b.dataset.action})});await load()}
  catch(err){alert(err.message);b.disabled=false}
});
$('#logoutBtn').addEventListener('click',async()=>{await fetch('/api/admin/logout',{method:'POST'});location.reload()});
load();
