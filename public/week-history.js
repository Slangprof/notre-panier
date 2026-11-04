(function(){
  const storageKey='panier-v1';
  const currentWeekKey=weekMonday(new Date());
  const originalRender=render;
  let selectedWeekKey=currentWeekKey;

  function weekMonday(date){
    const value=new Date(date.getFullYear(),date.getMonth(),date.getDate());
    const day=(value.getDay()+6)%7;
    value.setDate(value.getDate()-day);
    return [value.getFullYear(),String(value.getMonth()+1).padStart(2,'0'),String(value.getDate()).padStart(2,'0')].join('-');
  }

  function blankWeek(){
    return {menu:Array(7).fill(null),portions:Array(7).fill(3),plannedDesserts:[]};
  }

  function snapshot(){
    return {
      menu:Array.isArray(state.menu)?state.menu.slice(0,7):blankWeek().menu,
      portions:Array.isArray(state.portions)?state.portions.slice(0,7):blankWeek().portions,
      plannedDesserts:Array.isArray(state.plannedDesserts)?JSON.parse(JSON.stringify(state.plannedDesserts)):[]
    };
  }

  function normalizeWeek(value){
    const fallback=blankWeek();
    return {
      menu:Array.isArray(value?.menu)?value.menu.slice(0,7):fallback.menu,
      portions:Array.isArray(value?.portions)?value.portions.slice(0,7):fallback.portions,
      plannedDesserts:Array.isArray(value?.plannedDesserts)?value.plannedDesserts:[]
    };
  }

  function loadWeek(value){
    const week=normalizeWeek(value);
    state.menu=week.menu;
    state.portions=week.portions;
    state.plannedDesserts=week.plannedDesserts;
  }

  function migrateWeeks(){
    state.weeks=state.weeks||{};
    const legacyKey=state.activeWeekStart||state.weekStart||currentWeekKey;
    if(!state.weeks[legacyKey])state.weeks[legacyKey]=snapshot();
    if(legacyKey!==currentWeekKey){
      state.weeks[legacyKey]=snapshot();
      if(!state.weeks[currentWeekKey])state.weeks[currentWeekKey]=blankWeek();
      loadWeek(state.weeks[currentWeekKey]);
    }else{
      loadWeek(state.weeks[currentWeekKey]||snapshot());
    }
    state.activeWeekStart=currentWeekKey;
    state.weekStart=currentWeekKey;
    state.groceryDay=Number.isInteger(state.groceryDay)?state.groceryDay:1;
    state.weeks[currentWeekKey]=snapshot();
    localStorage.setItem(storageKey,JSON.stringify(state));
  }

  function persist(){
    state.weeks=state.weeks||{};
    state.weeks[currentWeekKey]=snapshot();
    state.activeWeekStart=currentWeekKey;
    state.weekStart=currentWeekKey;
    localStorage.setItem(storageKey,JSON.stringify(state));
  }

  function dateLabel(key){
    const start=new Date(key+'T12:00:00');
    const end=new Date(start);
    end.setDate(end.getDate()+6);
    const sameMonth=start.getMonth()===end.getMonth();
    const startText=sameMonth?start.toLocaleDateString('fr-CA',{day:'numeric'}):start.toLocaleDateString('fr-CA',{day:'numeric',month:'long'});
    const endText=end.toLocaleDateString('fr-CA',{day:'numeric',month:'long',year:'numeric'});
    return startText+' au '+endText;
  }

  function weekOptions(){
    const keys=Object.keys(state.weeks||{}).filter(Boolean).sort().reverse();
    if(!keys.includes(currentWeekKey))keys.unshift(currentWeekKey);
    return keys.map(key=>'<option value="'+esc(key)+'" '+(key===selectedWeekKey?'selected':'')+'>'+(key===currentWeekKey?'Semaine actuelle · ':'')+esc(dateLabel(key))+'</option>').join('');
  }

  function groceryPicker(){
    return '<label class="pill grocery-picker"><span>🛒 Épicerie le</span><select class="grocery-day-select" aria-label="Jour de l’épicerie" onchange="setGroceryDay(this.value)">'+days.map((day,index)=>'<option value="'+index+'" '+(index===state.groceryDay?'selected':'')+'>'+day.toLowerCase()+'</option>').join('')+'</select></label>';
  }

  function historyRecipesMarkup(key){
    const week=normalizeWeek(state.weeks[key]);
    const indexes=[...week.menu,...week.plannedDesserts.map(item=>item.recipe)].filter(index=>Number.isInteger(index)&&recipes[index]);
    const unique=[...new Set(indexes)];
    if(!unique.length)return '<div class="history-empty">Aucune recette sélectionnée pour cette semaine.</div>';
    return unique.map(index=>'<article class="history-recipe"><strong>'+esc(recipes[index].name)+'</strong><button type="button" class="link" onclick="showRecipe('+index+')">Voir la recette</button></article>').join('');
  }

  function renderWeekPage(){
    const viewingCurrent=selectedWeekKey===currentWeekKey;
    const toolbar='<div class="week-toolbar"><label for="weekHistory">Consulter une semaine</label><select id="weekHistory" onchange="viewWeek(this.value)">'+weekOptions()+'</select></div>';
    const head='<div class="eyebrow" style="text-transform:none">NOTRE CUISINE</div><div class="top"><div><h1>Une belle semaine à table.</h1></div>'+groceryPicker()+'</div>'+toolbar;
    if(!viewingCurrent){
      app.innerHTML=head+'<div class="sectiontitle"><h2>Recettes · '+esc(dateLabel(selectedWeekKey))+'</h2></div><p class="history-note">Les recettes sélectionnées pour cette semaine sont conservées ici.</p><div class="history-recipes">'+historyRecipesMarkup(selectedWeekKey)+'</div>';
    }else{
      app.innerHTML=head+'<div class="sectiontitle"><h2>Nos soupers · '+esc(dateLabel(currentWeekKey))+'</h2><small>« On reçoit » ajoute 2 portions</small></div><div class="week">'+state.menu.map((recipeIndex,index)=>card(recipes[recipeIndex],index,true)).join('')+'</div><div class="sectiontitle"><h2>Les petites douceurs</h2><small>À préparer pour la semaine</small></div><div class="extras">'+plannedDessertsMarkup()+'</div><div class="bottom"><div><b>Du menu au panier.</b><br><small>Regroupez les ingrédients, puis ajoutez vos essentiels.</small></div><button class="primary" onclick="generate()">Préparer notre liste →</button></div>';
    }
    app.innerHTML+='<footer>Notre Panier · Données conservées dans ce navigateur</footer>';
  }

  window.viewWeek=function(key){
    if(!state.weeks?.[key]&&key!==currentWeekKey)return;
    selectedWeekKey=key;
    render();
  };

  window.setGroceryDay=function(value){
    state.groceryDay=Math.max(0,Math.min(6,Number(value)||0));
    persist();
    render();
  };

  save=persist;
  render=function(){
    if(page!=='week')return originalRender();
    document.getElementById('nav').innerHTML=[['week','Ma semaine'],['recipes','Recettes'],['list','Notre liste'],['deals','Les spéciaux']].map(([id,title])=>'<button class="'+(page===id?'active':'')+'" onclick="page=\''+id+'\';render()">'+title+'</button>').join('');
    renderWeekPage();
  };

  migrateWeeks();
  render();
})();
