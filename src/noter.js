/* =========================================================================
   NOTER TAB
   Same getData().characters array, just grouped/filtered/displayed by
   series/note/color/etc instead of free-form drag order.
   ========================================================================= */

function setGrouping(method){
  getData().ui.grouping = method;
  document.querySelectorAll('#group-nogroup-btn,#group-series-btn,#group-note-btn,#group-color-btn,#group-keys-btn,#group-kakera-btn,#group-gender-btn,#group-roulette-btn,#group-owner-btn')
    .forEach(b => b.classList.remove('active'));
  document.getElementById(`group-${method}-btn`).classList.add('active');

  document.getElementById('kakera-range-container').style.display = method === 'kakera' ? 'flex' : 'none';
  document.getElementById('keys-range-container').style.display = method === 'keys' ? 'flex' : 'none';

  saveStore();
  displaySeries();
}

function sortGroups(method){
  if(getData().characters.length === 0) return;
  getData().ui.sortMethod = method;
  document.querySelectorAll('#sort-alpha-btn,#sort-count-btn').forEach(b=>b.classList.remove('active'));
  document.getElementById(`sort-${method}-btn`).classList.add('active');
  saveStore();
  displaySeries();
}

function toggleRanking(enabled){
  getData().ui.rankingEnabled = enabled;
  document.getElementById('ranking-on-btn').classList.toggle('active', enabled);
  document.getElementById('ranking-off-btn').classList.toggle('active', !enabled);
  saveStore();
  if(getData().characters.length > 0) displaySeries();
}

function changeGridColumns(columns){
  const grid = document.getElementById('seriesGrid');
  if(grid) grid.style.gridTemplateColumns = `repeat(${columns}, minmax(300px, 1fr))`;
  for(let i=1;i<=4;i++){ const b = document.getElementById(`grid-btn-${i}`); if(b) b.classList.remove('active'); }
  const activeBtn = document.getElementById(`grid-btn-${columns}`);
  if(activeBtn) activeBtn.classList.add('active');
  getData().ui.preferredColumns = columns;
  saveStore();
}

function toggleDeselectedVisibility(shouldShow){
  getData().ui.showDeselected = shouldShow;
  document.getElementById('deselected-show-btn').classList.toggle('active', shouldShow);
  document.getElementById('deselected-hide-btn').classList.toggle('active', !shouldShow);
  saveStore();
  if(getData().characters.length > 0) displaySeries();
}

function toggleDisabledIconVisibility(shouldShow){
  getData().ui.showDisabledIcon = shouldShow;
  document.getElementById('disabled-icon-show-btn').classList.toggle('active', shouldShow);
  document.getElementById('disabled-icon-hide-btn').classList.toggle('active', !shouldShow);
  document.querySelector('body').classList.toggle('hide-disabled-emoji', !shouldShow);
  saveStore();
}

function toggleFitToScreen(shouldFit){
  getData().ui.fitToScreen = shouldFit;
  document.getElementById('fit-on-btn').classList.toggle('active', shouldFit);
  document.getElementById('fit-off-btn').classList.toggle('active', !shouldFit);
  document.querySelector('body').classList.toggle('fit-width', shouldFit);
  saveStore();
}

function setTileSize(px){
  px = Number(px) || 140;
  getData().ui.tileSize = px;
  document.documentElement.style.setProperty('--tile-size', px + 'px');
  const slider = document.getElementById('tileSizeSlider');
  if(slider) slider.value = px;
  const label = document.getElementById('tileSizeLabel');
  if(label) label.textContent = px + 'px';
  saveStore();
}

function escapeHTML(str){
  if(typeof str !== 'string') return str;
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;');
}

function showNoterMessage(text, type){
  const el = document.getElementById('noterMessage');
  el.className = type === 'error' ? 'error-message' : 'success-message';
  el.style.color = type === 'error' ? 'var(--red)' : 'var(--green)';
  el.style.padding = '8px 0';
  el.textContent = text;
  setTimeout(()=>{ el.textContent=''; }, 5000);
}

function handleImageError(imgEl){
  imgEl.style.display = 'none';
  const placeholder = document.createElement('div');
  placeholder.style.cssText = 'width:100%; height:170px; background:#2a2a3a; display:flex; align-items:center; justify-content:center; color:var(--text-faint); font-size:0.8em; text-align:center; padding:10px;';
  placeholder.textContent = 'No Image Available';
  imgEl.parentNode.insertBefore(placeholder, imgEl);
}

