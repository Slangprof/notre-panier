// Original artwork downloaded from the businesses' own sites; see logos/sources.json.
const additionalStoreLogos={'couchetard':'logos/couche-tard.png','marcherichelieu':'logos/richelieu.svg','avril':'logos/avril.png','laboiteapain':'logos/boite-a-pain.png','lameremichele':'logos/mere-michele.png'};
function knownStoreLogo(name){return additionalStoreLogos[storeBrandKey(name)]||null}
function branchStoreLogo(branch){const src=groceryStores.find(s=>s.name===branch.enseigne)?.logo;return src&&!src.startsWith('data:')?`<img class="nearby-branch-logo" src="${esc(src)}" alt="${esc(branch.enseigne)}">`:''}
