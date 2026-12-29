/* Studio presentation and gallery interactions. No Discord integration, new
   network dependencies, or separate character data store. */
let studioProfile = null;
let studioDossier = null;
let studioDossierId = null;
let studioDossierDirty = false;
const studioText = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function studioMatches(character, query, group, series){
  if(series && (character.series||"Uncategorized")!==series)return false;
  if(group==='ungrouped' && character.groupId)return false;
  if(group && group!=='ungrouped' && character.groupId!==group)return false;
  const haystack=studioText([character.name,character.series,character.note,character.owner].join(' '));
  const words=studioText(query).trim().split(/\s+/).filter(Boolean);
  return words.every(word=>haystack.includes(word));
}
function studioOrdered(){
  return getData().characters.slice().sort((a,b)=>(Number(a.sortOrder)||0)-(Number(b.sortOrder)||0));
}
function studioVisible(){
  const query=$('studioSearch')?.value||'',group=$('studioGroupFilter')?.value||'',series=$('studioSeriesFilter')?.value||'';
  return studioOrdered().filter(c=>studioMatches(c,query,group,series));
}
function studioSummary(data){
  return {total:data.characters.length,series:new Set(data.characters.map(c=>c.series||'Uncategorized')).size,groups:data.groups.length,
    images:data.characters.filter(c=>Number.isInteger(Number(data.selectedImages[c.name]))&&Number(data.selectedImages[c.name])>0).length};
}
function syncStudioStats(){
  if(!Store.activeProfileId)return;
  const values=studioSummary(getData());
  for(const [key,id] of Object.entries({total:'studioTotal',series:'studioSeries',groups:'studioGroups',images:'studioImages'})){
    const el=$(id);if(el)el.textContent=values[key].toLocaleString();
  }
  const seriesSelect=$('studioSeriesFilter');
  if(seriesSelect?.options){
    const current=seriesSelect.value||'';
    const names=[...new Set(getData().characters.map(c=>c.series||'Uncategorized'))].sort((a,b)=>a.localeCompare(b));
    const signature=JSON.stringify(names);
    if(seriesSelect.dataset.signature!==signature){
      seriesSelect.dataset.signature=signature;
      seriesSelect.replaceChildren(new Option('All series',''));
      names.forEach(name=>seriesSelect.add(new Option(name,name)));
      seriesSelect.value=names.includes(current)?current:'';
    }
  }
  const select=$('studioGroupFilter');
  if(select?.options){
    const current=select.value||'';
    const signature=JSON.stringify(getData().groups.map(g=>[g.id,g.name]));
    if(select.dataset.signature!==signature){
      select.dataset.signature=signature;
      select.replaceChildren(new Option('All groups',''),new Option('Ungrouped','ungrouped'));
      getData().groups.forEach(g=>select.add(new Option(g.name,g.id)));
      select.value=[...select.options].some(o=>o.value===current)?current:'';
    }
  }
}
function syncStudioSelection(){
  const status=$('studioSearchStatus');
  if(!status||!Store.activeProfileId)return;
  const all=getData().characters.length,visible=studioVisible(),shown=new Set(visible.map(c=>c.id));
  const hiddenSelected=[...selectedTileIds].filter(id=>!shown.has(id)).length;
  const filtered=!!(($('studioSearch')?.value||'').trim()||$('studioGroupFilter')?.value||$('studioSeriesFilter')?.value);
  status.textContent=filtered?visible.length+' of '+all+' characters shown. Commands still use the complete collection. Dragging is disabled while filtered.':'';
  if(hiddenSelected)status.textContent+=(status.textContent?' ':'')+hiddenSelected+' selected outside this view.';
  const selectBtn=$('studioSelectVisible');
  if(selectBtn){
    const complete=visible.length>0&&visible.every(c=>selectedTileIds.has(c.id));
    selectBtn.textContent=complete?'Deselect visible':'Select visible';
    selectBtn.disabled=!visible.length;
  }
}
function applyStudioFilter(){
  if(!Store.activeProfileId)return;
  const visible=studioVisible(),ids=new Set(visible.map(c=>c.id));
  const filtered=!!(($('studioSearch')?.value||'').trim()||$('studioGroupFilter')?.value||$('studioSeriesFilter')?.value);
  const grid=$('sorterGrid');
  if(grid){
    for(const tile of grid.querySelectorAll('.tile')){
      tile.hidden=!ids.has(tile.dataset.id);
      tile.draggable=!filtered;
    }
  }
  $('studioNoMatches').hidden=!getData().characters.length||!!visible.length;
  syncStudioSelection();
}
function selectStudioVisible(){
  const list=studioVisible();
  if(!list.length)return;
  const complete=list.every(c=>selectedTileIds.has(c.id));
  for(const c of list)if(complete)selectedTileIds.delete(c.id);else selectedTileIds.add(c.id);
  updateSelectionToolbar();
}
function clearStudioFilters(){
  $('studioSearch').value='';$('studioGroupFilter').value='';$('studioSeriesFilter').value='';applyStudioFilter();
}
function syncStudioView(){
  if(!Store.activeProfileId)return;
  const view=getData().ui.studioView==='list'?'list':'gallery';
  $('sorterGrid').classList.toggle('studio-list',view==='list');
  $('studioGallery').setAttribute('aria-pressed',String(view==='gallery'));
  $('studioList').setAttribute('aria-pressed',String(view==='list'));
}
function setStudioView(view){
  if(!['gallery','list'].includes(view)||!Store.activeProfileId)return;
  if((getData().ui.studioView||'gallery')!==view){getData().ui.studioView=view;saveStore();}
  syncStudioView();
}
function focusStudioSearch(){
  switchTab('sorter');$('studioSearch')?.focus();
}
function openStudioPanel(id){
  switchTab('sorter');
  const header=$(id);
  if(!header?.nextElementSibling)return;
  if(!header.nextElementSibling.classList.contains('expanded'))toggleCollapsible(header);
  header.setAttribute('aria-expanded','true');
  header.scrollIntoView?.({behavior:'smooth',block:'nearest'});
  if(id==='sorterImportHeader')$('sorterInput')?.focus();
  else header.focus();
}
function generateStudioPreview(){
  if(!getData().characters.length){openStudioPanel('sorterImportHeader');showToast('Import characters to generate commands.',true);return;}
  generateSortCommand();openStudioPanel('sorterCommandHeader');
}
function studioElement(tag,cls,text){
  const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;
}
function studioButton(label,action,cls=''){
  const b=studioElement('button',cls,label);b.type='button';b.onclick=action;return b;
}
/* The dossier is a real editor over the existing profile object. Its draft
   does not persist until Save changes is explicitly activated. */
