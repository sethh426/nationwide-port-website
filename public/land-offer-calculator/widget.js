(() => {
  if (customElements.get('port-land-compare')) return;
  const origin = new URL(document.currentScript.src).origin;
  const embedded = location.origin !== origin || location.pathname !== '/land-offer-calculator/';
  const source = new URLSearchParams(location.search).get('utm_source');
  const channel = embedded ? 'embed' : ['medium','linkedin','pinterest','share','guide','home'].includes(source) ? source : 'direct_or_other';
  const usd = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
  const fields = [
    ['Offer today ($)',35000],['Costs today ($)',500],
    ['Months to wait',6,600,1],['Monthly upkeep & tax ($)',100],
    ['Later sale price ($)',40000],['Later fixed costs ($)',800],
    ['Later selling fee (%)',5,99.99]
  ];
  customElements.define('port-land-compare',class extends HTMLElement {
    constructor(){
      super();
      const root = this.attachShadow({mode:'open'});
      root.innerHTML = `
<style>
:host{display:block;container-type:inline-size;font:16px/1.45 system-ui;color:#153d32}
*{box-sizing:border-box}
.wrap{display:grid;grid-template-columns:1.25fr 1fr;overflow:hidden;border-radius:20px;background:#fff;border:1px solid #d9dfd5}
.inputs,aside{padding:clamp(18px,4cqw,38px)}
.inputs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;align-items:end}
label{font-size:14px;font-weight:600}
input{display:block;width:100%;font:18px system-ui;color:inherit;background:#fafbf7;border:1px solid #bac8be;border-radius:8px;margin-top:6px;padding:11px}
input:invalid{border-color:#ba3917}
aside{min-width:0;background:#123e33;color:white;overflow-wrap:anywhere}
strong{display:block;font:normal clamp(32px,5cqw,50px)/1.2 Georgia;color:#ffdf98;margin:6px 0 18px}
p{margin:14px 0}div.row{display:flex;justify-content:space-between;gap:12px;border-top:1px solid #ffffff38;padding:10px 0;font-size:14px}
a{display:inline-block;background:#ffdf98;border-radius:28px;padding:12px 18px;text-decoration:none;color:#143a30;font-weight:650;font-size:15px}
button{background:none;border:0;text-decoration:underline;cursor:pointer;font:14px system-ui;padding:12px;color:inherit}
@container(max-width:750px){.wrap{grid-template-columns:1fr}.inputs{gap:12px}}
@container(max-width:340px){.inputs{grid-template-columns:1fr}}
</style>
<div class="wrap"><div class="inputs">${fields.map(([label,value,max=100000000,step=.01]) =>
  '<label>'+label+'<input type="number" required min="0" step="'+step+'" max="'+max+'" value="'+value+'"></label>').join('')}
<button type="button">Reset example</button></div>
<aside><div aria-live="polite"><span>Later price to break even</span><strong></strong>
<div class="row">Net today <b></b></div><div class="row">Holding costs <b></b></div><div class="row">Net if you wait <b></b></div><p></p></div>
<a target="_blank" rel="noopener noreferrer">Request a PORT land review ↗</a></aside></div>`;
      root.querySelector('a').href = origin+'/sell-land/?utm_campaign=land_compare&utm_source='+channel;
      const inputs = Array.from(root.querySelectorAll('input'));
      const show = () => {
        const invalid = inputs.find(i => !i.validity.valid);
        const [offer,cost,months,monthly,later,fixed,fee] = inputs.map(i=>i.valueAsNumber);
        const now = Math.round(offer*100)-Math.round(cost*100);
        const hold = months*Math.round(monthly*100);
        const take = 10000-Math.round(fee*100);
        const future = Math.round(Math.round(later*100)*take/10000)-hold-Math.round(fixed*100);
        const threshold = Math.max(0,Math.ceil((now+hold+Math.round(fixed*100))*100/take));
        root.querySelector('strong').textContent = invalid ? '—' : usd.format(threshold);
        root.querySelectorAll('b').forEach((b,i)=>b.textContent = invalid ? '—' : usd.format([now,hold,future][i]/100));
        root.querySelector('p').textContent = invalid ? invalid.parentNode.textContent+' — '+invalid.validationMessage :
          (future===now ? 'Both sales net the same.' : (future>now?'Waiting':'Selling now')+' nets '+usd.format(Math.abs(future-now)/100)+' more.')+' Break-even rounds up to whole dollars.';
      };
      root.addEventListener('input',show);
      root.querySelector('button').onclick = () => {inputs.forEach(i=>i.value=i.defaultValue);show()};
      show();
    }
  });
})();
