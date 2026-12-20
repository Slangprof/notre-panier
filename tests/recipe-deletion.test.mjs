import {test} from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs';
const html=fs.readFileSync(new URL('../public/app.html',import.meta.url),'utf8');
const code=html.slice(html.indexOf('function isRecipeDeleted'),html.indexOf('function recipeOrigin'));
function fixture(allow=true){
 const panel={hidden:true,querySelector(){return {focus(){}}}};
 const c={recipes:[{name:'A'},{name:'B'},{name:'C'},{name:'A'}],state:{menu:[0,1,2],lunchMenu:[1,3],plannedDesserts:[{recipe:0},{recipe:2}],weeks:{old:{menu:[1,0,2],lunchMenu:[3,2],plannedDesserts:[{recipe:3}]}},list:[{name:'Lait',q:'2'}]},window:{canModifyRecipes:()=>allow},save(){c.saved=true},render(){},document:{getElementById(id){return id==='recipeDeleteConfirm'?panel:{close(){}}},querySelector(){return {focus(){}}}}};
 c.panel=panel;vm.createContext(c);vm.runInContext(code,c);return c;
}
test('deletion requires explicit inline confirmation, persists identity, removes matching selections and leaves other indexes/list intact',()=>{
 const c=fixture();c.deleteRecipe(0,true);assert.equal(c.saved,undefined);c.deleteRecipe(0);assert.equal(c.panel.hidden,false);assert.equal(c.saved,undefined);c.deleteRecipe(0,true);
 assert.deepEqual(Array.from(c.state.menu),[null,1,2]);assert.deepEqual(Array.from(c.state.lunchMenu),[1,null]);assert.deepEqual(Array.from(c.state.weeks.old.menu),[1,null,2]);assert.deepEqual(Array.from(c.state.weeks.old.lunchMenu),[null,2]);assert.equal(c.state.weeks.old.plannedDesserts.length,0);assert.equal(c.state.plannedDesserts[0].recipe,2);assert.equal(c.recipes[2].name,'C');assert.equal(c.state.list[0].q,'2');assert.equal(c.isRecipeDeleted(3),true);assert.equal(c.saved,true);const reloaded=fixture();reloaded.state=JSON.parse(JSON.stringify(c.state));assert.equal(reloaded.isRecipeDeleted(0),true);
});
test('cancel and reader access cannot delete',()=>{
 const cancelled=fixture();cancelled.deleteRecipe(0);cancelled.cancelRecipeDeletion();cancelled.deleteRecipe(0,true);assert.equal(cancelled.state.deletedRecipeKeys,undefined);
 const reader=fixture(false);reader.deleteRecipe(0);reader.deleteRecipe(0,true);assert.equal(reader.panel.hidden,true);assert.equal(reader.saved,undefined);
});
test('state from another household does not inherit deletions',()=>{const c=fixture();c.deleteRecipe(0);c.deleteRecipe(0,true);c.state={menu:[0],plannedDesserts:[]};assert.equal(c.isRecipeDeleted(0),false)});
