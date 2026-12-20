import {test} from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs';
const script=fs.readFileSync(new URL('../public/shared-sync.js',import.meta.url),'utf8');
async function setup(role, {preferredId}={}){
 const stored=new Map(preferredId?[['panier-active-household',preferredId]]:[]);
 const writes=[];
 const header={appendChild(){}},button={addEventListener(){}};
 const households=role?[{id:'one',role,name:'Un'},{id:'two',role,name:'Deux'}]:[];
 const context={window:{},state:{menu:[],list:[],recipeComments:{}},save(){},render(){},pruneDeletedRecipeSelections(){},refreshRecipeAccess(){},
  localStorage:{getItem:k=>stored.get(k)||null,setItem:(k,v)=>stored.set(k,v)},
  document:{getElementById(id){if(id==='householdHeaderSlot')return header;if(id==='householdNavButton')return button;return null;},hidden:false},
  setTimeout(fn){writes.push(fn);return writes.length},clearTimeout(){},setInterval(){},
  fetch:async(url,options)=>{
   if(url==='/api/bootstrap')return role?{ok:true,json:async()=>({households,activeHouseholdId:'one',state:{payload:{menu:[],list:[]},version:3}})}:{ok:false,status:401,json:async()=>({})};
   return {ok:true,json:async()=>options?.method==='PUT'?{version:4}:{payload:{menu:[],list:[],recipeComments:{B:'chez le deuxième foyer'}},version:4}};
  }
 };
 vm.createContext(context);vm.runInContext(script,context);
 assert.equal(context.window.canModifyRecipes(),false,'disabled while loading');
 await new Promise(resolve=>setImmediate(resolve));
 return context;
}
test('owner and member rights are available without opening household manager',async()=>{
 for(const role of ['owner','member']){const c=await setup(role);assert.equal(c.window.canModifyRecipes(),true);c.state.recipeComments={A:'commentaire'};c.save();}
});
test('viewer cannot edit recipes and anonymous browser retains local edit mode',async()=>{
 assert.equal((await setup('viewer')).window.canModifyRecipes(),false);
 assert.equal((await setup(null)).window.canModifyRecipes(),true);
});
test('preferred alternate household loads its own data before editing is enabled',async()=>{
 const c=await setup('owner',{preferredId:'two'});
 assert.equal(c.window.canModifyRecipes(),true);
 assert.equal(c.state.recipeComments.B,'chez le deuxième foyer');
});
