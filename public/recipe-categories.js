const recipeSections = [
  'Brunchs et déjeuners', 'Bouchées et entrées', 'Soupes et potages', 'Salades',
  'Lunchs', 'Plats principaux', 'Accompagnements', 'Sauces, condiments et assaisonnements',
  'Collations', 'Desserts', 'Boissons et cocktails'
];
const recipeCategoryChoices = [...recipeSections, 'Santé'];
const mealCategories = {
  Entrée: 'Bouchées et entrées', Déjeuner: 'Brunchs et déjeuners', Dessert: 'Desserts',
  Collation: 'Collations', Accompagnement: 'Accompagnements', Souper: 'Plats principaux', Lunch: 'Lunchs'
};

function defaultRecipeSection(recipe) {
  const name = recipe.name;
  if (/^(?:Soupe |Potage |Crème de (?:poireaux|brocoli)|Velouté |Gaspacho$)/i.test(name)) return 'Soupes et potages';
  if (/^(?:Salade |Mesclun )/i.test(name)) return 'Salades';
  if (/^(?:Sauce |Ketchup |Épices |Assaisonnement |Salsa maison|Herbes salées|Mélange d’épices|Beurre aux pommes|Chutney )/i.test(name)) {
    return 'Sauces, condiments et assaisonnements';
  }
  if (/^(?:Les Nems |Houmous |Fromage en grains frit)/i.test(name)) return 'Bouchées et entrées';
  if (name.startsWith('Pitas grillés')) return 'Lunchs';
  return mealCategories[recipe.category] || 'Plats principaux';
}

function recipeCategories(i) {
  const saved = state.recipeCategories?.[recipeIdentity(i)];
  if (Array.isArray(saved)) return saved.filter(category => recipeCategoryChoices.includes(category));
  return [defaultRecipeSection(recipes[i])];
}

function recipeSectionsMarkup(entries, expand = false) {
  if (!entries.length) return '<p>Aucune recette trouvée.</p>';
  const previouslyOpen = new Set(Array.from(document.querySelectorAll('#recipeGrid details[open]'), el => el.dataset.section));
  const groups = new Map(recipeSections.map(section => [section, []]));
  for (const {r, i} of entries) {
    const section = recipeCategories(i).find(category => groups.has(category)) || defaultRecipeSection(r);
    groups.get(section).push({r, i});
  }
  return Array.from(groups, ([section, rows]) => {
    if (!rows.length) return '';
    const open = expand || previouslyOpen.has(section) ? ' open' : '';
    return `<details class="recipe-section" data-section="${esc(section)}"${open}><summary><h2>${esc(section)}</h2><span>${rows.length} ${rows.length === 1 ? 'recette' : 'recettes'}</span></summary><div class="week recipe-section-grid">${rows.map(({r,i}) => card(r,i,false)).join('')}</div></details>`;
  }).join('');
}

function recipeIsHealthy(i){return recipeCategories(i).includes('Santé')}
function recipeCategoryBadges(i){return recipeCategories(i).map(x=>`<span class="recipe-category-tag ${x==='Santé'?'healthy':''}">${esc(x)}</span>`).join('')}
function categoryFilterMarkup(){return `<select id="recipeCategoryFilter" aria-label="Catégorie de recettes" onchange="filterRecipes()"><option value="all">Toutes les catégories</option>${recipeCategoryChoices.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join('')}</select>`}
function recipeCategoryEditorMarkup(i){return `<details class="recipe-category-editor no-print"><summary>Classer cette recette <span>· plusieurs choix possibles</span></summary><fieldset><legend>Catégories de cette recette</legend>${recipeCategoryChoices.map(x=>`<label><input type="checkbox" aria-label="Classer dans ${esc(x)}" ${recipeCategories(i).includes(x)?'checked':''} onchange="setRecipeCategory(${i},this.value,this.checked)" value="${esc(x)}"><span>${esc(x)}</span></label>`).join('')}</fieldset><p class="category-save-status" role="status"></p></details>`}
function setRecipeCategory(i,category,checked){if(!recipeCategoryChoices.includes(category))return;let cats=recipeCategories(i);state.recipeCategories=state.recipeCategories||{};state.recipeCategories[recipeIdentity(i)]=checked?[...new Set([...cats,category])]:cats.filter(x=>x!==category);save();document.querySelectorAll('[data-recipe-categories]').forEach(el=>{let index=Number(el.dataset.recipeCategories);if(recipeIdentity(index)===recipeIdentity(i))el.innerHTML=recipeCategoryBadges(index)});document.querySelectorAll('[data-rating-index]').forEach(el=>{let index=Number(el.dataset.ratingIndex);if(recipeIdentity(index)===recipeIdentity(i))el.innerHTML=ratingHeartIcon(recipeRating(index),index)});let status=document.querySelector('#detail .category-save-status');if(status)status.textContent='Catégories enregistrées.';if(document.getElementById('recipeGrid'))filterRecipes()}