function createCharacterCardHTML(char){
  let classNames = ['character-card'];
  if(char.excluded) classNames.push('excluded');
  if(char.isDisabled) classNames.push('permanently-disabled');
  if(char.excluded && !getData().ui.showDeselected) classNames.push('hidden-char');

  const colorCode = ToolkitCore.hex(char.color) || '#670d08';
  const hasNote = char.note && char.note.trim() !== '';

  const genders = new Set();
  (char.mudaeTags||[]).forEach(tag => { const g = tag[0].toLowerCase(); if(g==='w'||g==='h') genders.add(g); });
  const hasWaifu = genders.has('w'), hasHusbando = genders.has('h');

  let genderBarHTML = '';
  if(hasWaifu || hasHusbando){
    genderBarHTML += '<div style="display:flex; text-align:center; font-size:0.65em; font-weight:600;">';
    if(hasWaifu) genderBarHTML += '<div style="flex:1; padding:2px 0; background-color:#ff8f8f; color:#0a0a0f;" title="Waifu">Waifu</div>';
    if(hasHusbando) genderBarHTML += '<div style="flex:1; padding:2px 0; background-color:#8fafff; color:#0a0a0f;" title="Husbando">Husbando</div>';
    genderBarHTML += '</div>';
  }

  const roulettes = new Set();
  (char.mudaeTags||[]).forEach(tag => { if(tag.length>1){ const r = tag[1].toLowerCase(); if(r==='a'||r==='g') roulettes.add(r); } });
  const hasAnimanga = roulettes.has('a'), hasGame = roulettes.has('g');

  let rouletteBarHTML = '<div style="display:flex; text-align:center; font-size:0.65em; font-weight:600;">';
  if(hasAnimanga) rouletteBarHTML += '<div style="flex:1; padding:2px 0; background-color:#a78bfa; color:#0a0a0f;" title="Animanga">Animanga</div>';
  if(hasGame) rouletteBarHTML += '<div style="flex:1; padding:2px 0; background-color:#ffcb70; color:#0a0a0f;" title="Game">Game</div>';
  if(!hasAnimanga && !hasGame) rouletteBarHTML += '<div style="flex:1; padding:2px 0; background-color:#1f1f2e; color:#6b7280; font-style:italic;" title="Unknown Roulette">Unknown</div>';
  rouletteBarHTML += '</div>';

  return `<div class="${classNames.join(' ')}" data-char-id="${escapeHTML(char.id)}" style="--card-color:${colorCode};">
${getData().ui.rankingEnabled ? `<button type="button" class="character-rank-badge" aria-label="Edit rank" data-action="edit-rank">${char.rank > 0 ? char.rank : '#'}</button>` : ''}
<img src="${escapeHTML(ToolkitCore.image(char.image))}" alt="${escapeHTML(char.name)}" loading="lazy" onerror="handleImageError(this)">
<div class="character-info">
<div class="character-name" title="${escapeHTML(char.name)}">${escapeHTML(char.name)}</div>
<div class="noter-card-actions"><button type="button" data-action="toggle-inclusion" aria-pressed="${!char.excluded}">${char.excluded?'Include':'Exclude'}</button><button type="button" data-action="edit-color">Color</button></div>
${(() => {
    if(!char.owner) return '';
    const letter = char.owner[0].toUpperCase();
    const hue = ((letter.charCodeAt(0) - 65) * 360) / 26;
    const color = `hsl(${hue}, 80%, 65%)`;
    return `<div class="character-owner-badge" title="Owner: ${escapeHTML(char.owner)}" style="color:${color}; border-color:${color};">${escapeHTML(char.owner)}</div>`;
  })()}
<button type="button" class="character-note" data-action="edit-note" title="${hasNote ? escapeHTML(char.note) : 'Click to add note'}" style="background:#13131a; padding:4px; font-size:0.7em; color:${hasNote ? '#9ca3af' : '#dc2626; font-weight:bold'}; text-align:center; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; cursor:pointer; border-radius:4px;">${hasNote ? escapeHTML(char.note) : 'Add note'}</button>
<div class="character-stats">
<div class="stat-badge"><div class="stat-badge-label">Rank</div><div class="stat-badge-value">${char.globalRank ? '#'+escapeHTML(char.globalRank) : '#?'}</div></div>
<div class="stat-badge"><div class="stat-badge-label">Ka</div><div class="stat-badge-value">${escapeHTML(char.kakera || '?')}</div></div>
<div class="stat-badge"><div class="stat-badge-label">Keys</div><div class="stat-badge-value">${escapeHTML(char.keys || '?')}</div></div>
</div>
</div>
${genderBarHTML}
${rouletteBarHTML}
</div>`;
}

function selectAllCharacters(){
  const data = getData();
  if(data.characters.length === 0) return;
  data.characters.forEach(c => c.excluded = false);
  saveStore();
  displaySeries();
  updateNoterStats();
}
function deselectAllCharacters(){
  const data = getData();
  if(data.characters.length === 0) return;
  data.characters.forEach(c => c.excluded = true);
  saveStore();
  displaySeries();
  updateNoterStats();
}
function selectDisabledCharacters(){
  const data = getData();
  data.characters.forEach(c => { if(c.isDisabled) c.excluded = false; });
  saveStore();
  displaySeries();
  updateNoterStats();
}
function deselectDisabledCharacters(){
  const data = getData();
  data.characters.forEach(c => { if(c.isDisabled) c.excluded = true; });
  saveStore();
  displaySeries();
  updateNoterStats();
}

