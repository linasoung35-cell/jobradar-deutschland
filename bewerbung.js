const form=document.querySelector('#applicationForm');
const message=document.querySelector('#applicationMessage');
const params=new URLSearchParams(location.search);
document.querySelector('#jobId').value=params.get('stelle')||'';
document.querySelector('#year').textContent=new Date().getFullYear();
form.addEventListener('submit',async event=>{
  event.preventDefault();
  const button=form.querySelector('button[type="submit"]');
  button.disabled=true;message.textContent='Bewerbung wird übermittelt …';
  try{
    const body=Object.fromEntries(new FormData(form).entries());
    const response=await fetch('/api/apply',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const result=await response.json();
    if(!response.ok)throw new Error(result.error||'Übermittlung fehlgeschlagen.');
    form.reset();message.textContent='Vielen Dank! Deine Bewerbung wurde erfolgreich übermittelt.';
  }catch(error){message.textContent=error.message}
  finally{button.disabled=false}
});