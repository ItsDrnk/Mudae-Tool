/* =========================================================================
   WISHLIST TAB
   ========================================================================= */

let draggedWishIndex = null;

var parseWishlist; // implemented by workspace controller

// Older saved profiles (from before the baseline-diff system existed) won't
// have a wishlistBaseline. Treat first load as "already synced" so it
// doesn't suddenly think the whole wishlist needs to be re-sent.
function ensureWishlistBaseline(){
  const data = getData();
  if(!data.wishlistBaseline){
    data.wishlistBaseline = data.wishlist.map(c => ({ name: c.name, star: !!c.star }));
  }
}

var resyncWishlistBaseline; // implemented by workspace controller

function calculateWishlistSummary(){
  const wishlist = getData().wishlist;
  const len = wishlist.length;
  let totalReceived = 0, totalGiven = 0;
  wishlist.forEach((char, index) => {
    const prev = wishlist[(index - 1 + len) % len];
    const next = wishlist[(index + 1) % len];
    totalReceived += ((prev?.sphereLevel||0) + (next?.sphereLevel||0)) * 15;
    totalGiven += char.sphereLevel * 15;
  });
  document.getElementById('wishlistSummary').textContent =
    len ? `Total Received Boost: +${totalReceived}% | Total Given Boost: +${totalGiven}%` : '';
}

function renderWishlist(){
  ensureWishlistBaseline();
  const wishlist = getData().wishlist;
  const container = document.getElementById('wishlistContainer');
  container.innerHTML = '';
  const len = wishlist.length;

  wishlist.forEach((char, index) => {
    const div = document.createElement('div');
    div.className = 'wishlist-item';
    div.draggable = true;
    div.ondragstart = () => { draggedWishIndex = index; };
    div.ondragover = (e) => e.preventDefault();
    div.ondrop = () => {
      if(!Number.isInteger(draggedWishIndex)||draggedWishIndex===index)return;
      const moved = wishlist.splice(draggedWishIndex, 1)[0];
      wishlist.splice(index, 0, moved);
      draggedWishIndex=null;
      saveStore();
      renderWishlist();
    };

    const prev = wishlist[(index-1+len)%len];
    const next = wishlist[(index+1)%len];
    const received = ((prev?.sphereLevel||0) + (next?.sphereLevel||0)) * 15;
    const given = char.sphereLevel * 15;

    const left = document.createElement('div');
    left.style.cssText = 'display:flex; align-items:flex-start; gap:8px;';
    left.innerHTML = `<span title="Drag to reorder" style="cursor:grab; color:var(--text-faint); user-select:none; padding-top:2px;">⠿</span>
      <div><strong>${escapeHTML(char.name)}</strong>
      <div class="boost-info">${char.owned ? 'Owned ✅ | ' : ''}Receives: +${received}% | Gives: +${given}% | Sphere: ${char.sphereLevel}/5</div></div>`;

    const controls = document.createElement('div');
    controls.className = 'wishlist-controls';

    const starBtn = document.createElement('button');
    starBtn.textContent = char.star ? '⭐' : '☆';
    starBtn.onclick = () => { char.star = !char.star; saveStore(); renderWishlist(); };

    const ownedBtn = document.createElement('button');
    ownedBtn.textContent = char.owned ? '✅' : '❌';
    ownedBtn.onclick = () => { char.owned = !char.owned; saveStore(); renderWishlist(); };

    const minus = document.createElement('button');
    minus.textContent = '-';
    minus.onclick = () => { if(char.sphereLevel>0) char.sphereLevel--; saveStore(); renderWishlist(); };

    const plus = document.createElement('button');
    plus.textContent = '+';
    plus.onclick = () => { if(char.sphereLevel<5) char.sphereLevel++; saveStore(); renderWishlist(); };

    const moveBtn = document.createElement('button');
    moveBtn.textContent = '🔀';
    moveBtn.title = 'Manually force a $wishi command to move this character to a specific position in Mudae';
    moveBtn.onclick = () => openWishiModal(char.name);

    const removeBtn = document.createElement('button');
    removeBtn.textContent = '🗑';
    removeBtn.title = 'Remove from wishlist';
    removeBtn.className = 'btn-danger';
    removeBtn.onclick = () => { wishlist.splice(index,1); saveStore(); renderWishlist(); };

    starBtn.setAttribute('aria-label','Toggle star for '+char.name); ownedBtn.setAttribute('aria-label','Toggle owned for '+char.name); minus.setAttribute('aria-label','Decrease sphere level'); plus.setAttribute('aria-label','Increase sphere level');
    for(const delta of [-1,1]){const b=document.createElement('button');b.textContent=delta<0?'↑':'↓';b.setAttribute('aria-label',(delta<0?'Move earlier: ':'Move later: ')+char.name);b.disabled=index+delta<0||index+delta>=len;b.onclick=()=>{const [entry]=wishlist.splice(index,1);wishlist.splice(index+delta,0,entry);saveStore();renderWishlist();};controls.append(b);}
    controls.append(starBtn, ownedBtn, minus, plus, moveBtn, removeBtn);
    div.append(left, controls);
    container.appendChild(div);
  });

  calculateWishlistSummary();
  renderPendingWishlistChanges();
}

