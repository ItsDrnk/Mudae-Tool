/* =========================================================================
   QUICK NOTES (floating panel)
   ========================================================================= */

function toggleQuickNotesPanel(){
  document.getElementById('quickNotesPanel').classList.toggle('show');
}

function displayQuickNotes(){
  const list = document.getElementById('quickNotesList');
  list.innerHTML = '';
  const isColorCode = /^#([0-9a-fA-F]{3}){1,2}$/;

  getData().quickNotes.forEach((note, idx) => {
    const noteEl = document.createElement('div');
    noteEl.className = 'quick-note';
    noteEl.tabIndex=0;
    noteEl.setAttribute('role','button');
    noteEl.setAttribute('aria-label','Copy note '+note);
    noteEl.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();noteEl.click();}};
    noteEl.onclick = async (e) => {
      if(e.target.classList.contains('quick-note-remove')) return;
      if(!await copySafe(note))return;
      noteEl.classList.add('copied');
      setTimeout(()=>noteEl.classList.remove('copied'), 150);
    };

    if(isColorCode.test(note)){
      const dot = document.createElement('div');
      dot.className = 'color-indicator';
      dot.style.backgroundColor = note;
      noteEl.appendChild(dot);
    }
    noteEl.appendChild(document.createTextNode(note));

    const removeSpan = document.createElement('button');
    removeSpan.setAttribute('aria-label','Remove quick note '+note);
    removeSpan.className = 'quick-note-remove';
    removeSpan.textContent = '×';
    removeSpan.title = 'Remove';
    removeSpan.onclick = (e) => { e.stopPropagation(); removeQuickNote(idx); };

    noteEl.appendChild(document.createTextNode(' '));
    noteEl.appendChild(removeSpan);
    list.appendChild(noteEl);
  });
}

function addQuickNote(){
  const input = document.getElementById('newQuickNote');
  const note = input.value.trim();
  const data = getData();
  if(note && data.quickNotes.indexOf(note) === -1){
    data.quickNotes.push(note);
    displayQuickNotes();
    input.value = '';
    saveStore();
  }
}
function removeQuickNote(idx){
  getData().quickNotes.splice(idx, 1);
  displayQuickNotes();
  saveStore();
}
document.getElementById('newQuickNote').addEventListener('keydown', (e) => { if(e.key === 'Enter') addQuickNote(); });


