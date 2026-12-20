function arrangeRecipeCard(d){
 d.setAttribute('aria-labelledby','recipeCardTitle');d.querySelector('h2').id='recipeCardTitle';
 let header=document.createElement('header');header.className='recipe-card-header';header.append(d.querySelector('.eyebrow'),d.querySelector('h2'));
 let meta=d.querySelector('#recipePhoto + p');if(meta){meta.classList.add('recipe-card-meta');header.append(meta)}
 let close=document.createElement('button');close.type='button';close.className='recipe-card-close no-print';close.setAttribute('aria-label','Fermer la fiche');close.textContent='×';close.onclick=()=>d.close();header.append(close);
 let body=document.createElement('div');body.className='recipe-card-body';let left=document.createElement('div');left.className='recipe-card-left';let right=document.createElement('div');right.className='recipe-card-right';
 for(let selector of ['#recipePhoto','.photo-tools','.quantity','.recipe-box:not(.preparation)']){let el=d.querySelector(selector);if(el)left.append(el)}
 let note=d.querySelector('.notice');if(note){let notes=document.createElement('details');notes.className='recipe-card-notes';let summary=document.createElement('summary');summary.textContent='Notes de la recette';notes.append(summary,note);left.append(notes)}
 let prep=d.querySelector('.preparation');if(prep){let credit=prep.querySelector('.preparation-credit');if(credit){credit.textContent='';credit.setAttribute('aria-hidden','true')}right.append(prep)}
 for(let el of [...d.querySelectorAll(':scope > .recipe-box')])right.append(el);
 let nutrition=d.querySelector('#nutritionPanel');if(nutrition){let more=document.createElement('details');more.className='recipe-card-nutrition';let summary=document.createElement('summary');summary.textContent='Valeurs nutritives';more.append(summary,nutrition);right.append(more)}
 let comments=d.querySelector('#recipeComments');if(comments)right.append(comments);
 body.append(left,right);let footer=document.createElement('div');footer.className='recipe-card-footer';footer.append(...d.childNodes);d.replaceChildren(header,body,footer);
}

function recipeComment(i){
 const comments=state.recipeComments||{};
 const key=recipeIdentity(i);
 return Object.hasOwn(comments,key)&&typeof comments[key]==='string'?comments[key]:'';
}
function recipeCommentMarkup(i){
 const editable=Boolean(window.canModifyRecipes?.());
 return `<section class="recipe-box recipe-comments" id="recipeComments" aria-labelledby="recipeCommentsTitle">
 <h3 id="recipeCommentsTitle">Commentaires</h3>
 <label for="recipeCommentText" class="sr-only">Vos commentaires sur cette recette</label>
 <textarea id="recipeCommentText" rows="5" maxlength="5000" placeholder="Vos impressions, ajustements ou idées pour la prochaine fois…" ${editable?'':'readonly'} oninput="document.getElementById('recipeCommentStatus').textContent='';">${esc(recipeComment(i))}</textarea>
 <div class="recipe-comments-actions no-print"><button type="button" class="secondary" id="recipeCommentSave" onclick="saveRecipeComment(${i})" ${editable?'':'disabled'}>Enregistrer les commentaires</button><small id="recipeCommentStatus" role="status" aria-live="polite"></small></div></section>`;
}
function saveRecipeComment(i){
 if(isRecipeDeleted(i)||!window.canModifyRecipes?.())return;
 const field=document.getElementById('recipeCommentText'), status=document.getElementById('recipeCommentStatus');
 if(!field||!status)return;
 const previous=state.recipeComments;
 const comments={...previous};
 const key=recipeIdentity(i);
 if(field.value.trim())Object.defineProperty(comments,key,{value:field.value,enumerable:true,configurable:true,writable:true});else delete comments[key];
 state.recipeComments=comments;
 try{
  save();
  field.defaultValue=field.value;
  status.textContent='Commentaires enregistrés.';
 }catch{
  state.recipeComments=previous;
  status.textContent='Enregistrement impossible. Réessayez.';
 }
}
function refreshRecipeAccess(){
 const detail=document.getElementById('detail');
 if(!detail?.open)return;
 const i=Number(detail.dataset.recipeIndex);
 if(isRecipeDeleted(i)){detail.close();return}
 const editable=Boolean(window.canModifyRecipes?.());
 for(const button of detail.querySelectorAll('.recipe-delete, #recipeCommentSave')){
  button.disabled=!editable;
  button.title=editable?'':'Modification indisponible';
 }
 const field=detail.querySelector('#recipeCommentText');
 if(field){
  field.readOnly=!editable;
  if(field.value===field.defaultValue){field.value=recipeComment(i);field.defaultValue=field.value;}
 }
 if(!editable){const panel=detail.querySelector('#recipeDeleteConfirm');if(panel)panel.hidden=true}
}
