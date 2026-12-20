(function(){
  // Partage avec Valérie désactivé pour l'instant : les données restent sur cet appareil.
  // Pour le réactiver plus tard : définir window.PANIER_SYNC_ENABLED=true avant le chargement de ce fichier.
  if(window.PANIER_SYNC_ENABLED!==true){
    window.canModifyRecipes=()=>true;
    window.recipeEditBlockedReason=()=>'';
    const dateStamp=()=>new Date().toISOString().slice(0,10);
    function mountBackupButton(){
      const slot=document.getElementById('householdHeaderSlot');
      if(!slot||document.getElementById('backupNavButton'))return;
      const button=document.createElement('button');
      button.id='backupNavButton';button.type='button';button.className='household-nav-button';
      button.textContent='Sauvegarde';button.addEventListener('click',openBackupDialog);
      slot.appendChild(button);
    }
    function openBackupDialog(){
      let dialog=document.getElementById('backupDialog');
      if(!dialog){dialog=document.createElement('dialog');dialog.id='backupDialog';dialog.className='household-dialog household-manager-dialog';document.body.appendChild(dialog)}
      dialog.innerHTML='<h2>Sauvegarde de vos données</h2><p class="household-dialog-intro">Vos menus, listes, commentaires et recettes supprimées sont gardés sur cet appareil. Téléchargez une sauvegarde de temps en temps : c’est la seule copie de vos données.</p>'+
        '<div class="household-manager-actions"><button type="button" class="primary" id="backupDownload">Télécharger une sauvegarde</button>'+
        '<button type="button" class="secondary" id="backupRestore">Restaurer une sauvegarde</button></div>'+
        '<input type="file" id="backupFile" accept="application/json,.json" hidden>'+
        '<p class="shared-household-status" id="backupStatus" role="status" aria-live="polite"></p>'+
        '<div id="backupConfirm" hidden><p><strong>Remplacer les données de cet appareil par cette sauvegarde ?</strong> Les données actuelles seront d’abord mises de côté dans ce navigateur.</p><div class="household-dialog-actions"><button type="button" class="secondary" id="backupCancel">Annuler</button><button type="button" class="primary" id="backupApply">Oui, restaurer</button></div></div>'+
        '<div class="household-dialog-actions"><button type="button" class="secondary" id="backupClose">Fermer</button></div>';
      const status=dialog.querySelector('#backupStatus'),file=dialog.querySelector('#backupFile'),confirmBox=dialog.querySelector('#backupConfirm');
      let incoming=null;
      dialog.querySelector('#backupClose').onclick=()=>dialog.close();
      dialog.querySelector('#backupDownload').onclick=()=>{
        const blob=new Blob([JSON.stringify({exportedAt:new Date().toISOString(),state},null,2)],{type:'application/json'});
        const url=URL.createObjectURL(blob),a=document.createElement('a');
        a.href=url;a.download='notre-panier-sauvegarde-'+dateStamp()+'.json';a.click();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
        status.textContent='Sauvegarde téléchargée.';
      };
      dialog.querySelector('#backupRestore').onclick=()=>{confirmBox.hidden=true;status.textContent='';file.value='';file.click()};
      file.onchange=async()=>{
        const f=file.files[0];if(!f)return;
        try{
          const data=JSON.parse(await f.text());
          const candidate=data&&typeof data==='object'&&data.state&&typeof data.state==='object'?data.state:data;
          if(!candidate||typeof candidate!=='object'||!Array.isArray(candidate.menu))throw Error('invalid');
          incoming=candidate;confirmBox.hidden=false;
          status.textContent='Fichier lu : '+f.name+(data.exportedAt?' (sauvegarde du '+String(data.exportedAt).slice(0,10)+')':'')+'.';
        }catch{incoming=null;confirmBox.hidden=true;status.textContent='Ce fichier n’est pas une sauvegarde valide de Notre Panier.'}
      };
      dialog.querySelector('#backupCancel').onclick=()=>{incoming=null;confirmBox.hidden=true;status.textContent='Restauration annulée.'};
      dialog.querySelector('#backupApply').onclick=()=>{
        if(!incoming)return;
        try{
          try{localStorage.setItem('panier-avant-restauration',JSON.stringify(state))}catch{}
          state=incoming;save();incoming=null;confirmBox.hidden=true;
          dialog.close();render();
        }catch{status.textContent='La restauration a échoué. Vos données actuelles n’ont pas été modifiées.'}
      };
      dialog.showModal();
    }
    const baseRender=render;
    render=function(){pruneDeletedRecipeSelections();baseRender();mountBackupButton()};
    mountBackupButton();
    return;
  }
  const localSave=save;
  let households=[];
  let activeHouseholdId=null;
  let activeRole=null;
  let ready=false;
  let cloudVersion=0;
  let writeTimer=null;
  let writeInFlight=false;
  let dirty=false;
  let conflict=false;
  let importAvailable=false;
  let statusMessage='Connexion…';
  let statusKind='';

  window.canModifyRecipes=()=>ready&&(!activeHouseholdId||activeRole==='owner'||activeRole==='member');
  window.recipeEditBlockedReason=()=>!ready?'Connexion au foyer en cours. Réessayez dans un instant.':activeRole==='viewer'?'Votre accès à ce foyer est en lecture seule.':'Modification indisponible pour le moment.';
  function clone(value){return JSON.parse(JSON.stringify(value))}
  function setStatus(message,kind=''){
    statusMessage=message;
    statusKind=kind;
    const el=document.getElementById('sharedHouseholdStatus');
    if(!el)return;
    el.textContent=message;
    el.dataset.kind=kind;
  }
  function mountHouseholdButton(){
    const headerSlot=document.getElementById('householdHeaderSlot');
    if(!headerSlot)return;
    let button=document.getElementById('householdNavButton');
    if(!button){
      button=document.createElement('button');
      button.id='householdNavButton';
      button.className='household-nav-button';
      button.type='button';
      button.textContent='Connexion au foyer';
      button.addEventListener('click',openHouseholdManager);
      headerSlot.appendChild(button);
    }
  }
  function managerMarkup(){
    return '<h2>Connexion au foyer</h2><p class="household-dialog-intro">Choisissez le foyer dont vous voulez partager les menus et les listes.</p>'+ 
      '<label for="householdSelect">Foyer utilisé</label>'+ 
      '<select id="householdSelect" aria-label="Choisir un foyer">'+
      (households.length?households.map(h=>'<option value="'+esc(h.id)+'" '+(h.id===activeHouseholdId?'selected':'')+'>'+esc(h.name)+'</option>').join(''):'<option value="">Aucun foyer</option>')+
      '</select>'+
      '<div class="household-manager-actions"><button type="button" class="secondary" onclick="createHousehold()">Créer un nouveau foyer</button>'+ 
      (activeRole==='owner'?'<button type="button" class="secondary" onclick="inviteHouseholdMember()">Inviter une personne</button>':'')+
      (importAvailable?'<button type="button" class="primary" onclick="importLocalData()">Importer les données de ce navigateur</button>':'')+
      '<button type="button" class="secondary" onclick="downloadLocalBackup()">Télécharger une sauvegarde</button></div>'+ 
      '<p class="shared-household-status" id="sharedHouseholdStatus" data-kind="'+esc(statusKind)+'" aria-live="polite">'+esc(statusMessage)+'</p>'+ 
      '<div class="household-dialog-actions"><button type="button" class="secondary" onclick="householdManagerDialog.close()">Fermer</button><button type="button" class="primary" onclick="saveHouseholdManager()">Sauvegarder</button></div>';
  }
  function renderManager(){
    const dialog=document.getElementById('householdManagerDialog');
    if(!dialog)return;
    dialog.innerHTML=managerMarkup();
    dialog.querySelector('#householdSelect')?.addEventListener('change',event=>switchHousehold(event.target.value));
  }
  function renderBar(){
    activeRole=households.find(h=>h.id===activeHouseholdId)?.role||null;
    mountHouseholdButton();
    renderManager();
  }
  function openHouseholdManager(){
    let dialog=document.getElementById('householdManagerDialog');
    if(!dialog){
      dialog=document.createElement('dialog');
      dialog.id='householdManagerDialog';
      dialog.className='household-dialog household-manager-dialog';
      document.body.appendChild(dialog);
    }
    renderManager();
    dialog.showModal();
  }
  function showImport(){
    importAvailable=true;
    renderManager();
  }
  function hideImport(){importAvailable=false;renderManager()}
  function emptyHouseholdState(){
    const next=clone(state);
    next.menu=Array(7).fill(null);next.lunchMenu=Array(7).fill(null);next.lunchPortions=Array(7).fill(3);delete next.generatedMenuSignature;
    next.portions=Array(7).fill(3);
    next.list=[];
    next.extras=[false,false];
    next.plannedDesserts=[];
    delete next.householdLocations;delete next.householdPostal;next.inventory=[];next.purchaseReceipts={};next.cookedMeals={};delete next.stockUndo;delete next.planSelection;delete next.menuProposal;delete next.menuUndo;delete next.plannerNotice;delete next.plannerNeedsOverrides;
    next.weeks={};
    delete next.recipeComments;
    delete next.listUndo;
    return next;
  }
  function applyCloud(payload){
    if(!payload)return;
    state=payload;
    localStorage.setItem('panier-v1',JSON.stringify(state));
    if(activeHouseholdId)localStorage.setItem('panier-household-'+activeHouseholdId,JSON.stringify(state));
    render();
  }
  async function requestJson(url,options){
    const response=await fetch(url,{...options,headers:{'content-type':'application/json',...(options?.headers||{})}});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw Object.assign(new Error(data.error||'request_failed'),{status:response.status,data});
    return data;
  }
  async function bootstrap(preferredId){
    try{
      const data=await requestJson('/api/bootstrap');
      households=data.households||[];
      preferredId=preferredId||localStorage.getItem('panier-active-household');
      activeHouseholdId=preferredId&&households.some(h=>h.id===preferredId)?preferredId:(data.activeHouseholdId||households[0]?.id||null);
      if(activeHouseholdId)localStorage.setItem('panier-active-household',activeHouseholdId);
      renderBar();
      if(!activeHouseholdId){
        setStatus('Créez votre premier foyer.');
        return;
      }
      if(activeHouseholdId===data.activeHouseholdId){
        cloudVersion=data.state?.version||0;
        if(data.state?.payload){hideImport();applyCloud(data.state.payload);setStatus('Données partagées à jour.','ok')}
        else{showImport();setStatus('Foyer prêt pour l’importation.')}
      }else await switchHousehold(activeHouseholdId);
    }catch(error){
      renderBar();
      setStatus(error.status===401?'Connexion requise.':'Synchronisation indisponible; données locales conservées.','error');
    }finally{ready=true}
  }
  async function loadHousehold(id){
    const data=await requestJson('/api/households/'+encodeURIComponent(id)+'/state');
    cloudVersion=data.version||0;
    conflict=false;
    if(data.payload){hideImport();applyCloud(data.payload);setStatus('Données partagées à jour.','ok')}
    else{
      const cached=localStorage.getItem('panier-household-'+id);
      state=cached?JSON.parse(cached):emptyHouseholdState();
      localStorage.setItem('panier-v1',JSON.stringify(state));
      render();
      showImport();
      setStatus('Ce foyer est vide.');
    }
  }
  function scheduleWrite(){
    if(!activeHouseholdId||activeRole==='viewer'||conflict)return;
    dirty=true;
    setStatus('Enregistrement…');
    clearTimeout(writeTimer);
    writeTimer=setTimeout(pushState,450);
  }
  async function pushState(){
    if(writeInFlight||!dirty||conflict)return;
    writeInFlight=true;
    dirty=false;
    const payload=clone(state);
    try{
      const data=await requestJson('/api/households/'+encodeURIComponent(activeHouseholdId)+'/state',{
        method:'PUT',
        body:JSON.stringify({payload,version:cloudVersion})
      });
      cloudVersion=data.version;
      setStatus('Enregistré et partagé.','ok');
    }catch(error){
      if(error.status===409){
        conflict=true;
        setStatus('Une modification plus récente existe. Rechargez le foyer.','error');
      }else{
        dirty=true;
        setStatus('Enregistrement en attente; données locales conservées.','error');
      }
    }finally{
      writeInFlight=false;
      if(dirty&&!conflict)setTimeout(pushState,1500);
    }
  }
  save=function(){
    localSave();
    if(activeHouseholdId)localStorage.setItem('panier-household-'+activeHouseholdId,JSON.stringify(state));
    scheduleWrite();
  };
  window.switchHousehold=async function(id){
    if(!id||id===activeHouseholdId)return;
    if(activeHouseholdId)localStorage.setItem('panier-household-'+activeHouseholdId,JSON.stringify(state));
    activeHouseholdId=id;
    localStorage.setItem('panier-active-household',id);
    renderBar();
    setStatus('Chargement…');
    try{await loadHousehold(id)}catch{setStatus('Impossible de charger ce foyer.','error')}
  };
  window.saveHouseholdManager=async function(){
    if(activeHouseholdId)localStorage.setItem('panier-active-household',activeHouseholdId);
    if(dirty&&!conflict)await pushState();
    document.getElementById('householdManagerDialog')?.close();
  };
  function openHouseholdDialog(kind){
    let dialog=document.getElementById('householdDialog');
    if(!dialog){
      dialog=document.createElement('dialog');
      dialog.id='householdDialog';
      dialog.className='household-dialog';
      document.body.appendChild(dialog);
    }
    if(kind==='create'){
      dialog.innerHTML='<h2>Créer un foyer</h2><form onsubmit="submitHouseholdCreate(event)"><label>Nom du foyer<input name="name" maxlength="80" required placeholder="Ex. : Foyer de Camille"></label><div class="household-dialog-actions"><button type="button" class="secondary" onclick="householdDialog.close()">Annuler</button><button class="primary" type="submit">Créer</button></div></form>';
    }else{
      dialog.innerHTML='<h2>Inviter une personne</h2><form onsubmit="submitHouseholdInvite(event)"><label>Adresse courriel<input name="email" type="email" maxlength="254" required placeholder="nom@exemple.com"></label><label>Rôle<select name="role"><option value="member">Membre — peut modifier</option><option value="viewer">Lecteur — consultation seulement</option></select></label><p><small>Après cette étape, ouvrez votre application de courriel pour envoyer le message. Aucun courriel n’est envoyé automatiquement. L’accès au site privé doit aussi être autorisé dans ses paramètres de partage.</small></p><div class="household-dialog-actions"><button type="button" class="secondary" onclick="householdDialog.close()">Annuler</button><button class="primary" type="submit">Préparer l’invitation</button></div></form>';
    }
    dialog.showModal();
    setTimeout(()=>dialog.querySelector('input')?.focus(),0);
  }
  window.createHousehold=function(){openHouseholdDialog('create')};
  window.submitHouseholdCreate=async function(event){
    event.preventDefault();
    const name=event.target.elements.name.value.trim();
    if(!name)return;
    try{
      const data=await requestJson('/api/households',{method:'POST',body:JSON.stringify({name})});
      document.getElementById('householdDialog').close();
      await bootstrap(data.household.id);
    }catch{setStatus('Le foyer n’a pas pu être créé.','error')}
  };
  window.inviteHouseholdMember=function(){
    if(activeRole!=='owner')return;
    openHouseholdDialog('invite');
  };
  window.submitHouseholdInvite=async function(event){
    event.preventDefault();
    const form=event.target;
    const email=form.elements.email.value.trim();
    const role=form.elements.role.value;
    const submit=form.querySelector('button[type="submit"]');
    if(!email||submit.disabled)return;
    submit.disabled=true;
    const dialog=document.getElementById('householdDialog');
    let error=dialog.querySelector('[role="alert"]');
    if(!error){error=document.createElement('p');error.setAttribute('role','alert');form.appendChild(error)}
    error.textContent='';
    try{
      const data=await requestJson('/api/households/'+encodeURIComponent(activeHouseholdId)+'/invitations',{
        method:'POST',body:JSON.stringify({email,role})
      });
      const recipient=data.invitation.email;
      const household=households.find(h=>h.id===activeHouseholdId);
      const subject='Invitation à Mon panier';
      const link=new URL('/',window.location.href).href;
      const message='Bonjour,\n\nJe vous invite à rejoindre le foyer « '+(household?.name||'Notre foyer')+' » dans Mon panier pour partager nos menus et nos listes d’épicerie.\n\nOuvrez ce lien : '+link+'\n\nConnectez-vous avec le compte ChatGPT associé à cette adresse : '+recipient+'. Puis choisissez le foyer dans « Connexion au foyer ».\n\nSi l’accès au site est refusé, contactez-moi pour que je vous autorise dans les paramètres de partage du site.\n';
      dialog.innerHTML='<h2>Invitation prête à envoyer</h2><p>L’accès au foyer est enregistré pour <strong>'+esc(recipient)+'</strong>.</p><p><strong>Aucun courriel n’a encore été envoyé.</strong> Ouvrez votre application de courriel, puis appuyez sur Envoyer.</p><p>Pour un site privé, autorisez aussi cette adresse dans les paramètres de partage du site. Le message ci-dessous ne remplace pas cette autorisation.</p><label>Message à transmettre<textarea id="householdInvitationMessage" readonly rows="9"></textarea></label><div class="household-invitation-actions"><a id="householdInvitationEmail" class="primary">Ouvrir le courriel</a><button type="button" class="secondary" id="householdInvitationCopy">Copier le message</button></div><p id="householdInvitationFeedback" role="status" aria-live="polite"></p><div class="household-dialog-actions"><button type="button" class="secondary" onclick="householdDialog.close()">Fermer</button></div>';
      const textarea=dialog.querySelector('textarea');
      textarea.value=message;
      const mail=dialog.querySelector('#householdInvitationEmail');
      mail.href='mailto:'+encodeURIComponent(recipient)+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(message);
      const feedback=dialog.querySelector('#householdInvitationFeedback');
      mail.addEventListener('click',()=>{feedback.textContent='Terminez l’envoi dans votre application de courriel. Si elle ne s’ouvre pas, copiez le message.'});
      dialog.querySelector('#householdInvitationCopy').addEventListener('click',async()=>{
        try{await navigator.clipboard.writeText(message);feedback.textContent='Message copié. Collez-le dans un courriel ou un message à cette personne.'}
        catch{textarea.focus();textarea.select();feedback.textContent='Sélectionnez et copiez le texte ci-dessus pour le transmettre.'}
      });
      mail.focus();
      setStatus('Accès au foyer enregistré; invitation à transmettre.','ok');
    }catch(failure){
      error.textContent=failure.status===403?'Seul le propriétaire du foyer peut inviter une personne.':failure.status===401?'Votre connexion a expiré. Rechargez la page et reconnectez-vous.':failure.status===400?'Vérifiez l’adresse courriel.':'L’invitation n’a pas pu être enregistrée. Réessayez.';
      submit.disabled=false;
    }
  };
  window.importLocalData=async function(){
    if(!activeHouseholdId)return;
    cloudVersion=cloudVersion||0;
    conflict=false;
    dirty=true;
    hideImport();
    await pushState();
  };
  window.downloadLocalBackup=function(){
    const blob=new Blob([JSON.stringify({exportedAt:new Date().toISOString(),householdId:activeHouseholdId,state},null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;
    a.download='notre-panier-sauvegarde-'+new Date().toISOString().slice(0,10)+'.json';
    a.click();
    URL.revokeObjectURL(url);
  };
  async function poll(){
    if(document.hidden||!activeHouseholdId||dirty||writeInFlight||conflict)return;
    try{
      const data=await requestJson('/api/households/'+encodeURIComponent(activeHouseholdId)+'/state');
      if(data.version>cloudVersion){
        cloudVersion=data.version;
        if(data.payload){applyCloud(data.payload);setStatus('Mise à jour reçue.','ok')}
      }
    }catch{}
  }
  const baseRender=render;
  render=function(){pruneDeletedRecipeSelections();baseRender();mountHouseholdButton()};
  bootstrap();
  setInterval(poll,7000);
})();
