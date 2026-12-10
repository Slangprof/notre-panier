import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const script=readFileSync(new URL('../public/shared-sync.js',import.meta.url),'utf8');
const handler=script.slice(script.indexOf('  window.submitHouseholdInvite='),script.indexOf('  window.importLocalData='));
function setup(requestJson,clipboard){
 const nodes={};
 const node=()=>({textContent:'',disabled:false,events:{},addEventListener(k,v){this.events[k]=v},focus(){},select(){this.selected=true},setAttribute(){}});
 const submit=node(),error=node();
 const dialog={querySelector(sel){return sel==='[role="alert"]'?error:(nodes[sel]??=node())}};
 const form={elements:{email:{value:' person@example.com '},role:{value:'member'}},querySelector(){return submit}};
 const context={window:{location:{href:'https://example.com/app.html?secret=ignored'}},document:{getElementById(){return dialog}},navigator:{clipboard},requestJson,activeHouseholdId:'family',households:[{id:'family',name:'Notre foyer'}],URL,encodeURIComponent,esc:x=>x.replaceAll('&','&amp;').replaceAll('<','&lt;'),setStatus(){}};
 vm.runInNewContext(handler,context);
 return {run:()=>context.window.submitHouseholdInvite({preventDefault(){},target:form}),nodes,submit,error,dialog};
}
test('success offers an addressed mail with a clean URL and does not claim delivery',async()=>{
 let copied;
 const ui=setup(async()=>({invitation:{email:'person@example.com'}}),{writeText:async text=>{copied=text}});
 await ui.run();
 const mail=new URL(ui.nodes['#householdInvitationEmail'].href);
 assert.equal(decodeURIComponent(mail.pathname),'person@example.com');
 assert.match(mail.searchParams.get('body'),/https:\/\/example.com\//);
 assert.doesNotMatch(mail.searchParams.get('body'),/secret=/);
 assert.match(ui.dialog.innerHTML,/Aucun courriel n’a encore été envoyé/);
 await ui.nodes['#householdInvitationCopy'].events.click();
 assert.equal(copied,ui.nodes.textarea.value);
});
test('failure keeps form retryable and displays the error inside the dialog',async()=>{
 const ui=setup(async()=>{throw {status:403}});
 await ui.run();
 assert.equal(ui.submit.disabled,false);
 assert.match(ui.error.textContent,/propriétaire/);
 assert.equal(ui.nodes['#householdInvitationEmail'],undefined);
});
test('clipboard rejection leaves selectable text',async()=>{
 const ui=setup(async()=>({invitation:{email:'person@example.com'}}),{writeText:async()=>{throw Error('unavailable')}});
 await ui.run();await ui.nodes['#householdInvitationCopy'].events.click();
 assert.equal(ui.nodes.textarea.selected,true);
});
