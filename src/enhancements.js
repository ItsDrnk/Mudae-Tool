/* Workspace controller. Adapts the original feature modules to a validated
   data store, reversible edits, explicit command queues and accessible UI. */
const $ = id => document.getElementById(id);
const historyByProfile = new Map();
let historyApplying = false, storageBlocked = false, recoveryRaw = null, originalRaw = null;
const currentHistory = () => {
  const id=Store.activeProfileId;
  if(!historyByProfile.has(id))historyByProfile.set(id,{past:[],future:[],last:JSON.stringify(getData())});
  return historyByProfile.get(id);
};
function storageStatus(message, error=false){
  const el=$('storageStatus'); if(el){el.textContent=message;el.style.color=error?'#ffb6b6':'';}
}
function downloadText(name,value,type='application/json'){
  const url=URL.createObjectURL(new Blob([value],{type}));
  const a=document.createElement('a');a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function recovery(message,raw){
  storageBlocked=true;recoveryRaw=raw;
  const el=$('storageRecovery');el.hidden=false;el.textContent=message+' Your original storage has not been overwritten. Export the raw data for recovery.';
  const b=document.createElement('button');b.textContent='Download original data';b.onclick=()=>downloadText('mudae-recovery.json',recoveryRaw||'');el.append(' ',b);
  storageStatus('Recovery mode · not saving',true);
}
freshProfileData = ToolkitCore.defaults;
loadStoreFromDisk = function(){
  let raw=null, legacy=null;
  try{
    raw=localStorage.getItem(STORAGE_KEY);
    legacy=localStorage.getItem('mudae-autosave');
    if(raw!==null){originalRaw=raw;const normalized=ToolkitCore.normalizeStore(JSON.parse(raw));Object.assign(Store,normalized);}
    else if(legacy!==null){
      Store.profiles=Object.assign(Object.create(null),{default:{name:'Default (migrated)',data:ToolkitCore.legacyData(JSON.parse(legacy))}});
      Store.activeProfileId='default'; // original legacy key is retained
    }else{Store.profiles=Object.assign(Object.create(null),{default:{name:'Default',data:freshProfileData()}});Store.activeProfileId='default';}
  }catch(e){
    Store.profiles=Object.assign(Object.create(null),{default:{name:'Recovery workspace',data:freshProfileData()}});Store.activeProfileId='default';
    recovery('Could not read local data: '+e.message,raw??legacy);
  }
  currentHistory();
  if(!storageBlocked)storageStatus('Local data · ready');
};
function resetPreviews(){
  ciList=[];ciIndex=0;wishlistCommandList=[];wishlistCommandIndex=0;
  if($('sortOutput'))$('sortOutput').value='';
  renderCiButtons();renderWishlistCommands();
  if($('commands'))$('commands').textContent='';
  if($('goToCommandsBtn'))$('goToCommandsBtn').style.display='none';
}
function updateHistoryButtons(){
  if(!Store.activeProfileId)return;
  const h=currentHistory();
  document.querySelectorAll('[onclick="undoGrid()"]').forEach(b=>b.disabled=!h.past.length);
  document.querySelectorAll('[onclick="redoGrid()"]').forEach(b=>b.disabled=!h.future.length);
}
saveStore = function(){
  const h=currentHistory(), next=JSON.stringify(getData());
  if(h.last!==next && !historyApplying){
    h.past.push(h.last);if(h.past.length>30)h.past.shift();h.future=[];
    const prev=JSON.parse(h.last),curr=getData();
    if(JSON.stringify(prev.characters)!==JSON.stringify(curr.characters)||JSON.stringify(prev.selectedImages)!==JSON.stringify(curr.selectedImages)||JSON.stringify(prev.wishlist)!==JSON.stringify(curr.wishlist)||JSON.stringify(prev.wishlistBaseline)!==JSON.stringify(curr.wishlistBaseline))resetPreviews();
  }
  h.last=next;updateHistoryButtons();
  if(storageBlocked){storageStatus('Recovery mode · edits in memory',true);return false;}
  try{
    if(originalRaw!==null && localStorage.getItem('mudaeToolkit_v1_pre_overhaul')===null){
      try{localStorage.setItem('mudaeToolkit_v1_pre_overhaul',originalRaw);}catch{showToast('Space is limited. Export original data using Backups & data.',true);}
    }
    localStorage.setItem(STORAGE_KEY,JSON.stringify(Store));storageStatus('Saved on this device');return true;}
  catch(e){storageStatus('Not saved · export backup',true);showToast('Local save failed. Export your profiles before closing this page.',true);return false;}
};
// Legacy feature functions call pushGridState before modifying values. The
// new controller checkpoints the previous full state on each save instead.
pushGridState=()=>{};
function travelHistory(direction){
  const h=currentHistory(),from=direction==='undo'?h.past:h.future,to=direction==='undo'?h.future:h.past;
  if(!from.length)return;
  to.push(JSON.stringify(getData()));
  getActiveProfile().data=JSON.parse(from.pop());h.last=JSON.stringify(getData());historyApplying=true;
  try{saveStore();selectedTileIds.clear();resetPreviews();renderEverything();showToast(direction==='undo'?'Edit undone':'Edit restored');}finally{historyApplying=false;}
}
undoGrid=()=>travelHistory('undo');redoGrid=()=>travelHistory('redo');
const originalRenderEverything=renderEverything;
renderEverything=function(){
  selectedTileIds.clear();lastClickedTileId=null;
  resetPreviews();
  originalRenderEverything();updateHistoryButtons();
};
const originalSwitchProfile=switchProfile;
switchProfile=function(id){if(!Object.hasOwn(Store.profiles,id))return;resetPreviews();colorJob++;colorResults=[];if($('colorResultsPanel'))$('colorResultsPanel').style.display='none';originalSwitchProfile(id);};
confirmDeleteProfile=async function(){
  if(Object.keys(Store.profiles).length<=1)return showToast('Keep at least one profile.',true);
  const id=Store.activeProfileId,p=getActiveProfile();
  if(!await showConfirm('Delete "'+p.name+'"? A JSON recovery copy will be downloaded first.','Delete profile?'))return;
  downloadText('mudae-deleted-profile.json',JSON.stringify(p,null,2));
  delete Store.profiles[id];historyByProfile.delete(id);switchProfile(Object.keys(Store.profiles)[0]);
};
importProfile=async function(event){
  const file=event.target.files[0];event.target.value='';if(!file)return;
  try{
    const p=JSON.parse(await file.text());if(!ToolkitCore.record(p))throw Error('Invalid JSON profile.');
    const raw=p.data||p;
    const data=Array.isArray(raw.items)&&!raw.characters?ToolkitCore.legacyData(raw):ToolkitCore.normalizeData(raw);
    if(!['characters','wishlist','items','quickNotes','selectedImages','ui'].some(k=>Object.hasOwn(raw,k)))throw Error('File is not a recognizable profile.');
    const id=cryptoId(),name=typeof p.name==='string'?p.name:file.name.replace(/\.json$/i,'');
    Store.profiles[id]={name,data};switchProfile(id);showToast('Imported a new profile; existing profiles unchanged.');
  }catch(e){showToast('Import rejected: '+e.message,true);}
};
importAllProfiles=async function(event){
  const file=event.target.files[0];event.target.value='';if(!file)return;
  try{
    const incoming=ToolkitCore.normalizeStore(JSON.parse(await file.text()));
    const count=Object.keys(incoming.profiles).length;
    if(!await showConfirm('Restore '+count+' profile(s) from backup? Current profiles will remain and restored profiles will be added as new copies.','Import all profiles'))return;
    let first;
    for(const p of Object.values(incoming.profiles)){const id=cryptoId();Store.profiles[id]=p;first??=id;}
    switchProfile(first);showToast('Restored '+count+' profiles without replacing existing data.');
  }catch(e){showToast('Backup rejected: '+e.message,true);}
};
async function copySafe(value){
  try{if(!value)throw Error('No command to copy');await navigator.clipboard.writeText(value);return true;}
  catch(e){showToast('Clipboard unavailable. Select the preview and copy it manually.',true);return false;}
}
copyText=async function(id){if(await copySafe($(id).value))showToast('Copied preview. Paste manually in Discord.');};
copyCmdToClipboard=async function(cmd){if(await copySafe(cmd))showToast('Copied '+cmd);};
copyNextCi=async function(){if(ciIndex>=ciList.length)return;if(await copySafe(ciList[ciIndex])){ciIndex++;updateCiProgress();highlightCurrentCi();}};
copyNextWishlistCommand=async function(){if(wishlistCommandIndex>=wishlistCommandList.length)return;if(await copySafe(wishlistCommandList[wishlistCommandIndex])){wishlistCommandIndex++;highlightWishlistCommand();updateWishlistProgress();}};
function downloadQueue(commands,filename){
  if(!commands.length)return showToast('Generate commands first.',true);
  downloadText(filename,ToolkitCore.ahk(commands),'text/plain');
  showToast('Manual clipboard queue downloaded. Ctrl+Alt+N copies next; Ctrl+Alt+Q exits.');
}
downloadCiAhk=()=>downloadQueue(ciList,'mudae-ci-images.ahk');
downloadWishlistAhk=()=>downloadQueue(wishlistCommandList,'mudae-wishlist.ahk');
downloadColorAhk=()=>downloadQueue(colorResults.filter(x=>x.cmd).map(x=>x.cmd),'mudae-colors.ahk');
copyAllColorCommands=async()=>{if(await copySafe(colorResults.filter(x=>x.cmd).map(x=>x.cmd).join('\n')))showToast('Copied valid color commands; paste one at a time.');};
function inspectImport(){
  const raw=$('sorterInput').value.trim(), parsed=parseMudaeInput(raw);
  const ignored=raw.split(/\r?\n/).filter(l=>l.trim()&&!/^.+?\s*-\s*\d+\/\d+\s*$/.test(l.trim())&&!/^.+?\s+-\s+https?:\/\/.+$/.test(l.trim()));
  const seen=new Set(),duplicates=[],invalid=[];
  const entries=parsed.filter(c=>{
    if(!c.name||/[$\r\n]/.test(c.name)||!ToolkitCore.image(c.image)){invalid.push(c.name||'(empty)');return false;}
    const key=c.name.toLowerCase()+'::'+c.series.toLowerCase();
    if(seen.has(key)){duplicates.push(c.name);return false;}seen.add(key);return true;
  });
  const report=entries.length+' valid characters · '+ignored.length+' unrecognized lines · '+duplicates.length+' duplicate rows · '+invalid.length+' invalid rows';
  return {entries,ignored,duplicates,invalid,report};
}
function previewImport(){
  const r=inspectImport();const details=[r.report,...r.entries.slice(0,8).map(c=>'• '+c.name+' — '+c.series),...r.ignored.slice(0,5).map(x=>'Skipped: '+x.slice(0,130)),...r.duplicates.slice(0,5).map(x=>'Duplicate: '+x),...r.invalid.slice(0,5).map(x=>'Invalid: '+x)];
  $('importReport').textContent=details.join('\n');$('importReport').hidden=false;
  if(!r.entries.length)showToast('No valid characters. Check the import format.',true);
  return r;
}
loadFromMudaeInput=async function(mode){
  const r=previewImport();if(!r.entries.length)return;
  const data=getData(),id=Store.activeProfileId;
  if(mode==='replace'&&!await showConfirm(r.report+'. Replace '+data.characters.length+' current characters? Undo is available; export a backup for long-term recovery.','Replace collection?'))return;
  if(mode==='merge'&&(r.ignored.length||r.duplicates.length||r.invalid.length)&&!await showConfirm(r.report+'. Add recognized unique entries only?','Review partial import'))return;
  if(Store.activeProfileId!==id)return;
  if(mode==='replace'){data.characters=r.entries;data.preFilterCharacterStates=null;}
  else{
    const key=c=>c.name.toLowerCase()+'::'+c.series.toLowerCase(), known=new Set(data.characters.map(key));
    let order=Math.max(-1,...data.characters.map(c=>c.sortOrder||0));
    for(const ch of r.entries)if(!known.has(key(ch))){known.add(key(ch));ch.sortOrder=++order;data.characters.push(ch);}
  }
  saveStore();refreshDataViews();showToast('Collection updated · '+data.characters.length+' characters');
};
parseWishlist=async function(){
  const r=ToolkitCore.parseWishlist($('wishlistInput').value);
  if(!r.entries.length)return showToast('No valid wishlist entries.',true);
  if(!await showConfirm('Import '+r.entries.length+' entries; '+r.issues.length+' skipped lines. '+r.issues.slice(0,5).join('; ')+' This records the list as the actual Mudae baseline. Undo is available.','Import wishlist?'))return;
  const data=getData();data.wishlist=r.entries;data.wishlistBaseline=r.entries.map(({name,star})=>({name,star}));saveStore();renderWishlist();showToast('Wishlist imported');
};
resyncWishlistBaseline=async function(){
  if(!await showConfirm('Only continue if the list shown here exactly matches Discord after running the commands. This cannot verify Discord remotely.','Confirm sync'))return;
  getData().wishlistBaseline=getData().wishlist.map(({name,star})=>({name,star}));saveStore();renderPendingWishlistChanges();showToast('Baseline updated explicitly.');
};
const originalClearWish=generateWishlistClearCommands;
generateWishlistClearCommands=async function(){
  if(await showConfirm('Preview $wishremoveall and confirm? These commands would wipe your entire Discord wishlist if manually sent. The local list and baseline will remain unchanged.','Preview destructive commands?'))originalClearWish();
};
async function markWishlistCleared(){
  if(!await showConfirm('Confirm only if Discord now has an empty wishlist. Your desired local list will stay intact.','Confirm cleared on Discord'))return;
  getData().wishlistBaseline=[];saveStore();renderPendingWishlistChanges();
}
buildChunkedWishCommands=(prefix,names)=>ToolkitCore.chunk(prefix,names);
const generateWishOriginal=generateWishlistCommands;
generateWishlistCommands=function(){try{
  const data=getData();for(const list of [data.wishlist,data.wishlistBaseline]){const names=list.map(w=>w.name.toLowerCase());if(new Set(names).size!==names.length)throw Error('Duplicate character names in local list or baseline. Re-import actual Discord wishlist or resolve duplicates before generating commands.');}
  generateWishOriginal();
}catch(e){showToast(e.message,true);}};
generateSortCommand=function(){
  const data=getData(),ordered=data.characters.slice().sort((a,b)=>a.sortOrder-b.sortOrder);
  if(!ordered.length)return showToast('Import characters first.',true);
  if(ordered.some(c=>!c.name||/[$\r\n]/.test(c.name)))return showToast('A character name contains an invalid command delimiter.',true);
  const sort='$sortmarry '+ordered.map(c=>c.name).join('$')+'$';
  $('sortOutput').value=sort;ciList=[];ciIndex=0;
  for(const ch of ordered){const index=Number(data.selectedImages[ch.name]);if(Number.isInteger(index)&&index>0)ciList.push('$ci '+ch.name+' $'+index);}
  renderCiButtons();
  $('sortWarning').textContent=sort.length>2000?'This command exceeds Discord’s 2,000-character limit. Do not send as-is. This app preserves the full order and does not guess whether splitting $sortmarry is safe.':sort.length+' characters · review and copy manually.';
  showToast('Sort and image command previews generated');
};
buildCommandsFromGroups=function(groupedByKey,prefix,suffixFn,keyLabel){
  const container=$('commands').querySelector('.commands-section');let total=0;
  for(const key of Object.keys(groupedByKey).sort((a,b)=>a.localeCompare(b))){
    const chars=groupedByKey[key];let commands;
    try{if(/[\r\n$]/.test(key))throw Error('Note or color contains a command delimiter; edit it first.');commands=ToolkitCore.chunk(prefix,chars.map(c=>c.name),suffixFn(key));}
    catch(e){const warning=document.createElement('p');warning.className='notice';warning.textContent=e.message;container.append(warning);continue;}
    total+=chars.length;
    commands.forEach((command,i)=>{
      const item=document.createElement('div');item.className='command-item';
      const label=document.createElement('div');label.className='command-series';label.textContent=keyLabel+': '+(key||'None')+' · '+chars.length+' characters'+(commands.length>1?' ('+(i+1)+'/'+commands.length+')':'');
      const preview=document.createElement('div');preview.className='command-text';preview.textContent=command;
      const b=document.createElement('button');b.className='btn-primary';b.textContent='Copy command';b.onclick=async()=>{if(await copySafe(command))flashButton(b);};
      item.append(label,preview,b);container.append(item);
    });
  }
  return total;
};
function moveSelected(delta){
  const data=getData(),ordered=data.characters.slice().sort((a,b)=>a.sortOrder-b.sortOrder);
  if(!selectedTileIds.size||!ordered.some(c=>selectedTileIds.has(c.id)))return showToast('Select one or more characters first.',true);
  // Adjacent swaps move selected blocks without changing their relative order.
  const start=delta<0?1:ordered.length-2,end=delta<0?ordered.length:-1;
  for(let i=start;i!==end;i+=delta<0?1:-1){const j=i+delta;if(selectedTileIds.has(ordered[i]?.id)&&!selectedTileIds.has(ordered[j]?.id))[ordered[i],ordered[j]]=[ordered[j],ordered[i]];}
  ordered.forEach((c,i)=>c.sortOrder=i);saveStore();renderSorterGrid();showToast('Order updated');
}
async function createVisualGroup(){
  const name=(await showPrompt('Visual group name',''))?.trim();if(!name)return;
  const data=getData();if(data.groups.some(g=>g.name.toLowerCase()===name.toLowerCase()))return showToast('A group with that name already exists.',true);
  const color=(await showPrompt('Group color (#RRGGBB)','#a78bfa'))?.trim();if(!color)return;if(!ToolkitCore.hex(color))return showToast('Enter a valid hex color.',true);
  const group={id:cryptoId(),name,color};data.groups.push(group);for(const ch of data.characters)if(selectedTileIds.has(ch.id))ch.groupId=group.id;
  saveStore();renderSorterGrid();showToast('Visual group created.');
}
async function assignSelectedGroup(){
  if(!selectedTileIds.size)return showToast('Select one or more tiles first.',true);
  const data=getData();if(!data.groups.length)return createVisualGroup();
  const dialog=document.createElement('dialog');dialog.className='group-dialog';const heading=document.createElement('h2');heading.textContent='Assign visual group';
  const select=document.createElement('select');select.setAttribute('aria-label','Group');select.add(new Option('No group',''));
  for(const g of data.groups)select.add(new Option(g.name,g.id));const assign=document.createElement('button');assign.textContent='Assign';const close=document.createElement('button');close.textContent='Cancel';
  assign.onclick=()=>{for(const ch of data.characters)if(selectedTileIds.has(ch.id))ch.groupId=select.value||null;saveStore();renderSorterGrid();dialog.close();};
  close.onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove());dialog.append(heading,select,assign,close);document.body.append(dialog);dialog.showModal();
}
const baseTile=createTile;
createTile=function(ch){
  const tile=baseTile(ch);
  const group=getData().groups.find(g=>g.id===ch.groupId);
  if(group){const tag=document.createElement('div');tag.className='group-tag';tag.style.borderColor=ToolkitCore.hex(group.color)||'#a78bfa';tag.textContent=group.name;tile.append(tag);}
  if(!ToolkitCore.image(ch.image)){const blank=document.createElement('div');blank.className='empty-image';blank.textContent='No image available';tile.prepend(blank);}
  const tools=document.createElement('div');tools.className='tile-tools';
  const gallery=tile.querySelector('.gallery-btn'),remove=tile.querySelector('.delete-btn');
  if(gallery){gallery.textContent='Image';tools.append(gallery);}if(remove){remove.textContent='Remove';tools.append(remove);}
  for(const delta of [-1,1]){const b=document.createElement('button');b.textContent=delta<0?'↑ Earlier':'↓ Later';b.setAttribute('aria-label',(delta<0?'Move earlier: ':'Move later: ')+ch.name);b.onclick=e=>{e.stopPropagation();selectedTileIds.clear();selectedTileIds.add(ch.id);moveSelected(delta);};tools.append(b);}
  tile.append(tools);return tile;
};
async function manageVisualGroups(){
  const data=getData();
  if(!data.groups.length)return showToast('Create a visual group first.',true);
  const dialog=document.createElement('dialog');dialog.className='group-dialog';
  const title=document.createElement('h2');title.textContent='Manage visual groups';dialog.append(title);
  for(const group of data.groups){
    const row=document.createElement('div');row.className='tile-tools';
    const name=document.createElement('input');name.type='text';name.value=group.name;name.setAttribute('aria-label','Group name');
    const color=document.createElement('input');color.type='color';color.value=group.color?.length===7?group.color:'#a78bfa';color.setAttribute('aria-label','Group color');
    const save=document.createElement('button');save.textContent='Save';save.onclick=()=>{
      const value=name.value.trim();if(!value||data.groups.some(g=>g!==group&&g.name.toLowerCase()===value.toLowerCase()))return showToast('Choose a unique nonempty name.',true);
      group.name=value;group.color=color.value;saveStore();renderSorterGrid();showToast('Group updated');
    };
    const remove=document.createElement('button');remove.textContent='Delete group';remove.onclick=()=>{
      for(const c of data.characters)if(c.groupId===group.id)c.groupId=null;
      data.groups=data.groups.filter(g=>g!==group);saveStore();renderSorterGrid();row.remove();showToast('Group removed. Characters retained; undo available.');
    };row.append(name,color,save,remove);dialog.append(row);
  }
  const close=document.createElement('button');close.textContent='Done';close.onclick=()=>dialog.close();dialog.append(close);dialog.addEventListener('close',()=>dialog.remove());document.body.append(dialog);dialog.showModal();
}
const baseRenderSorter=renderSorterGrid;
renderSorterGrid=function(){baseRenderSorter();const n=getData().characters.length;$('collectionCount').textContent=n+' characters';$('sorterEmpty').hidden=!!n;};
const baseRenderWish=renderWishlist;
renderWishlist=function(){baseRenderWish();if(!getData().wishlist.length){const e=document.createElement('div');e.className='empty-state';e.textContent='Your wishlist is empty. Import your Discord list or add a character below.';$('wishlistContainer').append(e);}};
const baseDisplaySeries=displaySeries;
displaySeries=function(){baseDisplaySeries();if(!getData().characters.length){const e=document.createElement('div');e.className='empty-state';e.textContent='No characters yet. Import your collection in Sorter first.';$('seriesGrid').append(e);}};
const baseToggleRanking=toggleRanking;
toggleRanking=function(enabled){
  baseToggleRanking(enabled);
  if(enabled){
    for(const group of document.querySelectorAll('#seriesGrid .series-card')){
      const chars=JSON.parse(group.dataset.charIds).map(findCharById).filter(Boolean);
      let i=Math.max(0,...chars.map(c=>c.rank||0));for(const c of chars)if(!c.rank)c.rank=++i;
    }saveStore();displaySeries();
  }
};
async function timedFetch(url,options={}){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);
  try{const r=await fetch(url,{...options,signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)throw Error('HTTP '+r.status);return r;}finally{clearTimeout(timeout);}
}
function localProxyUrl(url){return 'http://localhost:8000/'+url;}
async function getMudaePage(url){
  for(const endpoint of [url,localProxyUrl(url)])try{const r=await timedFetch(endpoint);const html=await r.text();if(html.includes('/uploads/'))return html;}catch{}
  return null;
}
fetchImageAsBlob=async function(url){
  if(!ToolkitCore.image(url))return null;
  for(const endpoint of [url,localProxyUrl(url)])try{const r=await timedFetch(endpoint);const blob=await r.blob();if(!blob.type.startsWith('image/')||blob.size>30*1024*1024)continue;return URL.createObjectURL(blob);}catch{}
  return null;
};
let galleryRequest=0;
openGallery=async function(charId){
  const profile=Store.activeProfileId,seq=++galleryRequest,ch=getData().characters.find(c=>c.id===charId);if(!ch)return;
  activeGalleryCharId=charId;$('galleryModal').classList.add('show');$('modalTitle').textContent='Choose image · '+ch.name;
  const box=$('galleryContainer');box.textContent='Looking up indexed images…';
  const number=ch.image?.match(/\/uploads\/(\d+)\//)?.[1];const target='https://mudae.net/character/'+(number?number+'/':'')+encodeURIComponent(ch.name);
  const cacheKey='__verified__:'+ch.name;
  const known=Array.isArray(galleryCache[cacheKey])?galleryCache[cacheKey]:[];
  const raw=known.length?null:await getMudaePage(target);if(seq!==galleryRequest||Store.activeProfileId!==profile)return;
  box.textContent='';
  const choose=(src,index)=>{
    if(Store.activeProfileId!==profile||!getData().characters.some(c=>c.id===charId))return;
    getData().selectedImages[ch.name]=index;ch.image=src;saveStore();closeGallery();renderSorterGrid();
  };
  // Only explicit page indexes are trusted; never use scraped or cache order
  // as a $ci index. Legacy cached URLs remain available for visual reference.
  const indexed=new Map(known.filter(pair=>Array.isArray(pair)&&Number.isInteger(pair[0])&&pair[0]>0&&ToolkitCore.image(pair[1])&&new URL(pair[1]).hostname==='mudae.net'));
  if(raw){const doc=new DOMParser().parseFromString(raw,'text/html');
    for(const img of doc.querySelectorAll('img')){
      const src=ToolkitCore.image(img.getAttribute('src'));const label=img.closest('[title]')?.getAttribute('title')||img.getAttribute('alt')||'';
      const idx=Number(label.match(/Image\s+(\d+)/i)?.[1]);
      if(src&&idx>0&&new URL(src).hostname==='mudae.net'&&src.includes('/uploads/')&&(!number||src.includes('/uploads/'+number+'/')))indexed.set(idx,src);
    }
  }
  const images=[...indexed].sort((a,b)=>a[0]-b[0]);if(images.length){galleryCache[ch.name]=images.map(x=>x[1]);galleryCache[cacheKey]=images;saveGalleryCache();}
  const message=document.createElement('p');message.className='guide';message.textContent=images.length?'Select a verified image number.':'Image indexes could not be verified. Open the official page and enter the exact image number. No public proxies were used.';box.append(message);
  const link=document.createElement('a');link.href=target;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Open character on Mudae ↗';box.append(link);
  const list=document.createElement('div');list.className='gallery-list';
  for(const [index,src] of images){const b=document.createElement('button');const img=document.createElement('img');img.src=src;img.alt='Image '+index;img.loading='lazy';b.append(img,document.createTextNode('Image '+index));b.onclick=()=>choose(src,index);list.append(b);}box.append(list);
  if(known.length){const retry=document.createElement('button');retry.textContent='Refresh image list';retry.onclick=()=>{delete galleryCache[cacheKey];openGallery(charId);};box.append(retry);}
  const manual=document.createElement('div');manual.className='gallery-manual';const input=document.createElement('input');input.type='text';input.placeholder='Official image URL';input.setAttribute('aria-label','Official image URL');
  const numberInput=document.createElement('input');numberInput.type='number';numberInput.min='1';numberInput.placeholder='Image number';numberInput.setAttribute('aria-label','Exact Mudae image number');
  const b=document.createElement('button');b.textContent='Use manual image';b.onclick=()=>{const src=ToolkitCore.image(input.value),idx=Number(numberInput.value);if(!src||new URL(src).hostname!=='mudae.net'||!src.includes('/uploads/')||!Number.isInteger(idx)||idx<1)return showToast('Enter a valid mudae.net image URL and its exact positive index.',true);choose(src,idx);};
  manual.append(input,numberInput,b);box.append(manual);
};
const previousCloseGallery=closeGallery;closeGallery=()=>{galleryRequest++;previousCloseGallery();};
clearGalleryCache=async function(){if(!await showConfirm('Remove cached gallery URLs? Selected images in profiles are not changed.','Clear image cache?'))return;galleryCache={};try{localStorage.removeItem('mudaeToolkit_galleryCache');}catch{}showToast('Cache cleared');};
searchWishlistCharacter=async function(){
  const name=$('wishlistCharSearchInput').value.trim(),box=$('wishlistCharSearchResults'),profile=Store.activeProfileId;if(!name||/[$\r\n]/.test(name))return showToast('Enter a valid character name.',true);
  box.textContent='Searching…';
  const local=getData().characters.filter(c=>c.name.toLowerCase().includes(name.toLowerCase())).slice(0,12);
  const add=(name,image)=>{if(Store.activeProfileId!==profile)return;if(getData().wishlist.some(w=>w.name.toLowerCase()===name.toLowerCase()))return showToast('That character is already in your wishlist.',true);getData().wishlist.push({name,image,star:false,owned:false,sphereLevel:0});saveStore();renderWishlist();showToast('Added '+name);};
  const render=(label,src)=>{const b=document.createElement('button');b.textContent='Add '+label;b.onclick=()=>add(label,src);box.append(b);};
  box.textContent='';for(const c of local)render(c.name,c.image);
  render(name,null);
  const status=document.createElement('p');status.textContent='You may add by name without a network lookup. Checking Mudae for a matching official name…';box.append(status);
  const raw=await getMudaePage('https://mudae.net/character/'+encodeURIComponent(name));if(Store.activeProfileId!==profile||!status.isConnected)return;
  if(!raw){status.textContent='Mudae lookup unavailable (CORS or network). Use the manual add button.';return;}
  const doc=new DOMParser().parseFromString(raw,'text/html'),official=doc.querySelector('.character-title,h1,.title,.name')?.textContent.trim()||name;
  const img=[...doc.querySelectorAll('img')].map(i=>ToolkitCore.image(i.getAttribute('src'))).find(u=>u&&u.includes('mudae.net/uploads/'));status.textContent='Official lookup returned:';render(official,img||null);
};
const baseSwitchTab=switchTab;
const tabDetails={sorter:['Sorter','Organize your shared harem, choose images and preview sort commands.'],noter:['Noter','Group, filter, rank and annotate your collection. Changes stay local.'],wishlist:['Wishlist','Manage your desired list and compare it with your last confirmed Discord baseline.'],colors:['Colors','Sample palettes from character images, then review each color command.'],cropper:['Cropper','Prepare static images or GIFs at 225 × 350 px.'],commands:['Command reference','Search the original Mudae command and flag reference.'],ocsolver:['$oc Solver','Track revealed cells and estimate the next move. Teal classification remains unverified.']};
switchTab=function(name){baseSwitchTab(name);const details=tabDetails[name];if(details){$('workspaceTitle').textContent=details[0];$('workspaceDescription').textContent=details[1];}document.querySelectorAll('.tab').forEach(b=>b.setAttribute('aria-current',b.dataset.tab===name?'page':'false'));};
const originalBanner=generateBanner;
generateBanner=async function(){try{await originalBanner();}catch(e){setBannerStatus('Banner export failed: '+e.message);$('bannerGenBtn').disabled=false;$('bannerCancelBtn').style.display='none';}};
function ensureFocusInModal(){
  const modals=Array.from(document.querySelectorAll('.modal-overlay.show'));const modal=modals.at(-1);
  if(!modal)return;
  const controls=Array.from(modal.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href]')).filter(el=>el.getClientRects().length);
  if(!modal.contains(document.activeElement))controls[0]?.focus();
  return {modal,controls};
}
document.addEventListener('keydown',e=>{
  if(e.key!=='Tab')return;
  const current=ensureFocusInModal();if(!current||!current.controls.length)return;
  const first=current.controls[0],last=current.controls.at(-1);
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
  else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
});
document.addEventListener('DOMContentLoaded',()=>{
  const report=document.createElement('pre');report.id='importReport';report.className='notice import-report';report.hidden=true;$('sorterInput').after(report);
  const warn=document.createElement('p');warn.id='sortWarning';warn.className='guide';warn.textContent='Generate a preview after arranging characters.';$('sortOutput').after(warn);
  const undo=document.createElement('button');undo.textContent='Undo edit';undo.setAttribute('onclick','undoGrid()');const redo=document.createElement('button');redo.textContent='Redo edit';redo.setAttribute('onclick','redoGrid()');$('storageStatus').after(undo,redo);updateHistoryButtons();
  const clear=document.createElement('button');clear.textContent='Confirm Discord wishlist is empty';clear.onclick=markWishlistCleared;$('wishlistPendingChanges').after(clear);
  const manage=document.createElement('button');manage.textContent='Manage groups';manage.onclick=manageVisualGroups;document.querySelector('.collection-actions')?.append(manage);
  const original=document.createElement('button');original.textContent='Export pre-overhaul data';original.onclick=()=>{const data=originalRaw||localStorage.getItem('mudaeToolkit_v1_pre_overhaul')||localStorage.getItem('mudae-autosave');if(data)downloadText('mudae-pre-overhaul.json',data);else showToast('No earlier data found.',true);};document.querySelector('.topbar-right')?.append(original);
  for(const header of document.querySelectorAll('.collapsible-header')){header.tabIndex=0;header.setAttribute('role','button');header.setAttribute('aria-expanded',String(header.nextElementSibling.classList.contains('expanded')));header.addEventListener('keydown',e=>{if(e.target===header&&(e.key==='Enter'||e.key===' ')){e.preventDefault();header.click();}});header.addEventListener('click',()=>header.setAttribute('aria-expanded',String(header.nextElementSibling.classList.contains('expanded'))));}
  for(const info of document.querySelectorAll('.info-icon'))info.tabIndex=0;
  document.querySelectorAll('textarea,input:not([type=hidden]),select').forEach(el=>{if(!el.getAttribute('aria-label')&&!el.labels?.length)el.setAttribute('aria-label',el.placeholder||el.id||'Input');});
  document.querySelectorAll('.modal-overlay').forEach(el=>{el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');const title=el.querySelector('h3,h2');if(title?.id)el.setAttribute('aria-labelledby',title.id);});
  if(typeof MutationObserver!=='undefined'){
    let priorFocus=null,open=false;
    const observer=new MutationObserver(()=>{const current=document.querySelector('.modal-overlay.show');if(current&&!open){priorFocus=document.activeElement;open=true;ensureFocusInModal();}else if(!current&&open){open=false;if(priorFocus?.isConnected)priorFocus.focus();}});
    document.querySelectorAll('.modal-overlay').forEach(el=>observer.observe(el,{attributes:true,attributeFilter:['class']}));
  }
  const crop=$('cropperSourceWrap');if(crop){crop.tabIndex=0;crop.setAttribute('aria-label','Crop position. Arrow keys move crop box.');const shift=(dx,dy)=>{if(!cropState.displayW)return;cropState.cropX=Math.max(0,Math.min(cropState.displayW-cropState._boxW,cropState.cropX+dx));cropState.cropY=Math.max(0,Math.min(cropState.displayH-cropState._boxH,cropState.cropY+dy));updateCropBox();updatePreview();};crop.addEventListener('keydown',e=>{const d={ArrowLeft:[-5,0],ArrowRight:[5,0],ArrowUp:[0,-5],ArrowDown:[0,5]}[e.key];if(d){e.preventDefault();shift(...d);}});const row=document.createElement('div');row.className='tile-tools';for(const [label,dx,dy] of [['← Left',-5,0],['Right →',5,0],['↑ Up',0,-5],['↓ Down',0,5]]){const b=document.createElement('button');b.textContent=label;b.onclick=()=>shift(dx,dy);row.append(b);}crop.after(row);}
  document.querySelectorAll('.info-icon .tooltip').forEach(el=>{if(el.textContent.includes('automatically types')||el.textContent.includes('automatically sends'))el.textContent='Manual AutoHotkey v2 clipboard queue. Ctrl+Alt+N copies one command; paste it yourself. Ctrl+Alt+Q exits.';});
  switchTab('sorter');
});