function displaySeries(){
  const data = getData();
  const grid = document.getElementById('seriesGrid');
  grid.innerHTML = '';
  if(data.characters.length === 0) return;

  const groups = Object.create(null);
  data.characters.forEach(char => {
    let groupKey;
    switch(data.ui.grouping){
      case 'note': groupKey = char.note.trim(); break;
      case 'keys': {
        const rangeSize = Math.max(1, parseInt(document.getElementById('keys-range-input').value) || 1);
        const k = parseInt(char.keys) || 0;
        const lower = Math.floor(k / rangeSize) * rangeSize;
        groupKey = `${lower} - ${lower + rangeSize - 1} Keys`;
        break;
      }
      case 'color': groupKey = (char.color || '#670D08').trim().toUpperCase(); break;
      case 'nogroup': groupKey = 'All Characters'; break;
      case 'kakera': {
        const rangeSize = Math.max(1, parseInt(document.getElementById('kakera-range-input').value) || 1000);
        const k = parseInt(char.kakera) || 0;
        const lower = Math.floor(k / rangeSize) * rangeSize;
        groupKey = `${lower} - ${lower + rangeSize - 1} ka`;
        break;
      }
      case 'gender': {
        const genders = new Set();
        (char.mudaeTags||[]).forEach(tag => { const g = tag[0].toLowerCase(); if(g==='w'||g==='h') genders.add(g); });
        if(genders.has('w') && genders.has('h')) groupKey = 'Waifu & Husbando';
        else if(genders.has('w')) groupKey = 'Waifu';
        else if(genders.has('h')) groupKey = 'Husbando';
        else groupKey = 'Genderless / Other';
        break;
      }
      case 'roulette': {
        const roulettes = new Set();
        (char.mudaeTags||[]).forEach(tag => { if(tag.length>1){ const r = tag[1].toLowerCase(); if(r==='a'||r==='g') roulettes.add(r); } });
        if(roulettes.has('a') && roulettes.has('g')) groupKey = 'Animanga & Game';
        else if(roulettes.has('a')) groupKey = 'Animanga';
        else if(roulettes.has('g')) groupKey = 'Game';
        else groupKey = 'Unknown Roulette';
        break;
      }
      case 'owner': groupKey = char.owner ? char.owner : 'No Owner'; break;
      case 'series': groupKey = char.series; break;
      default: groupKey = char.series; break;
    }
    if(!groups[groupKey]) groups[groupKey] = { characters: [] };
    groups[groupKey].characters.push(char);
  });

  const sortedGroupEntries = Object.entries(groups).sort((a,b) => {
    const [keyA, dataA] = a, [keyB, dataB] = b;
    if(data.ui.sortMethod === 'count') return dataB.characters.length - dataA.characters.length;
    if(data.ui.grouping === 'kakera'){
      return parseInt(keyA.split(' ')[0]) - parseInt(keyB.split(' ')[0]);
    }
    return keyA.localeCompare(keyB);
  });

  let finalHTML = '';
  for(const [groupName, groupData] of sortedGroupEntries){
    const includedCount = groupData.characters.filter(c => !c.excluded).length;
    const allExcluded = groupData.characters.every(c => c.excluded);
    const charIds = JSON.stringify(groupData.characters.map(c => c.id));

    let displayName = groupName;
    if(data.ui.grouping === 'note' && groupName === '') displayName = '(No Note)';
    else if(data.ui.grouping === 'color' && groupName.toUpperCase() === '#670D08') displayName = '(No Color)';

    // Rendering never assigns ranks; ranking is explicit.
    groupData.characters.sort((a,b) => (a.rank||999999) - (b.rank||999999));

    const charactersHTML = groupData.characters.map(c => createCharacterCardHTML(c)).join('');

    const groupCardHTML = `<div class="series-card" data-group-name="${escapeHTML(groupName)}" data-char-ids='${escapeHTML(charIds)}' data-total-chars="${groupData.characters.length}">
<div class="series-header">
<div class="series-title" title="${escapeHTML(displayName)}">${escapeHTML(displayName)}</div>
<div class="series-count">${includedCount}/${groupData.characters.length}</div>
</div>
<div class="card-controls">
<div class="controls-row main-actions">
<div style="display:flex; gap:8px;">
<button class="btn-sm ${allExcluded ? 'btn-danger' : 'btn-primary'}" data-action="toggle-group">${allExcluded ? 'Enable All' : 'Disable All'}</button>
<button class="btn-sm btn-secondary" data-action="invert-group">Invert</button>
</div>
<div class="sort-buttons">
<span class="sort-label">Sort:</span>
<button data-action="sort" data-sort-by="original" class="btn-sm active">Original</button>
<button data-action="sort" data-sort-by="az" class="btn-sm">A-Z</button>
<button data-action="sort" data-sort-by="rank" class="btn-sm">Rank</button>
<button data-action="sort" data-sort-by="kakera" class="btn-sm">Kakera</button>
<button data-action="sort" data-sort-by="keys" class="btn-sm">Keys</button>
</div>
</div>
<div class="controls-row">
<div class="bulk-apply-group">
<input type="text" class="note-input" placeholder="Apply note...">
<div class="apply-btn-group">
<button data-action="bulk-note" data-target="all" class="btn-sm">All</button>
<button data-action="bulk-note" data-target="selected" class="btn-sm">Selected</button>
</div>
</div>
<div class="bulk-apply-group">
<div class="color-swatch-btn" onclick="this.querySelector('input').click()" style="width:32px; min-width:32px; align-self:stretch; background:#7c3aed; cursor:pointer; border-right:1px solid var(--border2); flex-shrink:0; position:relative; display:flex; align-items:center; justify-content:center;">
<input type="color" class="color-picker-input" value="#7c3aed" style="position:absolute; width:100%; height:100%; opacity:0; cursor:pointer; border:none; padding:0; margin:0;">
</div>
<input type="text" class="note-input color-hex-input" placeholder="#RRGGBB">
<div class="apply-btn-group">
<button data-action="bulk-color" data-target="all" class="btn-sm">All</button>
<button data-action="bulk-color" data-target="selected" class="btn-sm">Selected</button>
</div>
</div>
</div>
</div>
<div class="characters-list">${charactersHTML}</div>
</div>`;

    const hasVisibleChars = groupData.characters.some(c => !c.excluded);
    if(data.ui.showDeselected || hasVisibleChars) finalHTML += groupCardHTML;
  }
  grid.innerHTML = finalHTML;

  const groupCount = sortedGroupEntries.length;
  grid.style.gridTemplateColumns = `repeat(${groupCount===1?1:data.ui.preferredColumns}, minmax(0,1fr))`;
}

