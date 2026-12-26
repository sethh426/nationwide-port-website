import fs from 'node:fs';import path from 'node:path';
import { validateSnapshot } from './exchange-data.mjs';
const base='https://nationwideport.com',items=JSON.parse(fs.readFileSync('content/land-resources.json','utf8'));
const contextualLinks=JSON.parse(fs.readFileSync('content/resource-links.json','utf8'));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link=a=>'/insights/'+a.slug+'/';
function articleSections(a){
 if(typeof a.emphasis!=='string'||!a.emphasis.trim())throw Error('Missing contextual emphasis: '+a.slug);
 const links=contextualLinks[a.slug]||[], linked=new Set();
 let used=false;
 const sections=a.sections.map(([t,p],i)=>{
  const spans=[];
  if(!used){
   const k=p.indexOf(a.emphasis);
   if(k>=0){spans.push({start:k,end:k+a.emphasis.length,tag:'strong'});used=true;}
  }
  links.forEach(([phrase,href],n)=>{
   if(linked.has(n))return;
   const k=p.indexOf(phrase);
   if(k<0)return;
   const end=k+phrase.length;
   if(spans.some(s=>k<s.end&&end>s.start))throw Error('Overlapping annotations: '+a.slug+' / '+phrase);
   const route=href.split('#')[0];
   if(!route.startsWith('/')||!(route==='/insights/'||items.some(x=>link(x)===route)))throw Error('Invalid contextual link: '+href);
   spans.push({start:k,end,tag:'a',href});linked.add(n);
  });
  let body='',offset=0;
  for(const span of spans.sort((x,y)=>x.start-y.start)){
   body+=esc(p.slice(offset,span.start));
   const label=esc(p.slice(span.start,span.end));
   body+=span.tag==='a'?'<a href="'+esc(span.href)+'">'+label+'</a>':'<strong>'+label+'</strong>';
   offset=span.end;
  }
  body+=esc(p.slice(offset));
  return '<section id="section-'+(i+1)+'"><h2>'+esc(t)+'</h2><p>'+body+'</p></section>';
 });
 if(!used)throw Error('Contextual emphasis not found: '+a.slug);
 if(linked.size!==links.length)throw Error('Contextual link phrase not found: '+a.slug);
 return sections.join('');
}
function verifyReferences(a){
 if(!Array.isArray(a.sources)||a.sources.length<2)throw Error('Add at least two relevant authoritative references: '+a.slug);
 const seen=new Set();
 for(const source of a.sources){
  if(!Array.isArray(source)||source.length!==2||typeof source[0]!=='string'||!source[0].trim())throw Error('Invalid reference label: '+a.slug);
  const u=new URL(source[1]);
  if(u.protocol!=='https:'||u.hostname==='nationwideport.com'||u.hostname==='www.nationwideport.com'||seen.has(u.href))throw Error('Invalid or duplicate external reference: '+a.slug);
  seen.add(u.href);
 }
}
for(const a of items)verifyReferences(a);