let wishlistCommandList = [];
let wishlistCommandIndex = 0;

// Discord hard-caps messages at 2000 chars. Stay well under that so long
// wishlists don't get silently truncated/rejected by Discord.
const WISHLIST_CMD_CHAR_LIMIT = 1900;

// Splits a list of names into as few "$prefix name1$name2$..." commands as
// possible while staying under WISHLIST_CMD_CHAR_LIMIT per command.
function buildChunkedWishCommands(prefix, names){
  const commands = [];
  let currentNames = [];
  names.forEach(name => {
    const testCmd = prefix + [...currentNames, name].join('$');
    if(testCmd.length > WISHLIST_CMD_CHAR_LIMIT && currentNames.length > 0){
      commands.push(prefix + currentNames.join('$'));
      currentNames = [name];
    } else {
      currentNames.push(name);
    }
  });
  if(currentNames.length > 0) commands.push(prefix + currentNames.join('$'));
  return commands;
}

/* =========================================================================
   BASELINE DIFF SYSTEM
   data.wishlistBaseline = what's actually on Mudae right now (snapshot,
   {name, star} only). data.wishlist = the list as edited on this site
   (additions, removals, star toggles). computeWishlistDiff() compares the
   two and returns exactly what changed, which is what actually needs to be
   sent to Discord -- nothing more, nothing forgotten. ========================================================================= */
function computeWishlistDiff(){
  const data = getData();
  ensureWishlistBaseline();
  const baseline = data.wishlistBaseline;
  const current = data.wishlist;

  const baselineByName = new Map(baseline.map(c => [c.name, c]));
  const currentByName = new Map(current.map(c => [c.name, c]));

  const removed = [];          // in baseline, not in current -> $wishremove
  const added = [];            // in current, not in baseline -> $wish (preserves current's order)
  const addedStarred = [];     // newly added AND starred -> also $sw
  const newlyStarred = [];     // present in both, star false->true -> $sw
  const newlyUnstarred = [];   // present in both, star true->false -> $swr

  baseline.forEach(b => {
    if(!currentByName.has(b.name)) removed.push(b.name);
  });

  current.forEach(c => {
    const prev = baselineByName.get(c.name);
    if(!prev){
      added.push(c.name);
      if(c.star) addedStarred.push(c.name);
    } else {
      if(c.star && !prev.star) newlyStarred.push(c.name);
      if(!c.star && prev.star) newlyUnstarred.push(c.name);
    }
  });

  // ---- Reorder detection ----
  // Simulate what Mudae's wishlist looks like right after the remove/add
  // commands above run: surviving baseline names (in their original order)
  // with the newly-added names appended at the end (that's where $wish puts
  // them -- it doesn't accept a position).
  const simulated = baseline.map(b => b.name).filter(n => currentByName.has(n)).concat(added);
  // The order the user actually wants, full list, exactly as shown on site.
  const target = current.map(c => c.name);
  const moves = computeWishiMoves(simulated, target);

  return { removed, added, addedStarred, newlyStarred, newlyUnstarred, moves };
}

// Turns `arr` into `target` (same elements, different order) using the
// minimum-ish number of $wishi <position> <name> moves -- walks target
// left-to-right, and whenever the next slot doesn't already hold the right
// character, pulls that character from later in the array and drops it in
// place. Mirrors exactly what running the resulting $wishi commands in
// order against the real Mudae wishlist would do, so positions stay valid
// even though earlier moves shift everything after them.
function computeWishiMoves(arr, target){
  const working = arr.slice();
  const moves = [];
  for(let i = 0; i < target.length; i++){
    if(working[i] === target[i]) continue;
    const name = target[i];
    const curIdx = working.indexOf(name, i);
    if(curIdx === -1) continue; // shouldn't happen -- same elements both arrays
    working.splice(curIdx, 1);
    working.splice(i, 0, name);
    moves.push({ name, position: i + 1 });
  }
  return moves;
}