function findCharById(id){
  return getData().characters.find(c => c.id === id);
}

function toggleCharacterById(charId){
  const char = findCharById(charId);
  if(!char) return;
  char.excluded = !char.excluded;

  const cardEl = document.querySelector(`.character-card[data-char-id="${charId}"]`);
  if(cardEl){
    cardEl.classList.toggle('excluded', char.excluded);
    cardEl.classList.toggle('hidden-char', char.excluded && !getData().ui.showDeselected);
    const groupCard = cardEl.closest('.series-card');
    if(groupCard) updateGroupUI(groupCard);
  }
  updateNoterStats();
  saveStore();
}

function updateGroupUI(groupCard){
  let ids = [];
  try{ ids = JSON.parse(groupCard.dataset.charIds); }catch(e){ return; }
  const chars = ids.map(findCharById).filter(Boolean);
  const includedCount = chars.filter(c => !c.excluded).length;
  const allExcluded = includedCount === 0;

  const countEl = groupCard.querySelector('.series-count');
  if(countEl) countEl.textContent = `${includedCount}/${chars.length}`;

  const toggleBtn = groupCard.querySelector('[data-action="toggle-group"]');
  if(toggleBtn){
    toggleBtn.textContent = allExcluded ? 'Enable All' : 'Disable All';
    toggleBtn.classList.toggle('btn-danger', allExcluded);
    toggleBtn.classList.toggle('btn-primary', !allExcluded);
  }
  if(!getData().ui.showDeselected){
    groupCard.style.display = includedCount > 0 ? '' : 'none';
  }
}

function updateNoterStats(){
  const data = getData();
  const seriesSet = new Set(data.characters.map(c => c.series));
  const totalChars = data.characters.length;
  const includedChars = data.characters.filter(c => !c.excluded).length;

  document.getElementById('noterStats').innerHTML = `
    <div class="stat-item"><div class="stat-label">Total Series</div><div class="stat-value">${seriesSet.size}</div></div>
    <div class="stat-item"><div class="stat-label">Total Characters</div><div class="stat-value">${totalChars}</div></div>
    <div class="stat-item"><div class="stat-label">Included Characters</div><div class="stat-value">${includedChars}</div></div>
  `;
}

function scrollToTop(){ window.scrollTo({top:0, behavior:'smooth'}); }
function scrollToCommands(){
  const el = document.getElementById('commands');
  if(el) el.scrollIntoView({behavior:'smooth', block:'start'});
}
function copyCommand(btn, command){
  navigator.clipboard.writeText(command).then(()=>{
    const orig = btn.textContent;
    btn.textContent = 'Copied!';
    btn.style.background = '#28a745';
    setTimeout(()=>{ btn.textContent = orig; btn.style.background = ''; }, 2000);
  });
}

var buildCommandsFromGroups; // implemented by workspace controller

