const form=document.querySelector('#applicationForm');
const message=document.querySelector('#applicationMessage');
const params=new URLSearchParams(location.search);
document.querySelector('#jobId').value=params.get('stelle')||'';
document.querySelector('#year').textContent=new Date().getFullYear();

form.addEventListener('submit',async event=>{
  event.preventDefault();
  const button=form.querySelector('button[type="submit"]');
  button.disabled=true;
  message.textContent='Bewerbung wird übermittelt …';
  try{
    const body=Object.fromEntries(new FormData(form).entries());
    const response=await fetch('/api/apply',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify(body)
    });
    const result=await response.json();
    if(!response.ok) throw new Error(result.error||'Übermittlung fehlgeschlagen.');

    const jobTitle = body.job_id ? 'Stellenanzeige Nr. '+body.job_id : 'Allgemeine Bewerbung';
    let emailSent=false;
    try{
      const emailResponse=await fetch('https://api.web3forms.com/submit',{
        method:'POST',
        headers:{'Content-Type':'application/json','Accept':'application/json'},
        body:JSON.stringify({
          access_key:'22d33330-6e1b-4706-920c-6ae9ef01c109',
          subject:'Neue Bewerbung über JobRadar – '+jobTitle,
          from_name:'JobRadar Deutschland',
          name:body.applicant_name,
          email:body.applicant_email,
          phone:body.phone||'Nicht angegeben',
          job_title:jobTitle,
          job_id:body.job_id||'Keine Stellen-ID',
          message:body.message,
          botcheck:''
        })
      });
      const emailResult=await emailResponse.json();
      emailSent=emailResponse.ok && emailResult.success===true;
    }catch(error){
      emailSent=false;
    }

    form.reset();
    if(emailSent){
      message.textContent='Vielen Dank! Deine Bewerbung wurde gespeichert und per E-Mail weitergeleitet.';
    }else{
      message.textContent='Deine Bewerbung wurde gespeichert. Die E-Mail-Benachrichtigung konnte gerade nicht versendet werden. Bitte prüfe die Web3Forms-Verbindung.';
    }
  }catch(error){
    message.textContent=error.message;
  }finally{
    button.disabled=false;
  }
});