function hasPendingWishlistChanges(diff){
  return diff.removed.length || diff.added.length || diff.newlyStarred.length || diff.newlyUnstarred.length || diff.moves.length;
}

function renderPendingWishlistChanges(){
  const el = document.getElementById('wishlistPendingChanges');
  if(!el) return;
  const diff = computeWishlistDiff();
  if(!hasPendingWishlistChanges(diff)){
    el.innerHTML = `<span style="color:var(--text-faint);">No pending changes — site list matches the last sync.</span>`;
    return;
  }
  const parts = [];
  if(diff.added.length) parts.push(`<span style="color:var(--green);">+${diff.added.length} to add</span>`);
  if(diff.removed.length) parts.push(`<span style="color:#ff6b6b;">-${diff.removed.length} to remove</span>`);
  if(diff.newlyStarred.length) parts.push(`<span style="color:#facc15;">⭐ +${diff.newlyStarred.length} star</span>`);
  if(diff.newlyUnstarred.length) parts.push(`<span style="color:#facc15;">☆ -${diff.newlyUnstarred.length} unstar</span>`);
  if(diff.moves.length) parts.push(`<span style="color:#00bfff;">🔀 ${diff.moves.length} repositioned</span>`);
  el.innerHTML = `Pending changes (not yet sent to Mudae): ${parts.join(' &nbsp;|&nbsp; ')}`;
}

/* Generates ONLY the commands needed to turn your ACTUAL Mudae wishlist
   (wishlistBaseline) into an exact match of what's currently shown on this
   site (wishlist) -- removals, additions, star changes, AND reordering, in
   the correct order:
     1. $wishremove  -- drop anything taken off the list
     2. $swr         -- unstar anything un-starred (stays in the wishlist)
     3. $wish        -- add anything new (lands at the end of the list)
     4/5. $sw        -- star anything starred (new or newly-starred)
     6. $wishi       -- reposition characters so the final order matches
                         the site exactly (real Mudae subcommand, confirmed
                         via $wish's own help text: "$wishi <position> $
                         <characters>" or "$wishi <reference char> $
                         <characters>")
   Once generated, the baseline is updated to match the current list, since
   running these commands is what makes that true on Mudae's end too. */
function generateWishlistCommands(){
  const diff = computeWishlistDiff();

  if(!hasPendingWishlistChanges(diff)){
    showToast('Nothing has changed since the last sync — no commands needed', true);
    wishlistCommandList = [];
    wishlistCommandIndex = 0;
    renderWishlistCommands();
    return;
  }

  wishlistCommandList = [
    // 1. Remove characters dropped from the list entirely
    ...buildChunkedWishCommands('$wishremove ', diff.removed),
    // 2. Remove star from characters that got un-starred (still in wishlist)
    ...buildChunkedWishCommands('$swr ', diff.newlyUnstarred),
    // 3. Add brand-new characters
    ...buildChunkedWishCommands('$wish ', diff.added),
    // 4. Star newly-added characters that were added already starred
    ...buildChunkedWishCommands('$sw ', diff.addedStarred),
    // 5. Star existing characters that got newly starred
    ...buildChunkedWishCommands('$sw ', diff.newlyStarred),
    // 6. Reposition anything that moved (drag-and-drop), one $wishi per move
    ...diff.moves.map(m => `$wishi ${m.position} $ ${m.name}`),
  ];

  wishlistCommandIndex = 0;
  renderWishlistCommands();
  calculateWishlistSummary();

  // Running these commands (in order) brings Mudae's actual wishlist in
  // line with the site, so the baseline now matches the current list.
  const data = getData();
  // Generating or copying is not proof of sync. Baseline remains unchanged.
  renderPendingWishlistChanges();

  showToast(`Generated ${wishlistCommandList.length} command(s) — run them in order to sync Mudae`);
}

/* Builds a $wishi command to move/insert one character to sit next to a
   specific neighbor in the Mudae wishlist (by numeric position or by a
   reference character's name), and adds it to the command list so it can be
   copied like any other generated command. Manual override for when you
   want to force one specific move outside of the automatic drag-and-drop
   diff above. */
