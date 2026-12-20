import {test} from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs';
const code=fs.readFileSync(new URL('../public/recipe-card.js',import.meta.url),'utf8');
function fixture(allow=true,text=''){
 const field={value:text},status={textContent:''};
 const c={recipes:[{name:'A',url:'u1'},{name:'B'}],state:{},field,status,
  window:{canModifyRecipes:()=>allow,recipeEditBlockedReason:()=>'Lecture seule.'},
  isRecipeDeleted:()=>false,recipeIdentity:i=>c.recipes[i].url||c.recipes[i].name,esc:s=>String(s).replace(/</g,'&lt;'),
  save(){c.saves=(c.saves||0)+1},
  document:{getElementById(id){return id==='recipeCommentText'?field:id==='recipeCommentStatus'?status:null}}};
 vm.createContext(c);vm.runInContext(code,c);return c;
}
test('a comment is saved per recipe and reloaded in the card',()=>{const c=fixture(true,'Ajouter plus de sel.');c.saveRecipeComment(0);assert.equal(c.state.recipeComments.u1,'Ajouter plus de sel.');assert.equal(c.saves,1);assert.equal(c.recipeComment(1),'');assert.match(c.recipeCommentsMarkup(0),/Ajouter plus de sel\./)});
test('comments are escaped in the markup',()=>{const c=fixture();c.state.recipeComments={u1:'<b>x</b>'};assert.doesNotMatch(c.recipeCommentsMarkup(0),/<b>x/)});
test('an empty or whitespace comment removes the entry',()=>{const c=fixture(true,'   ');c.state.recipeComments={u1:'ancien'};c.saveRecipeComment(0);assert.equal(Object.hasOwn(c.state.recipeComments,'u1'),false)});
test('unchanged text does not trigger a save',()=>{const c=fixture(true,'idem');c.state.recipeComments={u1:'idem'};c.saveRecipeComment(0);assert.equal(c.saves,undefined)});
test('read-only access explains why and saves nothing',()=>{const c=fixture(false,'texte');c.saveRecipeComment(0);assert.equal(c.status.textContent,'Lecture seule.');assert.equal(c.saves,undefined);assert.equal(c.state.recipeComments,undefined)});
test('a failed save restores the previous comments',()=>{const c=fixture(true,'nouveau');c.state.recipeComments={u1:'ancien'};c.save=()=>{throw Error('quota')};c.saveRecipeComment(0);assert.equal(c.state.recipeComments.u1,'ancien');assert.match(c.status.textContent,/impossible/)});
