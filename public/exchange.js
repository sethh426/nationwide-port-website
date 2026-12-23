(() => {
  const form=document.querySelector('#exchange-form'),input=document.querySelector('#zip'),result=document.querySelector('#exchange-result'),share=document.querySelector('#exchange-share'),shareStatus=document.querySelector('#exchange-share-status');
  if(!form||!input||!result||!share||!shareStatus)return;
  let lastZip='',sequence=0;
  const valid=zip=>/^\d{5}$/.test(zip);
  async function lookup(zip){
    if(!valid(zip))return;
    const run=++sequence;lastZip=zip;share.hidden=true;shareStatus.textContent='';
    result.textContent='Checking published demand…';
    const url=new URL(window.location.href);url.searchParams.set('zip',zip);history.replaceState(null,'',url.pathname+'?'+url.searchParams.toString());
    try{
      const response=await fetch('/exchange-markets.json',{cache:'no-cache',credentials:'same-origin'});
      if(!response.ok)throw Error('Unavailable');
      const data=await response.json(),today=new Date().toISOString().slice(0,10);
      if(data.schemaVersion!==1||!Array.isArray(data.markets))throw Error('Invalid data');
      if(run!==sequence)return;
      const market=data.markets.find(x=>x.zip===zip&&x.expiresOn>today&&['3–5','6–9','10+'].includes(x.buyerBand));
      result.textContent=market?zip+': '+market.buyerBand+' distinct buyer organizations have recent, approved geographic interest. Snapshot: '+data.asOf+'. This is not a property-specific match or offer.':zip+': No publishable demand signal yet. Coverage may be incomplete; this does not mean there are no interested buyers. Request a property review to discuss a potential fit.';
      share.hidden=false;
    }catch(e){if(run===sequence)result.textContent='Demand lookup is temporarily unavailable. You can still request a property review.';}
  }
  form.addEventListener('submit',e=>{e.preventDefault();lookup(input.value.trim());});
  share.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(location.origin+'/land-exchange/?zip='+encodeURIComponent(lastZip));shareStatus.textContent='Market link copied.';}catch(e){shareStatus.textContent='Copy the address from your browser to share this ZIP.';}});
  const zip=new URLSearchParams(location.search).get('zip');if(zip&&valid(zip)){input.value=zip;lookup(zip);}
})();
