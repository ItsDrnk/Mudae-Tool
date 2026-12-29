/* =========================================================================
   MASTER RENDER / INIT
   ========================================================================= */

function applyUiStateToControls(){
  const ui = getData().ui;

  document.querySelectorAll('#group-nogroup-btn,#group-series-btn,#group-note-btn,#group-color-btn,#group-keys-btn,#group-kakera-btn,#group-gender-btn,#group-roulette-btn,#group-owner-btn')
    .forEach(b => b.classList.remove('active'));
  const groupBtn = document.getElementById(`group-${ui.grouping}-btn`);
  if(groupBtn) groupBtn.classList.add('active');
  document.getElementById('kakera-range-container').style.display = ui.grouping === 'kakera' ? 'flex' : 'none';
  document.getElementById('keys-range-container').style.display = ui.grouping === 'keys' ? 'flex' : 'none';

  document.querySelectorAll('#sort-alpha-btn,#sort-count-btn').forEach(b => b.classList.remove('active'));
  const sortBtn = document.getElementById(`sort-${ui.sortMethod}-btn`);
  if(sortBtn) sortBtn.classList.add('active');

  document.getElementById('ranking-on-btn').classList.toggle('active', ui.rankingEnabled);
  document.getElementById('ranking-off-btn').classList.toggle('active', !ui.rankingEnabled);

  for(let i=1;i<=4;i++){ const b = document.getElementById(`grid-btn-${i}`); if(b) b.classList.remove('active'); }
  const colBtn = document.getElementById(`grid-btn-${ui.preferredColumns}`);
  if(colBtn) colBtn.classList.add('active');
  const grid = document.getElementById('seriesGrid');
  if(grid) grid.style.gridTemplateColumns = `repeat(${ui.preferredColumns}, minmax(300px, 1fr))`;

  document.getElementById('deselected-show-btn').classList.toggle('active', ui.showDeselected);
  document.getElementById('deselected-hide-btn').classList.toggle('active', !ui.showDeselected);
  document.getElementById('disabled-icon-show-btn').classList.toggle('active', ui.showDisabledIcon);
  document.getElementById('disabled-icon-hide-btn').classList.toggle('active', !ui.showDisabledIcon);
  document.body.classList.toggle('hide-disabled-emoji', !ui.showDisabledIcon);

  document.getElementById('fit-on-btn').classList.toggle('active', ui.fitToScreen);
  document.getElementById('fit-off-btn').classList.toggle('active', !ui.fitToScreen);
  document.body.classList.toggle('fit-width', ui.fitToScreen);

  const tileSize = ui.tileSize || 140;
  document.documentElement.style.setProperty('--tile-size', tileSize + 'px');
  const tileSlider = document.getElementById('tileSizeSlider');
  if(tileSlider) tileSlider.value = tileSize;
  const tileLabel = document.getElementById('tileSizeLabel');
  if(tileLabel) tileLabel.textContent = tileSize + 'px';
}

function refreshDataViews(){
  renderSorterGrid();

  const hasChars = getData().characters.length > 0;
  document.getElementById('generateNoteBtn').disabled = !hasChars;
  document.getElementById('generateColorBtn').disabled = !hasChars;
  document.getElementById('playerStatsBtn').disabled = !hasChars;
  document.getElementById('commands').innerHTML = '';
  document.getElementById('goToCommandsBtn').style.display = 'none';
  document.getElementById('playerStatsSection').style.display = 'none';
  document.getElementById('seriesGrid').style.display = '';
  document.getElementById('commands').style.display = '';
  displaySeries();
  updateNoterStats();

  renderWishlist();
  populateOwnerFilter();
}

function renderEverything(){
  renderProfileSelect();
  applyUiStateToControls();
  populateOwnerFilter();
  displayQuickNotes();

  refreshDataViews();

  // NOTE: this resets undo/redo history — only call renderEverything() on a
  // "fresh load" type action (profile switch, full parse/replace, import).
  // For small edits (single character delete, group tweak, etc.) call
  // refreshDataViews() instead so pushGridState()'s snapshot survives and
  // Ctrl+Z actually has something to undo to.
  undoStack = [];
  redoStack = [];
  pushGridState();
}

window.addEventListener('DOMContentLoaded', function(){
  loadGalleryCache();
  loadStoreFromDisk();
  renderEverything();
});


