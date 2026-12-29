/* =========================================================================
   SORTER TAB
   ========================================================================= */

let draggedCharId = null;
let draggedCharIds = null; // set when dragging a multi-tile selection as a block
let selectedTileIds = new Set(); // transient multi-select state for the sorter grid
let lastClickedTileId = null;
let undoStack = [];
let redoStack = [];
const MAX_HISTORY = 100;


var pushGridState; // implemented by workspace controller

var undoGrid; // implemented by workspace controller
var redoGrid; // implemented by workspace controller
document.addEventListener('keydown', function(e){
  const tag = (e.target.tagName || '').toLowerCase();
  if(tag === 'input' || tag === 'textarea') return;
  if((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z'){ e.preventDefault(); undoGrid(); }
  if((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z'){ e.preventDefault(); redoGrid(); }
  // No global single-letter clipboard shortcut.
  if(e.key === 'Escape' && selectedTileIds.size > 0){ clearTileSelection(); }
});

/* ---- gallery image cache (per-profile would bloat storage; keep global, keyed by name) ---- */
let galleryCache = {};
function loadGalleryCache(){
  try{ galleryCache = JSON.parse(localStorage.getItem('mudaeToolkit_galleryCache') || '{}'); }
  catch(e){ galleryCache = {}; }
}
function saveGalleryCache(){
  try{ localStorage.setItem('mudaeToolkit_galleryCache', JSON.stringify(galleryCache)); }catch(e){}
}
var clearGalleryCache; // implemented by workspace controller

function renderSorterGrid(){
  const data = getData();
  const grid = document.getElementById('sorterGrid');
  grid.innerHTML = '';

  // drop stale selection ids (e.g. characters removed elsewhere)
  const liveIds = new Set(data.characters.map(c => c.id));
  let selectionChanged = false;
  selectedTileIds.forEach(id => { if(!liveIds.has(id)){ selectedTileIds.delete(id); selectionChanged = true; } });
  if(selectionChanged) updateSelectionToolbar();

  // sort by sortOrder for stable display
  const ordered = data.characters.slice().sort((a,b) => (a.sortOrder||0) - (b.sortOrder||0));

  ordered.forEach(ch => grid.appendChild(createTile(ch)));
  updateSelectionToolbar();
}

/* ---- Multi-select ---- */
function updateSelectionToolbar(){
  const toolbar = document.getElementById('selectionToolbar');
  const countEl = document.getElementById('selectionCount');
  if(!toolbar || !countEl) return;
  if(selectedTileIds.size > 0){
    toolbar.style.display = 'flex';
    countEl.textContent = `${selectedTileIds.size} selected`;
  } else {
    toolbar.style.display = 'none';
  }
  document.querySelectorAll('#sorterGrid .tile').forEach(t => {
    t.classList.toggle('tile-selected', selectedTileIds.has(t.dataset.id));
    const checkbox=t.querySelector('.tile-select-check'); if(checkbox){checkbox.textContent=selectedTileIds.has(t.dataset.id)?'✓':'○'; checkbox.setAttribute('aria-pressed',String(selectedTileIds.has(t.dataset.id)));}
  });
}

function clearTileSelection(){
  selectedTileIds.clear();
  updateSelectionToolbar();
}

function removeSelectedTiles(){
  removeCharactersBulk(Array.from(selectedTileIds));
}

function handleTileClick(ch, e){
  const data = getData();
  const ordered = data.characters.slice().sort((a,b)=>(a.sortOrder||0)-(b.sortOrder||0));

  if(e.shiftKey && lastClickedTileId !== null){
    const fromIdx = ordered.findIndex(c => c.id === lastClickedTileId);
    const toIdx = ordered.findIndex(c => c.id === ch.id);
    if(fromIdx !== -1 && toIdx !== -1){
      const [lo, hi] = fromIdx < toIdx ? [fromIdx, toIdx] : [toIdx, fromIdx];
      for(let i = lo; i <= hi; i++) selectedTileIds.add(ordered[i].id);
    }
  } else if(e.ctrlKey || e.metaKey){
    if(selectedTileIds.has(ch.id)) selectedTileIds.delete(ch.id);
    else selectedTileIds.add(ch.id);
    lastClickedTileId = ch.id;
  } else {
    // plain click: if it's the only thing selected, toggle it off; otherwise select just this one
    if(selectedTileIds.size === 1 && selectedTileIds.has(ch.id)){
      selectedTileIds.delete(ch.id);
    } else {
      selectedTileIds.clear();
      selectedTileIds.add(ch.id);
    }
    lastClickedTileId = ch.id;
  }
  updateSelectionToolbar();
}

function createTile(ch){
  const tile = document.createElement('div');
  tile.className = 'tile';
  if(selectedTileIds.has(ch.id)) tile.classList.add('tile-selected');
  tile.draggable = true;
  tile.dataset.id = ch.id;

  const check = document.createElement('button');
  check.type='button'; check.setAttribute('aria-label','Select '+ch.name);
  check.className = 'tile-select-check';
  check.textContent = selectedTileIds.has(ch.id) ? '✓' : '';
  check.title = 'Select for multi-move';
  check.onclick = (e) => { e.stopPropagation(); if(selectedTileIds.has(ch.id))selectedTileIds.delete(ch.id);else selectedTileIds.add(ch.id);lastClickedTileId=ch.id;updateSelectionToolbar(); };
  tile.appendChild(check);

  tile.onclick = (e) => { handleTileClick(ch, e); };

  tile.ondragstart = (e) => {
    e.dataTransfer?.setData('text/plain',ch.id);
    pushGridState();
    if(selectedTileIds.has(ch.id) && selectedTileIds.size > 1){
      // dragging a selected tile moves the whole selection as a block
      const data = getData();
      const ordered = data.characters.slice().sort((a,b)=>(a.sortOrder||0)-(b.sortOrder||0));
      draggedCharIds = ordered.filter(c => selectedTileIds.has(c.id)).map(c => c.id);
    } else {
      selectedTileIds.clear();
      selectedTileIds.add(ch.id);
      lastClickedTileId = ch.id;
      draggedCharIds = [ch.id];
      updateSelectionToolbar();
    }
    draggedCharId = ch.id;
  };
  tile.ondragover = (e) => { e.preventDefault(); };
  tile.ondragend = () => { draggedCharId=null;draggedCharIds=null; };
  tile.ondrop = (e) => {
    e.preventDefault();
    if(!draggedCharIds || draggedCharIds.length === 0) return;
    if(draggedCharIds.includes(ch.id)) return; // dropped on one of the dragged tiles itself
    const data = getData();
    const ordered = data.characters.slice().sort((a,b)=>(a.sortOrder||0)-(b.sortOrder||0));
    const draggedSet = new Set(draggedCharIds);
    const draggedChars = draggedCharIds.map(id => ordered.find(c => c.id === id)).filter(Boolean);
    const remaining = ordered.filter(c => !draggedSet.has(c.id));
    let toIdx = remaining.findIndex(c => c.id === ch.id);
    if(toIdx === -1) toIdx = remaining.length;
    remaining.splice(toIdx, 0, ...draggedChars);
    remaining.forEach((c, i) => c.sortOrder = i);
    draggedCharId = null;
    draggedCharIds = null;
    saveStore();
    renderSorterGrid();
  };

  if(ToolkitCore.image(ch.image)){
    const img = document.createElement('img');
    img.src = ch.image;
    img.alt = ch.name; img.loading = 'lazy'; img.onerror = () => handleImageError(img);
    tile.appendChild(img);
  }

  const nameDiv = document.createElement('div');
  nameDiv.className = 'tile-name';
  nameDiv.textContent = ch.name;
  nameDiv.title = ch.name + (ch.note ? ' | ' + ch.note : '');
  tile.appendChild(nameDiv);

  const btn = document.createElement('button');
  btn.setAttribute('aria-label','Choose image for '+ch.name);
  btn.className = 'gallery-btn';
  btn.textContent = '🖼';
  btn.title = 'Pick a specific image (builds $ci command)';
  btn.onclick = (e) => { e.stopPropagation(); openGallery(ch.id); };
  tile.appendChild(btn);

  const delBtn = document.createElement('button');
  delBtn.setAttribute('aria-label','Remove '+ch.name);
  delBtn.className = 'delete-btn';
  delBtn.textContent = '✕';
  delBtn.title = 'Remove this character (divorced/traded away)';
  delBtn.onclick = (e) => { e.stopPropagation(); removeCharacter(ch.id); };
  tile.appendChild(delBtn);

  tile.oncontextmenu = (e) => {
    e.preventDefault();
    showTileActionMenu(ch, e.clientX, e.clientY);
  };

  return tile;
}

function removeCharacter(charId){
  const data = getData();
  const ch = data.characters.find(c => c.id === charId);
  if(!ch) return;
  showConfirm(`Remove "${ch.name}" from your list? (You can undo with Ctrl+Z)`, 'Remove character?').then(ok => {
    if(!ok) return;
    pushGridState();
    data.characters = data.characters.filter(c => c.id !== charId);
    selectedTileIds.delete(charId);
    saveStore();
    refreshDataViews();
    showToast(`Removed "${ch.name}"`);
  });
}

function removeCharactersBulk(charIds){
  if(!charIds || charIds.length === 0) return;
  const data = getData();
  showConfirm(`Remove ${charIds.length} character${charIds.length!==1?'s':''} from your list? (You can undo with Ctrl+Z)`, 'Remove characters?').then(ok => {
    if(!ok) return;
    pushGridState();
    const idSet = new Set(charIds);
    data.characters = data.characters.filter(c => !idSet.has(c.id));
    idSet.forEach(id => selectedTileIds.delete(id));
    saveStore();
    refreshDataViews();
    showToast(`Removed ${charIds.length} character${charIds.length!==1?'s':''}`);
  });
}

/* ---- $sortmarry + $ci ---- */
let ciList = [];
let ciIndex = 0;

var generateSortCommand; // implemented by workspace controller

function renderCiButtons(){
  const container = document.getElementById('ciContainer');
  container.innerHTML = '';
  ciList.forEach((cmd, i) => {
    const btn = document.createElement('button');
    btn.textContent = cmd;
    btn.style.display = 'block';
    btn.style.width = '100%';
    btn.style.marginBottom = '6px';
    btn.style.textAlign = 'left';
    btn.onclick = async () => {
      if(!await copySafe(cmd))return;
      flashButton(btn);
      ciIndex = i + 1;
      updateCiProgress();
      highlightCurrentCi();
    };
    container.appendChild(btn);
  });
  highlightCurrentCi();
  updateCiProgress();
}
var copyNextCi; // implemented by workspace controller
function highlightCurrentCi(){
  document.querySelectorAll('#ciContainer button').forEach((btn,i)=>{
    btn.style.outline = (i===ciIndex) ? '2px solid #00bfff' : 'none';
  });
}
function updateCiProgress(){
  document.getElementById('ciProgress').textContent = `Progress: ${ciIndex} / ${ciList.length}`;
}

var downloadCiAhk; // implemented by workspace controller

/* ---- Gallery ---- */
let activeGalleryCharId = null;
var openGallery; // implemented by workspace controller


function closeGallery(){
  document.getElementById('galleryModal').classList.remove('show');
}




