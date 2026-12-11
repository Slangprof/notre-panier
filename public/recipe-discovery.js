// Verified publisher references also work when a live search returns no usable recipe.
const publisherRecipes=[
 {source:'RICARDO',name:'Salade de chou crémeuse',url:'https://www.ricardocuisine.com/recettes/3426-salade-de-chou-cremeuse',portions:'2 litres',ingredients:['1,5 L de chou','250 ml de céleri','60 ml d’oignon','180 ml de mayonnaise'],excerpt:true},
 {source:'Metro',name:'Salade du maraîcher aux deux pommes',url:'https://www.metro.ca/recettes-et-occasions/recettes/salade-du-maraicher-aux-deux-pommes',portions:'',ingredients:['4 branches de céleri','4 pommes','250 ml de cheddar','30 ml de pacanes'],excerpt:true},
 {source:'Recettes du Québec',name:'Salade de chou maison de Alain',url:'https://www.recettes.qc.ca/recettes/recette/salade-de-chou-maison-de-alain',portions:'8',ingredients:['½ chou blanc','1 carotte','1 oignon','vinaigre blanc'],excerpt:true},
 {source:'RICARDO',name:'Risotto à la courge sans produits laitiers',url:'https://www.ricardocuisine.com/recettes/10429-risotto-a-la-courge-sans-produits-laitiers',portions:'4',ingredients:['1 courge Butternut','1 oignon','1,25 litre de bouillon de poulet'],excerpt:true},
 {source:'Metro',name:'Zitis à la courge et aux champignons au four',url:'https://www.metro.ca/recettes-et-occasions/recettes/zitis-a-la-courge-et-aux-champignons-au-four',portions:'4',ingredients:['750 ml de courge musquée','225 g de champignons','142 g d’épinards','3 gousses d’ail','750 ml de zitis'],excerpt:true},
 {source:'Recettes du Québec',name:'Potage à la courge musquée (butternut)',url:'https://www.recettes.qc.ca/recettes/recette/potage-a-la-courge-musquee-butternut-198310',portions:'8',ingredients:['1 courge musquée (butternut)','1 gros oignon','1 gousse d’ail','1,5 L de bouillon de poulet','gingembre'],excerpt:true}
];
function ingredientTokens(s){return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().split(/[^a-z]+/).filter(w=>w.length>2&&!['des','aux','les','frais','fraiche','pour','avec'].includes(w)).map(w=>w.replace(/s$/,''))}
function ingredientMention(name,lines){const tokens=ingredientTokens(name);return tokens.length&&lines.some(line=>{const have=ingredientTokens(line);return tokens.every(w=>have.includes(w))||(tokens.includes('butternut')&&have.includes('courge')&&have.includes('musquee'))})}
function discoveryStock(){const today=localISO();return state.inventory.filter(s=>s.quantity>0&&(!s.date||s.date>=today)).sort((a,b)=>Number(!!b.priority)-Number(!!a.priority)||(a.date||'9999').localeCompare(b.date||'9999'))}
function discoveryOffers(){const brands=new Set(weeklyFavorites().map(b=>b.enseigne));return plannerOffers().filter(o=>!o.potentialMatch&&brands.has(o.store)&&o.postal===currentPostal())}
function publisherResults(rows,stock,offers){
 const ranked=rows.map(r=>{
 const used=stock.filter(s=>ingredientMention(s.name,r.ingredients));
 const deals=offers.filter(o=>ingredientMention(o.name,r.ingredients)&&!used.some(s=>PE.key(s.name)===PE.key(o.name)));
 return {r,used,deals,score:used.length+used.filter(s=>s.priority||s.date).length*3+deals.length}
 }).filter(x=>x.score).sort((a,b)=>b.score-a.score);
 return ranked.map(({r,used,deals})=>`<article class="planner-panel"><small>${esc(r.source)} · ${r.excerpt?'Référence enregistrée':'Recherche en ligne'}</small><h3><a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.name)}</a></h3>${r.portions?`<p>Rendement indiqué : ${esc(r.portions)}</p>`:''}<p>${used.map(s=>esc(s.name)+(s.priority?' (prioritaire)':s.date?' ('+esc(s.date)+')':'')).join(', ')}</p>${deals.length?`<p>Offres vérifiées : ${deals.map(o=>esc(o.name)+' · '+esc(o.store)+' '+priceMoney(o.price)).join(', ')}</p>`:''}<details><summary>${r.excerpt?'Quelques ingrédients vérifiés':'Ingrédients de la recette'}</summary><ul>${r.ingredients.map(i=>'<li>'+esc(i)+'</li>').join('')}</ul></details></article>`).join('');
}
async function discoverPublisherRecipes(){
 const panel=document.getElementById('publisherResults');if(!panel)return;
 const stock=discoveryStock(),offers=discoveryOffers(),terms=[...new Set([...stock.map(s=>s.name),...offers.map(o=>o.name)])];
 if(!terms.length){panel.textContent='Ajoutez un aliment en stock ou un spécial vérifié dans vos magasins favoris.';return}
 panel.innerHTML=publisherResults(publisherRecipes,stock,offers)+'<p role="status">Recherche en cours…</p>';
 const found=new Map(publisherRecipes.map(r=>[r.url,r]));
 await Promise.all(terms.slice(0,2).map(async term=>{try{
 const response=await fetch('/api/recipe-discovery?aliment='+encodeURIComponent(term));
 if(response.ok)for(const source of await response.json())for(const r of source.rows)found.set(r.url,r);
 }catch{}}));
 const cards=publisherResults([...found.values()],stock,offers);
 const online=[...found.values()].filter(r=>!r.excerpt).map(r=>r.source);
 const absent=[...new Set(publisherRecipes.map(r=>r.source))].filter(s=>!online.includes(s));
 panel.innerHTML=(cards||'<p>Aucune recette correspondante.</p>')+(absent.length?'<small>Aucune fiche en direct obtenue de '+esc(absent.join(', '))+' pour cette recherche.</small>':'');
}

