export const sources = [
 {name:'RICARDO', host:'www.ricardocuisine.com', search:'/recherche?searchValue=', path:/^\/recettes\/\d+-/},
 {name:'Metro', host:'www.metro.ca', search:'/recettes-et-occasions/recettes/recherche?filter=', path:/^\/recettes-et-occasions\/recettes\/[\w-]+\/?$/},
 {name:'Recettes du Québec',host:'www.recettes.qc.ca',search:'/recettes/recherche?search%5Bquery%5D=',path:/^\/recettes\/recette\/[\w-]+\/?$/}
];
export function words(s){return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().split(/\s+/).filter(w=>w.length>2).map(w=>w.replace(/s$/,''))}
export function matches(term,text){const tokens=words(text);return words(term).some(w=>tokens.includes(w))}
export function links(html,source,term){
 const urls=new Set();for(const m of html.matchAll(/href\s*=\s*["']([^"'<>]+)["']/gi)){
  try{const u=new URL(m[1],'https://'+source.host);if(u.protocol==='https:'&&u.hostname===source.host&&source.path.test(u.pathname)&&!u.pathname.endsWith('/recherche')&&matches(term,u.pathname))urls.add(u.origin+u.pathname)}catch{}
 }return [...urls].slice(0,3)
}
export function readRecipe(html){
 function visit(x){if(!x||typeof x!=='object')return;
 if([x['@type']].flat().includes('Recipe')&&typeof x.name==='string'&&Array.isArray(x.recipeIngredient)&&x.recipeIngredient.length)return {name:x.name,ingredients:x.recipeIngredient.filter(v=>typeof v==='string').slice(0,60),portions:String(x.recipeYield||'')};
 for(const child of Object.values(x)){const result=visit(child);if(result)return result}}
 for(const m of html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){try{const r=visit(JSON.parse(m[1]));if(r)return r}catch{}}
}
