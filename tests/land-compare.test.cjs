const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const run=(file,ctx)=>vm.runInNewContext(fs.readFileSync('public/'+file+'.js','utf8'),{URL,URLSearchParams,...ctx});
const values=[35000,500,6,100,40000,800,5];
for(const embedded of [false,true]){
 let Widget,update;
 const inputs=values.map(valueAsNumber=>({valueAsNumber,validity:{valid:true},parentNode:{textContent:'test'}}));
 const tags={strong:{},a:{},button:{},p:{}}, rows=[{},{},{}];
 class HTMLElement{attachShadow(){return {querySelector:s=>tags[s],querySelectorAll:s=>s==='input'?inputs:rows,addEventListener:(k,f)=>update=f}}}
 const origin='https://nationwideport.com',pathname='/land-offer-calculator/';
 run('land-offer-calculator/widget',{HTMLElement,customElements:{get:()=>null,define:(k,w)=>Widget=w},document:{currentScript:{src:origin+pathname+'widget.js'}},location:{origin:embedded?'https://example.org':origin,pathname,search:'?utm_source=medium'}});
 new Widget();
 assert.equal(tags.strong.textContent,'$37,790.00');
 assert.match(tags.p.textContent,/2,100.00/);
 assert.equal(tags.a.href,origin+'/sell-land/?utm_campaign=land_compare&utm_source='+(embedded?'embed':'medium'));
 inputs[6].valueAsNumber=0;update();assert.equal(tags.strong.textContent,'$35,900.00');
 inputs[6].validity.valid=false;update();assert.equal(tags.strong.textContent,'—');
}
for(const source of ['medium','embed','bad']){
 let post,submit;
 const data=new Map([['role','landowner']]);
 const form={elements:{namedItem:()=>({value:'landowner'})},append:i=>data.set(i.name,i.value),querySelector:()=>({}),addEventListener:(k,f)=>submit=f,reset(){}};
 run('acquisition',{location:{search:'?utm_campaign=land_compare&utm_source='+source},document:{querySelector:s=>s==='#acquisition-form'?form:{focus(){}},createElement:()=>({})},AbortSignal,FormData:class{constructor(){return data}},fetch:async (url,o)=>{if(o.method)post=o.body;return {ok:true,headers:{get:()=> 'application/json'},json:async()=>({ok:true})}}});
 submit({preventDefault(){}});
 assert.equal(post.get('details'),source==='bad'?'':'Calculator referral (unverified): '+source)
}
let url;
run('land-offer-calculator/share',{document:{getElementById:id=>id==='share'?global.btn={}:{}},navigator:{clipboard:{writeText:v=>url=v}}});
btn.onclick();assert.equal(url,'https://nationwideport.com/land-offer-calculator/?utm_source=share');
console.log('Passed widget, referral, mock submission and share tests')