function generateNoteCommands(){
  const commandsDiv = document.getElementById('commands');
  commandsDiv.innerHTML = `<div class="commands-section"><h2 style="display:flex; justify-content:space-between; align-items:center;">Generated <span class="cmd-chip" style="color:#fff;background:#5b21b6;">$n</span> Note Commands<button onclick="scrollToTop()" class="btn-sm btn-primary">Go to Top ↑</button></h2></div>`;

  const allCards = document.querySelectorAll('#seriesGrid .character-card:not(.excluded)');
  const orderedChars = Array.from(allCards).map(card => findCharById(card.dataset.charId)).filter(Boolean);

  const byNote = Object.create(null);
  orderedChars.forEach(c => {
    const note = c.note ? c.note.trim() : '';
    if(!byNote[note]) byNote[note] = [];
    byNote[note].push(c);
  });

  const total = buildCommandsFromGroups(byNote, '$n ', (note) => note ? ` $ ${note}` : '', 'Note');

  if(total === 0){
    const container = commandsDiv.querySelector('.commands-section');
    const p = document.createElement('p');
    p.style.cssText = 'color:var(--text-faint); padding:20px;';
    p.textContent = 'No commands to generate. Please select at least one character.';
    container.appendChild(p);
  }
  document.getElementById('goToCommandsBtn').style.display = total > 0 ? 'inline-block' : 'none';
}

function generateColorCommands(){
  const commandsDiv = document.getElementById('commands');
  commandsDiv.innerHTML = `<div class="commands-section"><h2 style="display:flex; justify-content:space-between; align-items:center;">Generated <span class="cmd-chip" style="color:#fff;background:#5b21b6;">$ec</span> Color Commands<button onclick="scrollToTop()" class="btn-sm btn-primary">Go to Top ↑</button></h2></div>`;

  const allCards = document.querySelectorAll('#seriesGrid .character-card:not(.excluded)');
  const orderedChars = Array.from(allCards).map(card => findCharById(card.dataset.charId)).filter(Boolean);

  const byColor = Object.create(null);
  orderedChars.forEach(c => {
    if(!c.color) return;
    const color = c.color.trim().toLowerCase();
    if(!byColor[color]) byColor[color] = [];
    byColor[color].push(c);
  });

  const total = buildCommandsFromGroups(byColor, '$ec ', (color) => ` $ ${color}`, 'Color');

  if(total === 0){
    const container = commandsDiv.querySelector('.commands-section');
    const p = document.createElement('p');
    p.style.cssText = 'color:var(--text-faint); padding:20px;';
    p.textContent = 'No characters with a custom color selected to generate commands.';
    container.appendChild(p);
  }
  document.getElementById('goToCommandsBtn').style.display = total > 0 ? 'inline-block' : 'none';
}

function applyFilter(){
  const data = getData();
  if(data.characters.length === 0) return;

  if(data.preFilterCharacterStates === null){
    data.preFilterCharacterStates = {};
    data.characters.forEach(c => { data.preFilterCharacterStates[c.id] = c.excluded; });
  }

  const minKakera = parseInt(document.getElementById('min-kakera').value) || 0;
  const maxKakera = document.getElementById('max-kakera').value === '' ? Infinity : Number(document.getElementById('max-kakera').value);
  const minKeys = parseInt(document.getElementById('min-keys').value) || 0;
  const maxKeys = document.getElementById('max-keys').value === '' ? Infinity : Number(document.getElementById('max-keys').value);
  const genderFilter = document.getElementById('filter-gender').value;
  const rouletteFilter = document.getElementById('filter-roulette').value;
  const ownerFilter = document.getElementById('filter-owner').value;

  data.characters.forEach(char => {
    const charKakera = parseInt(char.kakera) || 0;
    const charKeys = parseInt(char.keys) || 0;
    const matchesKakera = charKakera >= minKakera && charKakera <= maxKakera;
    const matchesKeys = charKeys >= minKeys && charKeys <= maxKeys;

    const genders = new Set();
    (char.mudaeTags||[]).forEach(tag => { const g = tag[0].toLowerCase(); if(g==='w'||g==='h') genders.add(g); });
    const hasWaifu = genders.has('w'), hasHusbando = genders.has('h');
    let matchesGender = true;
    switch(genderFilter){
      case 'has_waifu': matchesGender = hasWaifu; break;
      case 'has_husbando': matchesGender = hasHusbando; break;
      case 'only_waifu': matchesGender = hasWaifu && !hasHusbando; break;
      case 'only_husbando': matchesGender = hasHusbando && !hasWaifu; break;
      case 'genderless': matchesGender = !hasWaifu && !hasHusbando; break;
    }

    const roulettes = new Set();
    (char.mudaeTags||[]).forEach(tag => { if(tag.length>1){ const r = tag[1].toLowerCase(); if(r==='a'||r==='g') roulettes.add(r); } });
    const hasAnimanga = roulettes.has('a'), hasGame = roulettes.has('g');
    let matchesRoulette = true;
    switch(rouletteFilter){
      case 'has_animanga': matchesRoulette = hasAnimanga; break;
      case 'has_game': matchesRoulette = hasGame; break;
      case 'only_animanga': matchesRoulette = hasAnimanga && !hasGame; break;
      case 'only_game': matchesRoulette = hasGame && !hasAnimanga; break;
      case 'both': matchesRoulette = hasAnimanga && hasGame; break;
    }

    const matchesOwner = (ownerFilter === 'any') || (char.owner === ownerFilter);
    const matchesFilter = matchesKakera && matchesKeys && matchesGender && matchesRoulette && matchesOwner;
    char.excluded = !!data.preFilterCharacterStates[char.id] || !matchesFilter;
  });

  displaySeries();
  updateNoterStats();
  saveStore();
}

