import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {links,sources,readRecipe} from '../lib/recipe-discovery.mjs';
test('publisher discovery reads recipe graphs and keeps only matching source links',()=>{
 for(const s of sources){
 const path=s===sources[0]?'/recettes/123-chou':s===sources[1]?'/recettes-et-occasions/recettes/chou':'/recettes/recette/chou';
 assert.deepEqual(links('<a href="'+path+'"><a href="https://example.org'+path+'">',s,'chou'),['https://'+s.host+path]);
 }
 assert.equal(readRecipe('<script type="application/ld+json">{"@graph":[{"@type":"Recipe","name":"Test","recipeIngredient":["1 chou"],"recipeYield":4}]}</script>').portions,'4');
});
test('offline publishers still suggest recipes from prioritized pantry contents',async()=>{
 const panel={}, c={document:{getElementById:()=>panel},state:{inventory:[{name:'Celeri',quantity:4,priority:true},{name:'Chou',quantity:1}]},plannerOffers:()=>[],weeklyFavorites:()=>[],localISO:()=>'2026-11-20',esc:String,fetch:async()=>{throw Error()}};
 vm.createContext(c);vm.runInContext(fs.readFileSync('public/recipe-discovery.js','utf8'),c);
 await c.discoverPublisherRecipes();
 for(const text of ['RICARDO','Metro','Recettes du Québec','Celeri (prioritaire)','Aucune fiche en direct'])assert.ok(panel.innerHTML.includes(text));
});
