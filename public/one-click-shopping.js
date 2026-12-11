// The existing workspace keeps its inventory and advanced comparison tools.
// Its list page now exposes the same direct search-and-assign workflow.
function openQuickShopping(){groceryContext=false;listView='active';page='list';if((state.generatedMenuSignature&&state.generatedMenuSignature!==scheduleSignature())||(!state.list.length&&allScheduledMeals().some(m=>Number.isInteger(m.index))))generate();else render()}
async function startQuickShopping(){openQuickShopping();await findWhereToBuy()}
workspaceListMarkup=function(){return shoppingListMarkup()};
const beforeQuickOverview=overviewMarkup,beforeQuickHome=homeStepsMarkup;
function quickShoppingEntry(){return `<section class="workspace-panel quick-shopping-entry"><div><h2>Vos achats, simplement</h2><p>Une recherche pour toute la liste, puis vos achats regroupés par magasin favori.</p></div><div><button class="primary" onclick="startQuickShopping()">Trouver où acheter</button><button class="secondary" onclick="openQuickShopping()">Ouvrir ma liste</button></div></section>`}
overviewMarkup=function(){return quickShoppingEntry()+beforeQuickOverview()};
homeStepsMarkup=function(){return quickShoppingEntry()+beforeQuickHome()};
render();
