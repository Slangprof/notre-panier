import {getChatGPTUser} from '@/app/chatgpt-auth';
import {sources,links,readRecipe} from '@/lib/recipe-discovery.mjs';
export const dynamic='force-dynamic';
const cache=new Map<string,{until:number,value:unknown}>();
async function page(url:string){
 const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(5500)});
 if(!r.ok)throw Error();return (await r.text()).slice(0,4000000);
}
export async function GET(req:Request){
 if(!await getChatGPTUser())return Response.json({}, {status:401});
 const term=(new URL(req.url).searchParams.get('aliment')||'').trim();
 if(!term||term.length>120)return Response.json({}, {status:400});
 const cached=cache.get(term);if(cached&&cached.until>Date.now())return Response.json(cached.value);
 const result=await Promise.all(sources.map(async s=>{
 try{const html=await page('https://'+s.host+s.search+encodeURIComponent(term));
 const rows=await Promise.all(links(html,s,term).map(async url=>{try{const recipe=readRecipe(await page(url));return recipe?{...recipe,url,source:s.name}:null}catch{return null}}));
 return {source:s.name,rows:rows.filter(Boolean)}}catch{return {source:s.name,rows:[]}}
 }));
 if(cache.size>=100)cache.delete(cache.keys().next().value!);
 cache.set(term,{until:Date.now()+(result.some(s=>s.rows.length)?3600000:60000),value:result});return Response.json(result);
}
