/* =========================================================================
   GENERIC CONFIRM / PROMPT MODALS
   Replace native confirm()/prompt() everywhere in this app — the native
   "this page says" dialogs look messy/inconsistent across browsers and were
   also observed to interfere with the document keydown listener (Ctrl+Z undo
   stopped firing right after a native confirm() closed). These promise-based
   versions avoid both problems. (Per user preference — keep using these for
   any future dialogs instead of confirm()/prompt().)
   ========================================================================= */
let _confirmModalResolve = null;
function showConfirm(message, title){
  return new Promise(resolve => {
    document.getElementById('confirmModalTitle').textContent = title || 'Are you sure?';
    document.getElementById('confirmModalMessage').textContent = message;
    document.getElementById('confirmModal').classList.add('show');
    _confirmModalResolve = (result) => {
      document.getElementById('confirmModal').classList.remove('show');
      _confirmModalResolve = null;
      resolve(result);
    };
  });
}

let _textPromptModalResolve = null;
function showPrompt(title, defaultValue){
  return new Promise(resolve => {
    document.getElementById('textPromptModalTitle').textContent = title || 'Enter a value';
    const input = document.getElementById('textPromptModalInput');
    input.value = defaultValue || '';
    document.getElementById('textPromptModal').classList.add('show');
    setTimeout(() => { input.focus(); input.select(); }, 0);
    _textPromptModalResolve = (result) => {
      document.getElementById('textPromptModal').classList.remove('show');
      _textPromptModalResolve = null;
      resolve(result);
    };
  });
}
// allow Enter key to submit the text prompt modal
document.addEventListener('keydown', (e) => {
  if(e.key === 'Enter' && document.getElementById('textPromptModal').classList.contains('show')){
    if(document.activeElement && document.activeElement.id === 'textPromptModalInput'){
      _textPromptModalResolve(document.getElementById('textPromptModalInput').value);
    }
  }
  if(e.key === 'Escape'){
    if(document.getElementById('confirmModal').classList.contains('show') && _confirmModalResolve) _confirmModalResolve(false);
    if(document.getElementById('textPromptModal').classList.contains('show') && _textPromptModalResolve) _textPromptModalResolve(null);
    hideTileActionMenu();
  }
});

/* ---- Tile right-click action menu (replaces prompt()-based group menu) ---- */
function hideTileActionMenu(){
  document.getElementById('tileActionMenu').classList.remove('show');
}
document.addEventListener('click', (e) => {
  const menu = document.getElementById('tileActionMenu');
  if(menu.classList.contains('show') && !menu.contains(e.target)) hideTileActionMenu();
});
function showTileActionMenu(ch, x, y){
  const menu = document.getElementById('tileActionMenu');
  menu.innerHTML = '';

  if(selectedTileIds.has(ch.id) && selectedTileIds.size > 1){
    const removeSelBtn = document.createElement('button');
    removeSelBtn.className = 'danger-item';
    removeSelBtn.textContent = `✕ Remove ${selectedTileIds.size} selected characters`;
    removeSelBtn.onclick = () => { hideTileActionMenu(); removeSelectedTiles(); };
    menu.appendChild(removeSelBtn);
    menu.appendChild(document.createElement('hr'));
  }

  const removeBtn = document.createElement('button');
  removeBtn.className = 'danger-item';
  removeBtn.textContent = '✕ Remove character (divorced/traded)';
  removeBtn.onclick = () => { hideTileActionMenu(); removeCharacter(ch.id); };
  menu.appendChild(removeBtn);

  menu.style.left = Math.min(x, window.innerWidth - 200) + 'px';
  menu.style.top = Math.min(y, window.innerHeight - 150) + 'px';
  menu.classList.add('show');
}