function studioDossierEntries(){
  const filtered=studioVisible();
  return filtered.some(c=>c.id===studioDossierId)?filtered:studioOrdered();
}
function studioDossierExit(){
  if(studioDossierDirty){
    const status=$('studioDossierStatus');
    if(status)status.textContent='You have unsaved changes. Save them or choose Discard.';
    return false;
  }
  return true;
}
function openStudioDossier(charId){
  if(!getData().characters.some(c=>c.id===charId))return;
  if(studioDossier?.open){if(!studioDossierExit())return;studioDossierId=charId;renderStudioDossier();return;}
  const dialog=studioElement('dialog','studio-dossier');
  dialog.setAttribute('aria-labelledby','studioDossierTitle');
  const from=document.activeElement,profileId=Store.activeProfileId;
  studioDossier=dialog;studioDossierId=charId;studioDossierDirty=false;
  dialog.dataset.profileId=profileId;
  dialog.addEventListener('cancel',e=>{if(!studioDossierExit())e.preventDefault();});
  dialog.addEventListener('close',()=>{
    dialog.remove();studioDossier=null;studioDossierId=null;studioDossierDirty=false;
    if(from?.isConnected)from.focus();
  });
  dialog.addEventListener('keydown',e=>{
    if(e.target?.matches('input,textarea,select,button'))return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();navigateStudioDossier(e.key==='ArrowLeft'?-1:1);}
  });
  document.body.append(dialog);renderStudioDossier();dialog.showModal();
  dialog.querySelector('.studio-dossier-close')?.focus();
}
function navigateStudioDossier(delta){
  if(!studioDossierExit())return;
  const list=studioDossierEntries(),index=list.findIndex(c=>c.id===studioDossierId),target=list[index+delta];
  if(target){studioDossierId=target.id;renderStudioDossier();}
}
function renderStudioDossier(){
  const dialog=studioDossier;
  if(!dialog||dialog.dataset.profileId!==Store.activeProfileId)return;
  const data=getData(),ch=data.characters.find(c=>c.id===studioDossierId);if(!ch){dialog.close();return;}
  studioDossierDirty=false;
  const ordered=studioDossierEntries(),position=ordered.findIndex(c=>c.id===ch.id);
  const group=data.groups.find(g=>g.id===ch.groupId);
  dialog.style.setProperty('--dossier-accent',ToolkitCore.hex(ch.color)||ToolkitCore.hex(group?.color)||'#9d83ee');
  const artPanel=studioElement('section','studio-dossier-art');
  const artFrame=studioElement('div','studio-dossier-artframe');
  let imageSrc=ToolkitCore.image(ch.image),imageIndex=Number(data.selectedImages[ch.name])||null;
  const photo=studioElement('img','studio-dossier-image');photo.alt=ch.name;
  const fallback=studioElement('div','studio-dossier-blank','No image available');fallback.hidden=!!imageSrc;
  photo.hidden=!imageSrc;
  if(imageSrc)photo.src=imageSrc;
  photo.onerror=()=>{photo.hidden=true;fallback.hidden=false;};
  artFrame.append(photo,fallback);artPanel.append(artFrame);
  const strip=studioElement('div','studio-dossier-thumbnails');
  const cached=galleryCache['__verified__:'+ch.name];
  const verified=Array.isArray(cached)?cached.filter(pair=>Array.isArray(pair)&&Number.isInteger(pair[0])&&pair[0]>0&&ToolkitCore.image(pair[1])&&new URL(pair[1]).hostname==='mudae.net'):[];
  const pics=[];
  if(imageSrc)pics.push([imageIndex,imageSrc]);
  for(const pair of verified)if(!pics.some(x=>x[1]===pair[1]))pics.push(pair);
  const imageLabel=studioElement('span','studio-dossier-caption',imageIndex?'Selected Mudae image '+imageIndex:'Current image');
  for(const [index,src] of pics){
    const b=studioButton('',()=>{
      imageSrc=src;imageIndex=index;photo.src=src;photo.hidden=false;fallback.hidden=true;
      imageLabel.textContent=index?'Image '+index+' selected in draft':'Current image';
      studioDossierDirty=true;
      strip.querySelectorAll('button').forEach(item=>item.setAttribute('aria-pressed',String(item===b)));
    },'studio-thumb');
    b.setAttribute('aria-label',index?'Preview image '+index:'Preview current image');b.setAttribute('aria-pressed',String(src===ch.image));
    const img=studioElement('img');img.src=src;img.alt=index?'Image '+index:'Current image';img.loading='lazy';b.append(img);strip.append(b);
  }
  const gallery=studioButton('Open image gallery',()=>{
    if(!studioDossierExit())return;const id=ch.id;dialog.close();openGallery(id);
  },'studio-dossier-gallery');
  artPanel.append(strip,imageLabel,gallery);
  const panel=studioElement('section','studio-dossier-info');
  const top=studioElement('div','studio-dossier-top');
  const ordinal=studioElement('span','studio-dossier-position',(position+1)+' / '+ordered.length);
  const nav=studioElement('div','studio-dossier-nav');
  const prev=studioButton('←',()=>navigateStudioDossier(-1));prev.disabled=position<=0;prev.setAttribute('aria-label','Previous character');
  const next=studioButton('→',()=>navigateStudioDossier(1));next.disabled=position>=ordered.length-1;next.setAttribute('aria-label','Next character');
  const close=studioButton('×',()=>{if(studioDossierExit())dialog.close();},'studio-dossier-close');close.setAttribute('aria-label','Close character details');
  nav.append(prev,next,close);top.append(ordinal,nav);panel.append(top);
  const title=studioElement('h2','studio-dossier-title',ch.name);title.id='studioDossierTitle';
  const series=studioElement('p','studio-dossier-series',ch.series||'Uncategorized');panel.append(series,title);
  const tags=studioElement('div','studio-dossier-tags');
  if(group)tags.append(studioElement('span','',group.name));
  for(const tag of ch.mudaeTags||[])tags.append(studioElement('span','',' $'+tag));
  if(ch.isDisabled)tags.append(studioElement('span','','Disabled roulette'));
  if(tags.childNodes.length)panel.append(tags);
  const metrics=studioElement('div','studio-dossier-metrics');
  for(const [label,value] of [['Kakera',ch.kakera||'—'],['Keys',ch.keys||'—'],['Global rank',ch.globalRank?'#'+ch.globalRank:'—'],['Owner',ch.owner||'—']]){
    const m=studioElement('div');m.append(studioElement('span','',label),studioElement('strong','',value));metrics.append(m);
  }
  panel.append(metrics);
  const fields=studioElement('div','studio-dossier-fields');
  function field(label,input){const el=studioElement('label');el.append(studioElement('span','',label),input);return el;}
  const note=studioElement('textarea');note.value=ch.note||'';note.rows=3;note.placeholder='Your note for this character';fields.append(field('Personal note',note));
  const row=studioElement('div','studio-dossier-fieldrow');
  const color=studioElement('input');color.type='text';color.value=ch.color||'';color.placeholder='#RRGGBB';
  const rank=studioElement('input');rank.type='number';rank.min='0';rank.step='1';rank.value=String(ch.rank||0);
  row.append(field('Embed color',color),field('Personal rank',rank));
  fields.append(row);
  const visualGroup=studioElement('select');visualGroup.add(new Option('No visual group',''));for(const g of data.groups)visualGroup.add(new Option(g.name,g.id));visualGroup.value=ch.groupId||'';
  fields.append(field('Visual group',visualGroup));
  const included=studioElement('input');included.type='checkbox';included.checked=!ch.excluded;fields.append(field('Include in Noter commands',included));panel.append(fields);
  fields.addEventListener('input',()=>{studioDossierDirty=true;});fields.addEventListener('change',()=>{studioDossierDirty=true;});
  const status=studioElement('p','studio-dossier-status','Edits remain local until you choose to generate commands.');status.id='studioDossierStatus';status.setAttribute('role','status');
  const actions=studioElement('div','studio-dossier-actions');
  const save=studioButton('Save changes',()=>{
    const hex=color.value.trim(),rankValue=Number(rank.value);
    if(hex&&!ToolkitCore.hex(hex)){status.textContent='Enter a valid hex color (for example #A891FF).';return;}
    if(!Number.isInteger(rankValue)||rankValue<0){status.textContent='Personal rank must be a nonnegative whole number.';return;}
    if(dialog.dataset.profileId!==Store.activeProfileId||!data.characters.includes(ch))return;
    ch.note=note.value.trim();ch.color=hex;ch.rank=rankValue;ch.excluded=!included.checked;ch.groupId=visualGroup.value||null;
    if(imageSrc&&imageIndex&&Number.isInteger(imageIndex)&&imageIndex>0){ch.image=imageSrc;data.selectedImages[ch.name]=imageIndex;}
    studioDossierDirty=false;saveStore();refreshDataViews();renderStudioDossier();
    const feedback=$('studioDossierStatus');if(feedback)feedback.textContent='Changes saved locally. You can undo from the workspace.';
  },'btn-primary');
  const discard=studioButton('Discard draft',()=>{studioDossierDirty=false;renderStudioDossier();});
  actions.append(save,discard);panel.append(status,actions);
  dialog.replaceChildren(artPanel,panel);
}
// Extend the existing renderers rather than fork any core workflow.
const studioBaseTile=createTile;
createTile=function(ch){
  const tile=studioBaseTile(ch);
  const photo=tile.querySelector('img'),placeholder=tile.querySelector('.empty-image');
  const art=photo?.parentNode===tile?photo:placeholder?.parentNode===tile?placeholder:null;
  if(art){
    const open=studioButton('',e=>{e.stopPropagation();openStudioDossier(ch.id);},'studio-art-button');
    open.setAttribute('aria-label','Open details for '+ch.name);art.replaceWith(open);open.append(art);
  }
  const number=studioElement('div','studio-tile-number','#'+((Number(ch.sortOrder)||0)+1));tile.append(number);
  const meta=studioElement('div','studio-tile-meta',ch.series||'Uncategorized');
  const chosen=Number(getData().selectedImages[ch.name]);
  if(Number.isInteger(chosen)&&chosen>0)meta.textContent+=' · Image '+chosen;
  const name=tile.querySelector('.tile-name');if(name?.parentNode===tile)name.after(meta);else tile.append(meta);
  const tools=tile.querySelector('.tile-tools');
  if(tools){const details=studioButton('Details',e=>{e.stopPropagation();openStudioDossier(ch.id);},'studio-detail-button');tools.prepend(details);}
  tile.addEventListener('dragstart',()=>tile.classList.add('studio-dragging'));
  tile.addEventListener('dragenter',()=>{if(draggedCharId&&draggedCharId!==ch.id)tile.classList.add('studio-drop-target');});
  tile.addEventListener('dragleave',()=>tile.classList.remove('studio-drop-target'));
  tile.addEventListener('drop',()=>tile.classList.remove('studio-drop-target'));
  tile.addEventListener('dragend',()=>document.querySelectorAll('.studio-dragging,.studio-drop-target').forEach(el=>el.classList.remove('studio-dragging','studio-drop-target')));
  return tile;
};
const studioBaseRender=renderSorterGrid;
renderSorterGrid=function(){studioBaseRender();syncStudioStats();syncStudioView();applyStudioFilter();};
const studioBaseSelection=updateSelectionToolbar;
updateSelectionToolbar=function(){studioBaseSelection();syncStudioSelection();};
const studioBaseSave=saveStore;
saveStore=function(){const saved=studioBaseSave();syncStudioStats();return saved;};
const studioBaseEverything=renderEverything;
renderEverything=function(){
  if(studioProfile!==Store.activeProfileId){
    if(studioDossier?.open){studioDossierDirty=false;studioDossier.close();}
    studioProfile=Store.activeProfileId;clearStudioFilters();
  }
  studioBaseEverything();syncStudioStats();syncStudioView();applyStudioFilter();
};
const studioBaseTab=switchTab;
const studioTitles={sorter:'Collection',noter:'Character notes',wishlist:'Wishlist',colors:'Color studio',cropper:'Image cropper',commands:'Command reference',ocsolver:'$oc Solver'};
switchTab=function(name){
  studioBaseTab(name);if(studioTitles[name])$('workspaceTitle').textContent=studioTitles[name];
  $('studioSorterActions').hidden=name!=='sorter';
};
document.addEventListener('DOMContentLoaded',()=>{
  $('studioSearch').addEventListener('input',applyStudioFilter);
  $('studioGroupFilter').addEventListener('change',applyStudioFilter);
  $('studioSeriesFilter').addEventListener('change',applyStudioFilter);
  for(const tab of document.querySelectorAll('.studio-rail .tab')){
    const label=studioTitles[tab.dataset.tab]||tab.textContent;tab.setAttribute('aria-label',label);tab.title=label;
  }
  // Rehome existing history controls into the contextual command bar.
  const history=$('studioHistory');
  for(const b of document.querySelectorAll('.studio-topbar [onclick="undoGrid()"],.studio-topbar [onclick="redoGrid()"]'))history.append(b);
  syncStudioStats();syncStudioView();applyStudioFilter();
});
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!studioDossier?.open){e.preventDefault();focusStudioSearch();}
});
