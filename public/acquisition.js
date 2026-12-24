const form=document.querySelector('#acquisition-form');
if(form){
const status=document.querySelector('#acq-status'),button=form.querySelector('button[type=submit]');
const say=t=>status.textContent=t;
const query = new URLSearchParams(location.search);
const source = query.get('utm_source');
if (form.elements.namedItem('role')?.value === 'landowner' &&
    query.get('utm_campaign') === 'land_compare' &&
    ['medium','linkedin','pinterest','share','guide','home','embed','direct_or_other'].includes(source)) {
  const attribution = document.createElement('input');
  attribution.type = 'hidden';
  attribution.name = 'Calculator referral (unverified)';
  attribution.value = source;
  form.append(attribution);
}
async function check(){try{const r=await fetch('/api/land-inquiry',{headers:{Accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(8000)});if(!r.ok||!(r.headers.get('content-type')||'').includes('application/json')|| (await r.json()).ok!==true)throw Error();button.disabled=false;say('');}catch{say('Online inquiries are not available yet. Please check back shortly.');}}
check();
form.addEventListener('submit',async e=>{e.preventDefault();if(button.disabled)return;button.disabled=true;say('Sending your inquiry…');const d=new FormData(form);const p=new URLSearchParams();for(const k of ['role','name','email','property','website'])p.set(k,d.get(k)||'');p.set('details',[...d.entries()].filter(([k,v])=>!['role','name','email','property','website'].includes(k)&&v).map(([k,v])=>k+': '+v).join('\n'));try{const r=await fetch('/api/land-inquiry',{method:'POST',headers:{Accept:'application/json'},body:p,signal:AbortSignal.timeout(30000)});const j=await r.json();if(!r.ok||j.ok!==true)throw Error(j.message||'Unable to confirm receipt.');form.reset();say('Thank you. PORT received your inquiry.');}catch{say('We could not confirm receipt. Your entries are still here; please try again shortly.');}finally{button.disabled=false;status.focus();}});
}
