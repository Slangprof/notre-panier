/* Pure grocery planning calculations. No network, DOM or automatic stock mutations. */
(function(root){
 const round=n=>Math.round((n+Number.EPSILON)*100)/100;
 const key=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/œ/g,'oe').replace(/[’']/g,' ').replace(/\s+/g,' ').trim();
 const units={g:['mass',1,'g'],kg:['mass',1000,'g'],ml:['volume',1,'ml'],l:['volume',1000,'ml'],litre:['volume',1000,'ml'],litres:['volume',1000,'ml'],lb:['mass',453.59237,'g'],unite:['count',1,'unité'],unites:['count',1,'unité'],'':['count',1,'unité'],gousse:['gousses',1,'gousse'],gousses:['gousses',1,'gousse'],bouquet:['bouquets',1,'bouquet'],bouquets:['bouquets',1,'bouquet'],conserve:['conserves',1,'conserve'],conserves:['conserves',1,'conserve'],'c. a the':['volume',5,'ml'],'c. a soupe':['volume',15,'ml'],tasse:['volume',250,'ml'],tasses:['volume',250,'ml']};
 function amount(n,u){const def=units[key(u)];return Number.isFinite(n)&&n>=0&&def?{n:n*def[1],dimension:def[0],unit:def[2]}:null}
 function quantity(s){const parts=String(s||'').replace(/½/g,'0.5').replace(/¼/g,'0.25').replace(/¾/g,'0.75').split(/\s+\+\s+/);let sum=null;for(const p of parts){const m=p.trim().replace(',','.').match(/^(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+))?\s*(.*?)$/);if(!m||m[2]==='0')return null;const x=amount(Number(m[1])/(Number(m[2])||1),m[3]);if(!x||sum&&sum.dimension!==x.dimension)return null;sum=sum?{...sum,n:sum.n+x.n}:x}return sum}
 function quantityText(a){return a?`${+a.n.toFixed(3)} ${a.unit}`:'À préciser'}
 function purchase(q,offer){const need=typeof q==='string'?quantity(q):q,pack=amount(Number(offer.quantity),offer.unit);if(!need||!pack||!pack.n||need.dimension!==pack.dimension)return {ok:false,reason:'Quantité ou unité non comparable'};if(!Number.isFinite(offer.price)||offer.price<=0)return {ok:false,reason:'Prix manquant'};const continuous=offer.sellingMode==='weight';if(continuous&&!['mass','volume'].includes(pack.dimension))return {ok:false,reason:'Vente au poids ou au volume à vérifier'};const packs=continuous?need.n/pack.n:Math.ceil((need.n-1e-9)/pack.n);return {ok:true,packs,continuous,cost:round(packs*offer.price),acquired:{...pack,n:packs*pack.n},surplus:Math.max(0,packs*pack.n-need.n)}}
 function netNeed(item,stock,date){const need=quantity(item.q);if(!need)return {...item,needed:null,remaining:null,stockUsed:0,reason:'Quantité à préciser'};const relevant=stock.filter(s=>key(s.name)===key(item.name)&&(!s.date||s.date>=date));let available=0;for(const s of relevant){const a=amount(Number(s.quantity),s.unit);if(a?.dimension===need.dimension)available+=a.n}return {...item,needed:need,remaining:{...need,n:Math.max(0,need.n-available)},stockUsed:Math.min(need.n,available)}}
 function combinations(stores,max){const out=[];function walk(start,arr){if(arr.length)out.push(arr);if(arr.length>=max)return;for(let i=start;i<stores.length;i++)walk(i+1,[...arr,stores[i]])}walk(0,[]);return out}
 function scenarios(items,offers,stores,prefs){
  if(stores.length>8)return [];
  const choices=combinations(stores,Math.min(prefs.maxStores||1,stores.length)),out=[];
  for(const names of choices)for(const withMatch of [false,true]){
   if(withMatch&&(!prefs.includeMaxi||!names.includes('Maxi')))continue;
   const rows=items.map(item=>{const options=offers.filter(o=>names.includes(o.purchaseStore||o.store)&&key(o.name)===key(item.name)&&(!o.potentialMatch||withMatch)&&(!o.substitution||prefs.allowSubstitutions)).map(o=>({offer:o,...purchase(item.remaining||item.q,o)})).filter(x=>x.ok).sort((a,b)=>a.cost-b.cost||Number(!!a.offer.potentialMatch)-Number(!!b.offer.potentialMatch)||a.surplus-b.surplus);return {...item,choice:options[0]||null}});
   const used=[...new Set(rows.filter(r=>r.choice).map(r=>r.choice.offer.purchaseStore||r.choice.offer.store))].sort();
   const missing=rows.filter(r=>!r.choice),subtotal=round(rows.reduce((s,r)=>s+(r.choice?.cost||0),0)),trip=round(Math.max(0,used.length-1)*(prefs.extraTripCost||0));
   const potential=rows.some(r=>r.choice?.offer.potentialMatch),id=names.join('|')+(withMatch?'|match':'');
   const signature=JSON.stringify(rows.map(r=>[r.key||key(r.name),r.choice?.offer.id,r.choice?.offer.purchaseStore,r.choice?.cost]));
   if(out.some(s=>s.signature===signature))continue;
   out.push({id,names:used,requestedStores:names,rows,missing:missing.map(r=>r.name),subtotal,trip,total:round(subtotal+trip),complete:!missing.length,potential,signature});
  }
  const single=out.filter(s=>s.complete&&!s.potential&&s.names.length<=1).sort((a,b)=>a.total-b.total)[0];
  return out.map(s=>({...s,savings:single&&s.complete?round(single.total-s.total):null,worthExtra:s.names.length<=1||!!single&&s.complete&&round(single.total-s.total)>=(prefs.minExtraSaving||0),overBudget:Number(prefs.budget)>0&&s.total>Number(prefs.budget)})).sort((a,b)=>Number(b.complete)-Number(a.complete)||a.missing.length-b.missing.length||a.total-b.total);
 }
 function consume(stock,needs,date){const copy=stock.map(s=>({...s})),missing=[];for(const item of needs){const q=quantity(item.q);if(!q){missing.push(item.name+' : quantité à préciser');continue}let left=q.n;const matches=copy.filter(s=>key(s.name)===key(item.name)&&(!s.date||s.date>=date)&&amount(Number(s.quantity),s.unit)?.dimension===q.dimension).sort((a,b)=>Number(!!b.priority)-Number(!!a.priority)||(a.date||'9999').localeCompare(b.date||'9999'));for(const s of matches){const a=amount(Number(s.quantity),s.unit);const take=Math.min(left,a.n),factor=a.n/s.quantity||1;s.quantity=+Math.max(0,s.quantity-take/factor).toFixed(6);left-=take;if(left<=1e-8)break}if(left>1e-8)missing.push(item.name+' : manque '+quantityText({...q,n:left}))}return {stock:copy,missing}}
 root.PanierEngine={round,key,amount,quantity,quantityText,purchase,netNeed,scenarios,consume};
})(typeof globalThis!=='undefined'?globalThis:this);
