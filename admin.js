const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(url,opts={}){const r=await fetch(url,{...opts,headers:{'Content-Type':'application/json',...(opts.headers||{})}});const d=await r.json();if(!r.ok)throw Error(d.error||'Fehler');return d}
function editForm(j){return '<form class="job-edit-form admin-card" data-edit-id="'+j.id+'"><h3>Anzeige bearbeiten</h3><label>Titel<input name="title" required maxlength="160" value="'+esc(j.title)+'"></label><label>Unternehmen<input name="company" required maxlength="160" value="'+esc(j.company)+'"></label><label>Standort<input name="location" required maxlength="160" value="'+esc(j.location)+'"></label><label>Arbeitszeit<input name="employment_type" required maxlength="80" value="'+esc(j.employment_type)+'"></label><label>Kategorie<input name="category" maxlength="100" value="'+esc(j.category)+'"></label><label>Beschreibung<textarea name="description" required rows="7" maxlength="12000">'+esc(j.description)+'</textarea></label><label>Bewerbungslink (optional)<input name="apply_url" type="url" value="'+esc(j.apply_url)+'" placeholder="https://"></label><label>Kontakt-E-Mail<input name="contact_email" type="email" required maxlength="254" value="'+esc(j.contact_email)+'"></label><button class="btn primary" type="submit">Änderungen speichern</button><button class="btn secondary" type="button" data-cancel-edit>Abbrechen</button><p class="form-message" aria-live="polite"></p></form>'}
async function load(){
  try{
    const d=await api('/api/admin/jobs');
    const applicationData=await api('/api/admin/applications');
    $('#loginPanel').hidden=true;
    $('#dashboard').hidden=false;
    $('#adminJobs').innerHTML=d.jobs.length?d.jobs.map(j=>'<article class="admin-item" data-job-id="'+j.id+'"><h3>'+esc(j.title)+'</h3><p>'+esc(j.company)+' · '+esc(j.location)+' · '+esc(j.status)+'</p><p>'+esc(j.description)+'</p><p>Aufrufe dieser Anzeige: <strong>'+Number(j.views||0).toLocaleString('de-DE')+'</strong></p><p>Kontakt: '+esc(j.contact_email)+'</p><button class="btn secondary" data-edit-job="'+j.id+'">Bearbeiten</button>'+(j.status==='approved'?'<button class="btn secondary" data-id="'+j.id+'" data-action="refresh">Anzeige aktualisieren</button>':'')+(j.status==='pending'?'<button class="btn primary" data-id="'+j.id+'" data-action="approve">Freigeben</button><button class="btn danger" data-id="'+j.id+'" data-action="reject">Ablehnen</button>':'')+'<button class="btn danger" data-id="'+j.id+'" data-action="delete">Endgültig löschen</button></article>').join(''):'<p>Keine Anzeigen vorhanden.</p>';
    $('#adminApplications').innerHTML=applicationData.applications.length?applicationData.applications.map(a=>'<article class="admin-item"><h3>'+esc(a.applicant_name)+'</h3><p>'+esc(a.job_title||'Allgemeine Bewerbung')+' · '+esc(a.created_at)+'</p><p>E-Mail: <a href="mailto:'+esc(a.applicant_email)+'">'+esc(a.applicant_email)+'</a>'+(a.phone?' · Telefon: '+esc(a.phone):'')+'</p><p>'+esc(a.message)+'</p><button class="btn danger" type="button" data-delete-application="'+a.id+'">Bewerbung löschen</button></article>').join(''):'<p>Noch keine Bewerbungen eingegangen.</p>';
  }catch(e){$('#loginPanel').hidden=false;$('#dashboard').hidden=true;$('#loginMsg').textContent=e.message}
}
$('#loginForm').addEventListener('submit',async e=>{e.preventDefault();try{await api('/api/admin/login',{method:'POST',body:JSON.stringify({password:new FormData(e.currentTarget).get('password')})});await load()}catch(err){$('#loginMsg').textContent=err.message}});
$('#adminJobs').addEventListener('click',async e=>{
  const edit=e.target.closest('button[data-edit-job]');
  if(edit){
    const id=edit.dataset.editJob;
    const card=edit.closest('.admin-item');
    try{const d=await api('/api/admin/jobs');const job=d.jobs.find(item=>String(item.id)===id);if(!job)throw Error('Anzeige nicht gefunden.');card.insertAdjacentHTML('beforeend',editForm(job));edit.disabled=true;}catch(err){alert(err.message)}
    return;
  }
  if(e.target.closest('[data-cancel-edit]')){const form=e.target.closest('.job-edit-form');const card=form.closest('.admin-item');card.querySelector('[data-edit-job]')?.removeAttribute('disabled');form.remove();return}
  const b=e.target.closest('button[data-action]');
  if(!b)return;
  if(b.dataset.action==='delete'&&!confirm('Diese Stellenanzeige wirklich endgültig löschen?'))return;
  b.disabled=true;
  try{await api('/api/admin/action',{method:'POST',body:JSON.stringify({id:Number(b.dataset.id),action:b.dataset.action})});await load()}
  catch(err){alert(err.message);b.disabled=false}
});
$('#adminJobs').addEventListener('submit',async e=>{
  const form=e.target.closest('.job-edit-form');if(!form)return;e.preventDefault();
  const button=form.querySelector('button[type=submit]');const msg=form.querySelector('.form-message');button.disabled=true;msg.textContent='Wird gespeichert …';
  try{const data=Object.fromEntries(new FormData(form).entries());await api('/api/admin/action',{method:'POST',body:JSON.stringify({id:Number(form.dataset.editId),action:'edit',...data})});await load()}
  catch(err){msg.textContent=err.message;button.disabled=false}
});
$('#logoutBtn').addEventListener('click',async()=>{await fetch('/api/admin/logout',{method:'POST'});location.reload()});
load();
$('#adminApplications').addEventListener('click',async e=>{
  const button=e.target.closest('button[data-delete-application]');
  if(!button)return;
  if(!confirm('Diese Bewerbung wirklich endgültig löschen?'))return;
  button.disabled=true;
  try{
    await api('/api/admin/applications?id='+encodeURIComponent(button.dataset.deleteApplication),{method:'DELETE'});
    await load();
  }catch(error){
    alert(error.message);
    button.disabled=false;
  }
});