function clearFilter(){
  document.getElementById('min-kakera').value = '';
  document.getElementById('max-kakera').value = '';
  document.getElementById('min-keys').value = '';
  document.getElementById('max-keys').value = '';
  document.getElementById('filter-gender').value = 'any';
  document.getElementById('filter-roulette').value = 'any';
  document.getElementById('filter-owner').value = 'any';

  const data = getData();
  if(data.preFilterCharacterStates === null) return;

  data.characters.forEach(c => {
    if(c.id in data.preFilterCharacterStates) c.excluded = data.preFilterCharacterStates[c.id];
  });
  data.preFilterCharacterStates = null;

  displaySeries();
  updateNoterStats();
  saveStore();
}

function populateOwnerFilter(){
  const owners = new Set();
  getData().characters.forEach(c => { if(c.owner) owners.add(c.owner); });
  const filterOwner = document.getElementById('filter-owner');
  const currentVal = filterOwner.value;
  filterOwner.innerHTML = '<option value="any">Any</option>';
  Array.from(owners).sort().forEach(owner => {
    const option = document.createElement('option');
    option.value = owner;
    option.textContent = owner;
    filterOwner.appendChild(option);
  });
  filterOwner.value = currentVal;
}

function showPlayerStats(){
  const data = getData();
  const playerStats = Object.create(null);
  const defaultOwner = 'No Owner';

  data.characters.forEach(char => {
    const owner = char.owner ? char.owner : defaultOwner;
    if(!playerStats[owner]){
      playerStats[owner] = { total:0, animanga:0, game:0, both:0, neither:0, waifu:0, husbando:0, genderBoth:0, genderNeither:0 };
    }
    playerStats[owner].total++;

    const roulettes = new Set(), genders = new Set();
    (char.mudaeTags||[]).forEach(tag => {
      if(tag.length>1){ const r = tag[1].toLowerCase(); if(r==='a'||r==='g') roulettes.add(r); }
      const g = tag[0].toLowerCase(); if(g==='w'||g==='h') genders.add(g);
    });

    const hasAnimanga = roulettes.has('a'), hasGame = roulettes.has('g');
    const hasWaifu = genders.has('w'), hasHusbando = genders.has('h');

    if(hasAnimanga && hasGame) playerStats[owner].both++;
    else if(hasAnimanga) playerStats[owner].animanga++;
    else if(hasGame) playerStats[owner].game++;
    else playerStats[owner].neither++;

    if(hasWaifu && hasHusbando) playerStats[owner].genderBoth++;
    else if(hasWaifu) playerStats[owner].waifu++;
    else if(hasHusbando) playerStats[owner].husbando++;
    else playerStats[owner].genderNeither++;
  });

  const players = Object.keys(playerStats);
  if(players.length === 0){ showNoterMessage('No character data found to display stats.', 'error'); return; }

  const colors = ['#a78bfa','#4ade80','#fb923c','#38bdf8','#f472b6','#fbbf24','#ec4899','#8b5cf6'];

  document.getElementById('seriesGrid').style.display = 'none';
  document.getElementById('commands').style.display = 'none';
  const section = document.getElementById('playerStatsSection');
  section.style.display = 'block';

  let svg = `<svg class="compass-svg" viewBox="-50 -50 700 700" xmlns="http://www.w3.org/2000/svg" style="width:100%; max-width:600px;">
    <defs><filter id="glow"><feGaussianBlur stdDeviation="2" result="coloredBlur"/><feMerge><feMergeNode in="coloredBlur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <rect x="50" y="50" width="500" height="500" fill="none" stroke="#7c3aed" stroke-width="1"/>
    <line x1="300" y1="50" x2="300" y2="550" stroke="#2a2a3a" stroke-width="2"/>
    <line x1="50" y1="300" x2="550" y2="300" stroke="#2a2a3a" stroke-width="2"/>
    <line x1="50" y1="175" x2="550" y2="175" stroke="#2a2a3a" stroke-width="1" opacity="0.8" stroke-dasharray="5,5"/>
    <line x1="50" y1="425" x2="550" y2="425" stroke="#2a2a3a" stroke-width="1" opacity="0.8" stroke-dasharray="5,5"/>
    <line x1="175" y1="50" x2="175" y2="550" stroke="#2a2a3a" stroke-width="1" opacity="0.8" stroke-dasharray="5,5"/>
    <line x1="425" y1="50" x2="425" y2="550" stroke="#2a2a3a" stroke-width="1" opacity="0.8" stroke-dasharray="5,5"/>
    <text x="300" y="30" text-anchor="middle" fill="#a78bfa" font-size="16" font-weight="bold">Animanga</text>
    <text x="300" y="585" text-anchor="middle" fill="#ffcb70" font-size="16" font-weight="bold">Game</text>
    <text x="25" y="305" text-anchor="middle" fill="#ff8f8f" font-size="16" font-weight="bold">Waifu</text>
    <text x="575" y="305" text-anchor="middle" fill="#8fafff" font-size="16" font-weight="bold">Husbando</text>`;

  let legendHTML = '';
  players.forEach((player, idx) => {
    const stats = playerStats[player];
    const color = player === defaultOwner ? '#6b7280' : colors[idx % colors.length];

    const animangaCount = stats.animanga + (stats.both * 0.5);
    const gameCount = stats.game + (stats.both * 0.5);
    const waifuCount = stats.waifu + (stats.genderBoth * 0.5);
    const husbandoCount = stats.husbando + (stats.genderBoth * 0.5);

    const animangaPct = stats.total > 0 ? animangaCount/stats.total : 0;
    const gamePct = stats.total > 0 ? gameCount/stats.total : 0;
    const waifuPct = stats.total > 0 ? waifuCount/stats.total : 0;
    const husbandoPct = stats.total > 0 ? husbandoCount/stats.total : 0;

    const y = 300 - (animangaPct*250) + (gamePct*250);
    const x = 300 - (waifuPct*250) + (husbandoPct*250);

    svg += `<circle cx="${x}" cy="${y}" r="8" fill="${color}" stroke="white" stroke-width="2" filter="url(#glow)"/>`;
    svg += `<text x="${x}" y="${y-15}" text-anchor="middle" fill="${color}" font-size="14" font-weight="bold" filter="url(#glow)">${escapeHTML(player)}</text>`;

    legendHTML += `<div style="display:flex; align-items:center; gap:8px; margin-bottom:6px;">
      <div style="width:14px; height:14px; border-radius:3px; background-color:${color}; flex-shrink:0;"></div>
      <div><div style="font-weight:700;">${escapeHTML(player)}</div>
      <div style="font-size:0.78em; color:var(--text-faint);">A: ${(animangaPct*100).toFixed(1)}% | G: ${(gamePct*100).toFixed(1)}% | W: ${(waifuPct*100).toFixed(1)}% | H: ${(husbandoPct*100).toFixed(1)}%</div></div>
    </div>`;
  });
  svg += '</svg>';

  section.innerHTML = `
    <div style="text-align:center;">
      <h2 style="color:var(--accent-light); margin-bottom:16px;">Player Compass</h2>
      <div style="display:flex; justify-content:center;">${svg}</div>
      <div style="max-width:500px; margin:20px auto; text-align:left;">${legendHTML}</div>
      <button class="btn-primary" onclick="hidePlayerStats()">Back to Characters</button>
    </div>`;
  section.scrollIntoView({behavior:'smooth'});
}