// Keep publisher suggestions below the user's saved recipes.
let publisherSearchTimer;
let publisherSearchRequest;
function searchLibraryPublishers(){
 clearTimeout(publisherSearchTimer);
 publisherSearchRequest?.abort();
 const term=(document.getElementById('recipeSearch')?.value||'').trim();
 let panel=document.getElementById('libraryPublisherResults');
 if(!panel){
  panel=document.createElement('section');
  panel.id='libraryPublisherResults';
  document.getElementById('recipeGrid')?.after(panel);
 }
 panel.innerHTML='';
 if(term.length<2)return;
 panel.innerHTML='<h2>Idées sur nos sites de recettes</h2><p role="status">Recherche en cours…</p>';
 publisherSearchTimer=setTimeout(async()=>{
  const controller=new AbortController();
  publisherSearchRequest=controller;
  const searches=[
   ['RICARDO','https://www.ricardocuisine.com/recherche?searchValue='],
   ['Metro','https://www.metro.ca/recettes-et-occasions/recettes/recherche?filter='],
   ['Recettes du Québec','https://www.recettes.qc.ca/recettes/recherche?search%5Bquery%5D=']
  ];
  try{
   const response=await fetch('/api/recipe-discovery?aliment='+encodeURIComponent(term),{signal:controller.signal});
   if(!response.ok)throw Error('Recherche indisponible');
   const sources=await response.json();
   if(controller.signal.aborted||!panel.isConnected)return;
   const saved=new Set(recipes.flatMap(r=>[r.sourceUrl,r.url]).filter(Boolean));
   const seen=new Set();
   const rows=sources.flatMap(s=>s.rows||[]).filter(r=>{
    if(saved.has(r.url)||seen.has(r.url))return false;
    seen.add(r.url);return true;
   });
   panel.innerHTML='<h2>Idées sur nos sites de recettes</h2>'+
    (rows.length?'<div class="week">'+rows.map(r=>'<article class="planner-panel"><small>'+esc(r.source)+'</small><h3><a href="'+esc(r.url)+'" target="_blank" rel="noopener noreferrer">'+esc(r.name)+'</a></h3></article>').join('')+'</div>':'<p>Aucune fiche obtenue en direct pour cette recherche.</p>')+
    '<p>'+searches.filter(([name])=>!rows.some(r=>r.source===name)).map(([name,url])=>'<a href="'+url+encodeURIComponent(term)+'" target="_blank" rel="noopener noreferrer">Rechercher « '+esc(term)+' » sur '+name+'</a>').join(' · ')+'</p>';
  }catch(error){
   if(controller.signal.aborted||!panel.isConnected)return;
   panel.innerHTML='<h2>Idées sur nos sites de recettes</h2><p>La recherche en direct est temporairement indisponible.</p><p>'+searches.map(([name,url])=>'<a href="'+url+encodeURIComponent(term)+'" target="_blank" rel="noopener noreferrer">Rechercher sur '+name+'</a>').join(' · ')+'</p>';
  }
 },400);
}