const write=(p,s)=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,s)};
const header='<header class="header"><div class="wrap header-inner"><a class="brand" href="/"><img src="/port-wordmark.jpg" width="480" height="97" alt="PORT Nationwide"></a><nav class="resource-nav" aria-label="Main navigation"><a href="/sell-land/">Sell land</a><a href="/buy-land/">Buy land</a><a href="/insights/">Resources</a><a href="/land-exchange/">Land Exchange</a></nav></div></header>';
const footer='<footer class="footer"><div class="wrap"><p>PORT · A project of IntelliSeth Corporation</p><p>Property · Opportunity · Relationships · Trust</p><a href="/about/">About PORT</a> · <a href="/insights/">Resource center</a></div></footer>';
const topicLinks={
'how-to-find-property-lines-online':['buildable-lot-checklist','selling-vacant-land'],
'selling-vacant-land':['vacant-land-value','land-closing-costs','how-to-find-property-lines-online'],
'vacant-land-value':['land-closing-costs','buildable-lot-checklist'],
'inherited-land':['selling-land-out-of-state','land-closing-costs'],
'land-with-unpaid-taxes':['land-closing-costs','selling-vacant-land'],
'selling-land-out-of-state':['how-to-find-property-lines-online','land-closing-costs'],
'buildable-lot-checklist':['how-to-find-property-lines-online','builder-land-buy-box'],
'builder-land-buy-box':['buildable-lot-checklist','building-permits-land-demand'],
'off-market-land':['builder-land-buy-box','how-to-find-property-lines-online'],
'land-closing-costs':['vacant-land-value','selling-vacant-land'],
'building-permits-land-demand':['builder-land-buy-box','buildable-lot-checklist'],
'sell-land-without-a-realtor':['selling-vacant-land','land-closing-costs'],
'vacant-land-due-diligence-checklist':['buildable-lot-checklist','land-access-and-easements'],
'land-access-and-easements':['vacant-land-due-diligence-checklist','how-to-find-property-lines-online']
};
const crumbs=(url,title)=>({'@type':'BreadcrumbList','@id':base+url+'#breadcrumb',itemListElement:[{'@type':'ListItem',position:1,name:'Home',item:base+'/'},...(url==='/insights/'?[]:[{'@type':'ListItem',position:2,name:'Land Resource Center',item:base+'/insights/'}]),{'@type':'ListItem',position:url==='/insights/'?2:3,name:title,item:base+url}]});
function metadata(title,desc,url,schema){
 const bread=crumbs(url,title);
 const site={'@type':'WebSite','@id':base+'/#website',name:'PORT',url:base+'/'};
 const webpage={'@type':'WebPage','@id':base+url+'#webpage',url:base+url,name:title,description:desc,isPartOf:{'@id':site['@id']},breadcrumb:{'@id':bread['@id']},inLanguage:'en-US'};
 const graph=[site,webpage,bread];
 if(schema){const {'@context':context,...article}=schema;graph.push({...article,'@id':base+url+'#article',mainEntityOfPage:{'@id':webpage['@id']}});}
 return '<meta name="robots" content="index,follow,max-image-preview:large"><meta property="og:site_name" content="PORT"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="'+esc(title)+'"><meta name="twitter:description" content="'+esc(desc)+'"><meta name="twitter:image" content="'+base+'/landscape.webp"><script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@graph':graph}).replace(/</g,'\\u003c')+'</script>';
}
function relatedTopics(a){
 const related=(topicLinks[a.slug]||[]).map(slug=>items.find(x=>x.slug===slug)).filter(Boolean);
 return '<section aria-label="Related land research"><h2>Continue your land research</h2><p>For the next step, explore '+related.map(x=>'<a href="'+link(x)+'"><strong>'+esc(x.title)+'</strong></a>').join('; ')+'. Check the <a href="/land-exchange/">land buyer demand lookup</a> for available published signals. Coverage may be incomplete; a missing signal is not evidence of zero demand.</p></section>';
}
function page(title,desc,url,body,schema){return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+' | PORT</title><meta name="description" content="'+esc(desc)+'"><link rel="canonical" href="'+base+url+'"><meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(desc)+'"><meta property="og:url" content="'+base+url+'"><meta property="og:type" content="'+(schema?'article':'website')+'"><meta property="og:image" content="'+base+'/landscape.webp"><link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/port.css"><link rel="stylesheet" href="/resources.css">'+metadata(title,desc,url,schema)+'</head><body><a class="skip-link" href="#content">Skip to content</a>'+header+'<main id="content">'+body+'</main>'+footer+'</body></html>'}
const card=a=>'<article class="resource-card" data-category="'+esc(a.category)+'"><p class="eyebrow">'+esc(a.category)+'</p><h2><a href="'+link(a)+'">'+esc(a.title)+'</a></h2><p>'+esc(a.description)+'</p><a class="text-link" href="'+link(a)+'">Explore '+esc(a.title)+' ↗</a></article>';
const cats=[...new Set(items.map(a=>a.category))];
const tools='<section class="resource-tools"><h2>Free land calculators</h2><p><a class="text-link" href="/land-offer-calculator/?utm_source=guide">Compare selling now with waiting ↗</a></p><p>Use your own figures. Nothing is uploaded or saved. Results are arithmetic, not valuations or professional advice.</p><div class="resource-grid"><form id="unit-tool"><h3>Price per acre</h3><label>Sale price ($)<input name="price" type="number" min="0" step="any" required></label><label>Acres<input name="acres" type="number" min="0.000001" step="any" required></label><button class="button button-dark">Calculate</button><output aria-live="polite"></output></form><form id="net-tool"><h3>Estimated seller proceeds</h3><label>Sale price ($)<input name="price" type="number" min="0" step="any" required></label><label>Seller-paid costs ($)<input name="costs" type="number" min="0" step="any" required></label><label>Taxes and other payoffs ($)<input name="payoffs" type="number" min="0" step="any" required></label><button class="button button-dark">Calculate</button><output aria-live="polite"></output></form></div></section>';
write('public/insights/index.html',page('Vacant Land Guides & Calculators','Explore practical vacant land selling and buying guides, price-per-acre and seller proceeds calculators, and official property research resources.','/insights/','<section class="resource-hero"><div class="wrap"><p class="eyebrow">PORT resources</p><h1>Vacant land guides<br>&amp; calculators.</h1><p>Explore <strong>vacant land buying and selling guides</strong>, property research, free calculators and <a href="/land-exchange/">land buyer demand by ZIP code</a>.</p><div class="hero-actions"><a class="button button-primary" href="/sell-land/">Sell land ↗</a><a class="button button-secondary" href="/buy-land/">Buy land ↗</a></div></div></section><div class="wrap resource-body"><div class="resource-filter"><label>Search guides<input id="guide-search" type="search" placeholder="Search by topic"></label><label>Category<select id="guide-category"><option value="">All topics</option>'+cats.map(c=>'<option>'+esc(c)+'</option>').join('')+'</select></label></div><p id="guide-count" role="status">'+items.length+' guides</p><div class="resource-grid" id="guides">'+items.map(card).join('')+'</div>'+tools+'</div><script defer src="/resources.js"></script>'));
for(const a of items){const url=link(a),cta=a.audience==='buy'?'/buy-land/':'/sell-land/',related=(topicLinks[a.slug]||[]).map(slug=>items.find(b=>b.slug===slug)).filter(Boolean);write('public'+url+'index.html',page(a.title,a.description,url,'<div class="wrap article-layout"><article class="resource-article"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/insights/">Resources</a> / '+esc(a.title)+'</nav><p class="eyebrow">'+esc(a.category)+'</p><h1>'+esc(a.title)+'</h1><p class="article-deck">'+esc(a.description)+'</p><p class="article-meta">PORT editorial desk · <time datetime="'+a.published+'">'+a.published+'</time>'+(a.updated&&a.updated!==a.published?' · Updated <time datetime="'+a.updated+'">'+a.updated+'</time>':'')+'</p><nav class="article-toc" aria-label="Contents"><strong>In this guide</strong>'+a.sections.map(([t],i)=>'<a href="#section-'+(i+1)+'">'+esc(t)+'</a>').join('')+'</nav>'+articleSections(a)+(a.sources.length?'<section><h2>Official references</h2>'+a.sources.map(([t,u])=>'<p><a href="'+esc(u)+'">'+esc(t)+' ↗</a></p>').join('')+'</section>':'')+relatedTopics(a)+ '<p class="article-meta">General educational information, not legal, tax, engineering or appraisal advice. Verify local requirements and parcel facts independently.</p><div class="article-cta"><h2>Ready to discuss land?</h2><p>Share your details with PORT. No commitment is required.</p><a class="button button-primary" href="'+cta+'">'+(a.audience==='buy'?'Share buying criteria':'Submit property details')+' ↗</a></div></article><aside><h2>Related guides</h2>'+related.map(card).join('')+'<a class="text-link" href="/insights/#unit-tool">Free calculators ↗</a></aside></div>',{'@context':'https://schema.org','@type':'Article',headline:a.title,description:a.description,datePublished:a.published,dateModified:a.updated||a.published,mainEntityOfPage:base+url,author:{'@type':'Organization',name:'PORT',url:base+'/about/'},publisher:{'@type':'Organization',name:'PORT',logo:{'@type':'ImageObject',url:base+'/port-wordmark.jpg'}},image:base+'/landscape.webp'}))}
const urls=['/','/land-offer-calculator/','/landowners/','/how-it-works/','/property-research/','/about/','/sell-land/','/buy-land/','/insights/','/land-exchange/','/privacy/','/terms/',...items.map(link)];const sitemap='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(u=>{const article=items.find(a=>link(a)===u),modified=article&&(article.updated||article.published);return '  <url><loc>'+base+u+'</loc>'+(modified?'<lastmod>'+modified+'</lastmod>':'')+'</url>';}).join('\n')+'\n</urlset>\n';write('public/sitemap.xml',sitemap);write('sitemap.xml',sitemap);

const exchangeSnapshot=validateSnapshot(JSON.parse(fs.readFileSync('content/exchange-public.json','utf8')),new Date().toISOString().slice(0,10));
write('public/exchange-markets.json',JSON.stringify(exchangeSnapshot)+'\n');
