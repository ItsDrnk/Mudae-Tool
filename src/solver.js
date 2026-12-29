/* =========================================================================
   $OC SOLVER
   5x5 grid minigame. Each cell, when revealed, shows a color that encodes
   its distance/relationship to the hidden treasure ("red") cell:
     Red    = the target itself
     Orange = orthogonally adjacent to the target
     Yellow = diagonally adjacent to the target
     Green  = same row/column as the target, further away
     Teal   = the next ring out (distance 2, off-axis)
     Blue   = everything else
   The solver tracks which colors have been revealed at which cells,
   narrows down the set of possible target locations consistent with all
   revealed colors, and recommends the next click that eliminates the most
   candidates (maximum expected information gain).
========================================================================= */
const OC_SIZE = 5;
const OC_MAX_CLICKS = 5;
const OC_COLOR_NAMES = ['?', 'Blue', 'Teal', 'Green', 'Yellow', 'Orange', 'Red'];
let ocState = new Array(OC_SIZE * OC_SIZE).fill(0); // 0=unknown, 1..6 = color index
let ocInitialized = false;

function ocIdx(r, c){ return r * OC_SIZE + c; }
const OC_CENTER = ocIdx(2, 2); // the middle tile is never a valid red location in-game

// Classifies the relationship of a candidate target (tr,tc) to a probed cell (er,ec).
// Returns a color index 1..6 matching ocState's encoding.
// Verified against real game screenshots:
//   Orange = orthogonally adjacent (distance 1, same row or column)
//   Yellow = anywhere on the diagonal through the target (any distance, both directions)
//   Green  = anywhere else on the same row/column as the target (distance 2+)
//   Blue   = off the row/column/diagonal, at the nearest such ring (distance 2)
//   Teal   = off the row/column/diagonal, further out (distance 3+) — best-effort; unconfirmed
//            against a real example, since no Teal reveal has been observed yet.
function ocClassify(tr, tc, er, ec){
  const dr = Math.abs(tr - er), dc = Math.abs(tc - ec);
  if(dr === 0 && dc === 0) return 6; // Red - the target itself
  if((dr === 0 || dc === 0) && Math.max(dr, dc) === 1) return 5; // Orange - orthogonal adjacent
  if(dr === dc) return 4; // Yellow - on the diagonal, any distance
  if(dr === 0 || dc === 0) return 3; // Green - same row/col, further away
  if(Math.max(dr, dc) === 2) return 1; // Blue - off-pattern, nearest ring
  return 2; // Teal - off-pattern, further ring
}

function ocClicksUsed(){
  return ocState.filter(s => s !== 0).length;
}

// Returns the list of cell indices still consistent with every revealed color.
// The center tile is never included — it isn't a valid red location in-game.
function ocGetCandidates(){
  const candidates = [];
  for(let tr = 0; tr < OC_SIZE; tr++){
    for(let tc = 0; tc < OC_SIZE; tc++){
      const idx = ocIdx(tr, tc);
      if(idx === OC_CENTER) continue;
      let ok = true;
      for(let er = 0; er < OC_SIZE && ok; er++){
        for(let ec = 0; ec < OC_SIZE && ok; ec++){
          if(ocIdx(er, ec) === OC_CENTER) continue;
          const observed = ocState[ocIdx(er, ec)];
          if(observed === 0) continue;
          if(ocClassify(tr, tc, er, ec) !== observed) ok = false;
        }
      }
      if(ok) candidates.push(idx);
    }
  }
  return candidates;
}

// For a candidate target set, finds the unrevealed cell whose click is expected
// to eliminate the most candidates (minimizes expected remaining set size).
function ocBestMove(candidates){
  let best = null;
  for(let er = 0; er < OC_SIZE; er++){
    for(let ec = 0; ec < OC_SIZE; ec++){
      const probeIdx = ocIdx(er, ec);
      if(probeIdx === OC_CENTER) continue;
      if(ocState[probeIdx] !== 0) continue;
      const groups = {};
      for(const candIdx of candidates){
        const tr = Math.floor(candIdx / OC_SIZE), tc = candIdx % OC_SIZE;
        const color = ocClassify(tr, tc, er, ec);
        groups[color] = (groups[color] || 0) + 1;
      }
      let expectedRemaining = 0;
      for(const k in groups) expectedRemaining += (groups[k] * groups[k]) / candidates.length;
      const expectedGain = candidates.length - expectedRemaining;
      if(!best || expectedGain > best.expectedGain){
        best = { r: er, c: ec, expectedGain };
      }
    }
  }
  return best;
}

function ocCellClick(idx){
  if(idx === OC_CENTER) return; // not a clickable tile in-game
  if(ocState[idx] === 0 && ocClicksUsed() >= OC_MAX_CLICKS){
    showToast('Click limit reached (5/5) — reset to try again.', true);
    return;
  }
  ocState[idx] = (ocState[idx] % 6) + 1; // cycle 0->1->2->3->4->5->6->1...
  ocRenderOcSolver();
}

function ocCellRightClick(e, idx){
  e.preventDefault();
  if(idx === OC_CENTER) return;
  ocState[idx] = 0;
  ocRenderOcSolver();
}

