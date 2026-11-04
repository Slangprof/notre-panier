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
 body.append(left,right);let footer=document.createElement('div');footer.className='recipe-card-footer';footer.append(...d.childNodes);d.replaceChildren(header,body,footer);
}