function hidePlayerStats(){
  document.getElementById('playerStatsSection').style.display = 'none';
  document.getElementById('seriesGrid').style.display = '';
  document.getElementById('commands').style.display = '';
  window.scrollTo({top:0, behavior:'smooth'});
}

/* ---- Noter event delegation ---- */
document.getElementById('seriesGrid').addEventListener('click', (e) => {
  const target = e.target;
  const action = target.dataset.action;
  const card = target.closest('.character-card');
  const groupCard = target.closest('.series-card');

  if(target.matches('input,select,textarea')) return;
  if(card && action==='toggle-inclusion'){
    toggleCharacterById(card.dataset.charId);
    target.textContent=findCharById(card.dataset.charId).excluded?'Include':'Exclude';
    target.setAttribute('aria-pressed',String(!findCharById(card.dataset.charId).excluded));
    return;
  }
  if(card && action==='edit-color'){
    const ch=findCharById(card.dataset.charId);if(!ch)return;
    showPrompt('Character color (#RRGGBB; empty clears local color)',ch.color||'').then(value=>{
      if(value===null)return;value=value.trim();
      if(value&&!ToolkitCore.hex(value))return showNoterMessage('Enter a valid hex color.','error');
      ch.color=value;saveStore();displaySeries();
    });return;
  }
  if(!action && card){
    toggleCharacterById(card.dataset.charId);
    return;
  }

  if(card && (action === 'edit-note' || action === 'edit-rank')){
    e.stopPropagation();
    const char = findCharById(card.dataset.charId);
    if(!char) return;
    target.style.display = 'none';

    const input = document.createElement('input');
    input.type = (action === 'edit-rank') ? 'number' : 'text';
    input.className = (action === 'edit-rank') ? 'rank-input' : 'note-editor-input';
    input.value = (action === 'edit-rank') ? (char.rank > 0 ? char.rank : '') : char.note;

    if(action === 'edit-rank') card.prepend(input);
    else target.parentNode.insertBefore(input, target);

    input.focus();
    input.select();

    const saveAndClose = () => {
      if(!input.isConnected) return;
      const newValue = input.value;
      let needsFullRender = false;
      if(action === 'edit-rank'){
        char.rank = parseInt(newValue) > 0 ? parseInt(newValue) : 0;
        target.textContent = char.rank > 0 ? char.rank : '#';
        needsFullRender = true;
      } else {
        char.note = newValue.trim();
        if(getData().ui.grouping === 'note'){
          needsFullRender = true;
        } else {
          const hasNote = char.note && char.note.trim() !== '';
          target.textContent = hasNote ? char.note : 'No note!';
          target.title = hasNote ? char.note : 'Click to add note';
          target.style.color = hasNote ? '#9ca3af' : '#dc2626';
          target.style.fontWeight = hasNote ? 'normal' : 'bold';
        }
      }
      if(input.parentNode) input.parentNode.removeChild(input);
      target.style.display = '';
      saveStore();
      if(needsFullRender) displaySeries();
    };
    input.onblur = saveAndClose;
    input.onkeydown = (ev) => { if(ev.key === 'Enter') saveAndClose(); if(ev.key==='Escape'){input.remove();target.style.display='';} };
    return;
  }

  if(!groupCard || !action) return;

  const getGroupChars = () => {
    try{ return JSON.parse(groupCard.dataset.charIds).map(findCharById).filter(Boolean); }
    catch(e){ return []; }
  };

  switch(action){
    case 'toggle-group':
    case 'invert-group': {
      const isToggle = action === 'toggle-group';
      const allCurrentlyExcluded = getGroupChars().every(c => c.excluded);
      groupCard.querySelectorAll('.character-card').forEach(cardEl => {
        const ch = findCharById(cardEl.dataset.charId);
        if(!ch) return;
        const newExcludedState = isToggle ? !allCurrentlyExcluded : !ch.excluded;
        if(ch.excluded !== newExcludedState){
          ch.excluded = newExcludedState;
          cardEl.classList.toggle('excluded', newExcludedState);
          if(!getData().ui.showDeselected) cardEl.classList.toggle('hidden-char', newExcludedState);
        }
      });
      updateGroupUI(groupCard);
      break;
    }
    case 'sort': {
      const sortBy = target.dataset.sortBy;
      const isAlreadyActive = target.classList.contains('active');
      const groupChars = getGroupChars();
      const sortFns = {
        original: (a,b) => (a.sortOrder||0) - (b.sortOrder||0),
        az: (a,b) => a.name.localeCompare(b.name),
        rank: (a,b) => (a.rank||999999) - (b.rank||999999),
        kakera: (a,b) => parseInt(b.kakera||0) - parseInt(a.kakera||0),
        keys: (a,b) => parseInt(b.keys||0) - parseInt(a.keys||0)
      };
      groupChars.sort(sortFns[sortBy]);

      if(getData().ui.rankingEnabled && isAlreadyActive){
        groupChars.forEach((c, idx) => { c.rank = idx + 1; });
        saveStore();
      }

      groupCard.querySelector('.characters-list').innerHTML = groupChars.map(c => createCharacterCardHTML(c)).join('');
      groupCard.querySelectorAll('[data-action="sort"]').forEach(b => b.classList.remove('active'));
      target.classList.add('active');
      break;
    }
    case 'bulk-note':
    case 'bulk-color': {
      const isNote = action === 'bulk-note';
      const applyTo = target.dataset.target;
      const inputSelector = isNote ? '.note-input' : '.color-hex-input';
      const input = target.closest('.bulk-apply-group').querySelector(inputSelector);
      const newValue = input.value;

      if(!isNote && newValue.trim() !== '' && !/^#([0-9a-fA-F]{3}){1,2}$/.test(newValue)){
        showNoterMessage('Invalid hex color format. Use #RRGGBB.', 'error');
        return;
      }
      getGroupChars().forEach(ch => {
        const applies = (applyTo === 'all') || (applyTo === 'selected' && !ch.excluded);
        if(applies){
          if(isNote) ch.note = newValue;
          else ch.color = newValue.trim();
        }
      });
      input.value = '';
      if((isNote && getData().ui.grouping === 'note') || (!isNote && getData().ui.grouping === 'color')){
        displaySeries();
      } else {
        groupCard.querySelector('.characters-list').innerHTML = getGroupChars().map(c => createCharacterCardHTML(c)).join('');
      }
      break;
    }
  }
  updateNoterStats();
  saveStore();
});

document.getElementById('seriesGrid').addEventListener('input', (e) => {
  if(e.target.classList.contains('color-picker-input')){
    const swatch = e.target.closest('.color-swatch-btn');
    const hexInput = swatch ? swatch.nextElementSibling : null;
    if(swatch) swatch.style.background = e.target.value;
    if(hexInput && hexInput.classList.contains('color-hex-input')) hexInput.value = e.target.value;
  } else if(e.target.classList.contains('color-hex-input')){
    const swatch = e.target.previousElementSibling;
    const colorPicker = swatch ? swatch.querySelector('input.color-picker-input') : null;
    const val = e.target.value.trim();
    if(/^#([0-9a-fA-F]{6})$/i.test(val)){
      if(swatch) swatch.style.background = val;
      if(colorPicker) colorPicker.value = val;
    }
  }
});


