import {test} from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs';
const html=fs.readFileSync(new URL('../public/app.html',import.meta.url),'utf8');
const code=html.slice(html.indexOf('function isRecipeDeleted'),html.indexOf('function recipeOrigin'));
function fixture(allow=true){
 const panel={hidden:true,querySelector(){return {focus(){}}}},status={textContent:''};
 const c={recipes:[{name:'A'},{name:'B'},{name:'C'},{name:'A'}],panel,status,closed:false,
  state:{menu:[0,1,2],plannedDesserts:[{recipe:0},{recipe:2}],weeks:{old:{menu:[1,0,2],plannedDesserts:[{recipe:3}]}},list:[{name:'Lait',q:'2'}]},
  window:{canModifyRecipes:()=>allow,recipeEditBlockedReason:()=>'Accès en lecture seule.'},
  save(){c.saved=true},render(){},
  document:{getElementById(id){return id==='recipeDeleteConfirm'?panel:id==='recipeDeleteStatus'?status:{close(){c.closed=true}}}}};
 vm.createContext(c);vm.runInContext(code,c);return c;
}
test('the delete button opens an in-page confirmation and deletes nothing yet',()=>{const c=fixture();c.deleteRecipe(0);assert.equal(c.panel.hidden,false);assert.equal(c.state.deletedRecipeKeys,undefined);assert.equal(c.saved,undefined)});
test('confirming persists identity, removes matching selections and leaves other indexes/list intact',()=>{const c=fixture();c.deleteRecipe(0);c.confirmRecipeDeletion(0);assert.deepEqual(Array.from(c.state.menu),[null,1,2]);assert.deepEqual(Array.from(c.state.weeks.old.menu),[1,null,2]);assert.equal(c.state.weeks.old.plannedDesserts.length,0);assert.equal(c.state.plannedDesserts[0].recipe,2);assert.equal(c.recipes[2].name,'C');assert.equal(c.state.list[0].q,'2');assert.equal(c.isRecipeDeleted(3),true);assert.equal(c.saved,true);assert.equal(c.closed,true);const reloaded=fixture();reloaded.state=JSON.parse(JSON.stringify(c.state));assert.equal(reloaded.isRecipeDeleted(0),true)});
test('cancelling closes the confirmation without deleting',()=>{const c=fixture();c.deleteRecipe(0);c.cancelRecipeDeletion();assert.equal(c.panel.hidden,true);assert.equal(c.state.deletedRecipeKeys,undefined);assert.equal(c.saved,undefined)});
test('read-only access shows a message and cannot delete',()=>{const c=fixture(false);c.deleteRecipe(0);assert.equal(c.status.textContent,'Accès en lecture seule.');assert.equal(c.panel.hidden,true);c.confirmRecipeDeletion(0);assert.equal(c.state.deletedRecipeKeys,undefined);assert.equal(c.saved,undefined)});
test('state from another household does not inherit deletions',()=>{const c=fixture();c.deleteRecipe(0);c.confirmRecipeDeletion(0);c.state={menu:[0],plannedDesserts:[]};assert.equal(c.isRecipeDeleted(0),false)});
