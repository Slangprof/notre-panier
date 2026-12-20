import {test} from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs';
const code=fs.readFileSync(new URL('../public/recipe-card.js',import.meta.url),'utf8');
function fixture(allowed=true){
 const field={value:'',defaultValue:''},status={textContent:''};
 const c={state:{},window:{canModifyRecipes:()=>allowed},recipeIdentity:i=>['recette-A','recette-B'][i],isRecipeDeleted:()=>false,esc:s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),save(){c.stored=JSON.stringify(c.state)},document:{getElementById(id){return id==='recipeCommentText'?field:status}}};
 vm.createContext(c);vm.runInContext(code,c);return {c,field,status};
}
test('comments preserve multiline text per recipe, persist on reopening and are editable or removable',()=>{
 const {c,field}=fixture();field.value='Excellent !\nMoins de sel.';c.saveRecipeComment(0);assert.equal(c.recipeComment(1),'');
 c.state=JSON.parse(c.stored);assert.equal(c.recipeComment(0),'Excellent !\nMoins de sel.');
 field.value='Autre commentaire';c.saveRecipeComment(1);assert.equal(c.recipeComment(0),'Excellent !\nMoins de sel.');
 field.value='';c.saveRecipeComment(0);assert.equal(c.recipeComment(0),'');assert.equal(c.recipeComment(1),'Autre commentaire');
});
test('comment is escaped in markup and reader cannot save',()=>{
 const {c,field}=fixture(false);c.state={recipeComments:{'recette-A':'</textarea><script>bad</script>'}};field.value='overwrite';c.saveRecipeComment(0);assert.match(c.recipeCommentMarkup(0),/&lt;\/textarea&gt;/);assert.match(c.recipeCommentMarkup(0),/readonly/);assert.equal(c.stored,undefined);
});
test('failed storage does not overwrite the previous comment',()=>{
 const {c,field,status}=fixture();c.state={recipeComments:{'recette-A':'avant'}};c.save=()=>{throw Error('quota')};field.value='après';c.saveRecipeComment(0);assert.equal(c.recipeComment(0),'avant');assert.match(status.textContent,/impossible/);
});