function resetOcSolver(){
  ocState = new Array(OC_SIZE * OC_SIZE).fill(0);
  ocRenderOcSolver();
}

function initOcSolver(){
  if(!ocInitialized){
    const grid = document.getElementById('ocGrid');
    grid.innerHTML = '';
    for(let r = 0; r < OC_SIZE; r++){
      for(let c = 0; c < OC_SIZE; c++){
        const idx = ocIdx(r, c);
        const cell = document.createElement('button'); cell.type='button';
        cell.dataset.idx = idx;
        if(idx === OC_CENTER){
          cell.className = 'oc-cell oc-c0 oc-disabled'; cell.disabled=true;
          cell.innerHTML = '<span class="oc-pct">—</span><span class="oc-mark">·</span>';
        } else {
          cell.className = 'oc-cell oc-c0';
          cell.innerHTML = '<span class="oc-pct">4.2%</span><span class="oc-mark">?</span>';
          cell.addEventListener('click', () => ocCellClick(idx));
          cell.addEventListener('contextmenu', (e) => ocCellRightClick(e, idx)); cell.addEventListener('keydown',e=>{if(e.key==='Delete'||e.key==='Backspace'){ocCellRightClick(e,idx);}});
        }
        grid.appendChild(cell);
      }
    }
    ocInitialized = true;
  }
  ocRenderOcSolver();
}

function ocRenderOcSolver(){
  const candidates = ocGetCandidates();
  const candidateSet = new Set(candidates);
  const clicksUsed = ocClicksUsed();
  document.getElementById('ocClicksUsed').textContent = clicksUsed;
  document.getElementById('ocCandidateCount').textContent = `${candidates.length}/24`;

  let bestMove = null;
  if(candidates.length > 1 && clicksUsed < OC_MAX_CLICKS){
    bestMove = ocBestMove(candidates);
  }

  // Render grid
  const cells = document.querySelectorAll('#ocGrid .oc-cell');
  cells.forEach(cell => {
    const idx = Number(cell.dataset.idx);
    if(idx === OC_CENTER) return; // always disabled, nothing to update
    const state = ocState[idx]; cell.setAttribute('aria-label',`Row ${Math.floor(idx/5)+1}, column ${idx%5+1}: ${OC_COLOR_NAMES[state]}. Activate to cycle; Delete to clear.`);
    cell.className = 'oc-cell oc-c' + state;
    const pctEl = cell.querySelector('.oc-pct');
    const markEl = cell.querySelector('.oc-mark');
    if(state === 0){
      if(candidates.length > 0 && candidateSet.has(idx)){
        pctEl.textContent = (100 / candidates.length).toFixed(1) + '%';
      } else {
        pctEl.textContent = '—';
      }
      markEl.textContent = '?';
      cell.classList.toggle('oc-best', !!bestMove && bestMove.r === Math.floor(idx / OC_SIZE) && bestMove.c === idx % OC_SIZE);
    } else {
      pctEl.textContent = OC_COLOR_NAMES[state];
      markEl.textContent = state === 6 ? '★' : '✓';
      cell.classList.add('oc-given');
    }
  });

  // Render recommendation panel
  const recEl = document.getElementById('ocRecommendation');
  if(candidates.length === 0){
    recEl.innerHTML = `<span style="color:#f87171;">No location matches all revealed colors — double-check the colors you entered, or reset.</span>`;
  } else if(candidates.length === 1){
    const r = Math.floor(candidates[0] / OC_SIZE) + 1, c = (candidates[0] % OC_SIZE) + 1;
    recEl.innerHTML = `<strong style="color:#f87171;">Target found: (${r}, ${c})</strong><br><span style="color:var(--text-dim); font-size:0.85em;">Click that cell in-game to claim it.</span>`;
  } else if(clicksUsed >= OC_MAX_CLICKS){
    const r = Math.floor(candidates[0] / OC_SIZE) + 1, c = (candidates[0] % OC_SIZE) + 1;
    recEl.innerHTML = `<strong>No clicks remaining.</strong><br>Best guess: (${r}, ${c})<br><span style="color:var(--text-dim); font-size:0.85em;">${candidates.length} locations are equally likely — guess any of them.</span>`;
  } else if(bestMove){
    recEl.innerHTML = `<strong>Next best move: (${bestMove.r + 1}, ${bestMove.c + 1})</strong><br>Expected Gain: ${bestMove.expectedGain.toFixed(2)}`;
  }

  // Render likely red locations
  const likelyEl = document.getElementById('ocLikelyList');
  likelyEl.innerHTML = '';
  if(candidates.length > 0){
    const pct = (100 / candidates.length).toFixed(1);
    candidates.slice(0, 5).forEach(idx => {
      const r = Math.floor(idx / OC_SIZE) + 1, c = (idx % OC_SIZE) + 1;
      const row = document.createElement('div');
      row.className = 'oc-likely-row';
      row.innerHTML = `<span>Pos: (${r}, ${c})</span><span class="oc-likely-pct">${pct}%</span>`;
      likelyEl.appendChild(row);
    });
  }
}