let _wishiTargetChar = null;
function openWishiModal(charName){
  _wishiTargetChar = charName;
  document.getElementById('wishiModalTitle').textContent = `Move "${charName}" in Mudae`;
  document.getElementById('wishiPositionInput').value = '';
  document.getElementById('wishiReferenceInput').value = '';
  setWishiMode('position');
  document.getElementById('wishiModal').classList.add('show');
}
function closeWishiModal(){
  document.getElementById('wishiModal').classList.remove('show');
}
function setWishiMode(mode){
  document.getElementById('wishiPositionRow').style.display = (mode === 'position') ? 'block' : 'none';
  document.getElementById('wishiReferenceRow').style.display = (mode === 'reference') ? 'block' : 'none';
  document.getElementById('wishiModeByPosition').classList.toggle('active', mode === 'position');
  document.getElementById('wishiModeByReference').classList.toggle('active', mode === 'reference');
  document.getElementById('wishiModal').dataset.mode = mode;
}
function submitWishiModal(){
  const mode = document.getElementById('wishiModal').dataset.mode;
  let cmd;
  if(mode === 'position'){
    const pos = document.getElementById('wishiPositionInput').value.trim();
    if(!/^\d+$/.test(pos) || Number(pos)<1 || Number(pos)>getData().wishlist.length){ showToast('Enter a valid position number', true); return; }
    cmd = `$wishi ${pos} $ ${_wishiTargetChar}`;
  } else {
    const ref = document.getElementById('wishiReferenceInput').value.trim();
    if(!ref){ showToast('Enter a reference character name', true); return; }
    cmd = `$wishi ${ref} $ ${_wishiTargetChar}`;
  }
  wishlistCommandList.push(cmd);
  wishlistCommandIndex = wishlistCommandList.length - 1;
  renderWishlistCommands();
  closeWishiModal();
  showToast('Added $wishi command to the list below');
  const box = document.getElementById('wishlistCommandsBox');
  if(box.scrollIntoView) box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/* Mirrors the real in-Mudae workflow: $wishremoveall (alias $wra) wipes
   your ENTIRE wishlist in one shot, then Mudae asks you to type "confirm".
   Far faster than removing characters one by one. Since this wipes Mudae's
   actual wishlist, the baseline is reset to empty too -- so if you then hit
   "Generate Wishlist Commands" again, it'll correctly emit $wish/$sw for
   everything currently shown on the site (since baseline now says Mudae has
   nothing). */
function generateWishlistClearCommands(){
  wishlistCommandList = ['$wishremoveall', 'confirm'];
  wishlistCommandIndex = 0;
  renderWishlistCommands();
  const data = getData();
  // Do not alter baseline until the user explicitly confirms Discord state.
  renderPendingWishlistChanges();
  showToast('Clear-wishlist commands ready — this wipes your ENTIRE in-game wishlist', true);
}

function renderWishlistCommands(){

  const container = document.getElementById('wishlistCommandContainer');
  const stepsEl = document.getElementById('wishlistSteps');
  container.innerHTML = '';
  stepsEl.innerHTML = '';

  wishlistCommandList.forEach((cmd, i) => {
    const btn = document.createElement('button');
    btn.textContent = cmd;
    btn.style.cssText = 'display:block; width:100%; margin-bottom:6px; text-align:left; word-break:break-all;';
    btn.onclick = async () => {
      if(!await copySafe(cmd))return;
      wishlistCommandIndex = i + 1;
      highlightWishlistCommand();
      updateWishlistProgress();
      flashButton(btn);
    };
    container.appendChild(btn);

    const li = document.createElement('li');
    li.textContent = `${cmd} — Click the button above to copy and paste into chat.`;
    li.style.marginBottom = '6px';
    stepsEl.appendChild(li);
  });

  highlightWishlistCommand();
  updateWishlistProgress();
}

var copyNextWishlistCommand; // implemented by workspace controller

function highlightWishlistCommand(){
  document.querySelectorAll('#wishlistCommandContainer button').forEach((btn,i) => {
    btn.style.outline = (i === wishlistCommandIndex) ? '2px solid #00bfff' : 'none';
  });
  document.querySelectorAll('#wishlistSteps li').forEach((li,i) => {
    li.style.fontWeight = (i === wishlistCommandIndex) ? '700' : '400';
  });
}
function updateWishlistProgress(){
  document.getElementById('wishlistProgress').textContent = `Progress: ${wishlistCommandIndex} / ${wishlistCommandList.length}`;
}

var downloadWishlistAhk; // implemented by workspace controller

var searchWishlistCharacter; // implemented by workspace controller


