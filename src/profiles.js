var freshProfileData; // implemented by workspace controller

const STORAGE_KEY = 'mudaeToolkit_v1';

const Store = {
  profiles: {},
  activeProfileId: null
};

var loadStoreFromDisk; // implemented by workspace controller



// Helper used only during migration of the old flat mudaesorter format


function cryptoId(){
  return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2,8);
}

var saveStore; // implemented by workspace controller

function getActiveProfile(){
  return Store.profiles[Store.activeProfileId];
}
function getData(){
  return getActiveProfile().data;
}

/* ---------------- Profile management UI ---------------- */

function renderProfileSelect(){
  const sel = document.getElementById('profileSelect');
  sel.innerHTML = '';
  Object.keys(Store.profiles).forEach(id => {
    const opt = document.createElement('option');
    opt.value = id;
    opt.textContent = Store.profiles[id].name;
    if(id === Store.activeProfileId) opt.selected = true;
    sel.appendChild(opt);
  });
  document.getElementById('profileNameTag').textContent =
    Object.keys(Store.profiles).length + ' profile' + (Object.keys(Store.profiles).length===1?'':'s');
}

function switchProfile(id){
  if(!Store.profiles[id]) return;
  Store.activeProfileId = id;
  saveStore();
  renderEverything();
}

let profileModalMode = null; // 'new' | 'rename'
function openNewProfileModal(){
  profileModalMode = 'new';
  document.getElementById('profileModalTitle').textContent = 'New Profile';
  document.getElementById('profileModalInput').value = '';
  document.getElementById('profileModal').classList.add('show');
  document.getElementById('profileModalInput').focus();
}
function openRenameProfileModal(){
  profileModalMode = 'rename';
  document.getElementById('profileModalTitle').textContent = 'Rename Profile';
  document.getElementById('profileModalInput').value = getActiveProfile().name;
  document.getElementById('profileModal').classList.add('show');
  document.getElementById('profileModalInput').focus();
}
function closeProfileModal(){
  document.getElementById('profileModal').classList.remove('show');
}
function submitProfileModal(){
  const name = document.getElementById('profileModalInput').value.trim();
  if(!name){ showToast('Please enter a name', true); return; }

  if(profileModalMode === 'new'){
    const id = cryptoId();
    Store.profiles[id] = { name, data: freshProfileData() };
    Store.activeProfileId = id;
    showToast(`Created profile "${name}"`);
  } else if(profileModalMode === 'rename'){
    getActiveProfile().name = name;
    showToast(`Renamed to "${name}"`);
  }
  saveStore();
  closeProfileModal();
  renderEverything();
}

function duplicateProfile(){
  const src = getActiveProfile();
  const id = cryptoId();
  Store.profiles[id] = { name: src.name + ' (copy)', data: JSON.parse(JSON.stringify(src.data)) };
  Store.activeProfileId = id;
  saveStore();
  renderEverything();
  showToast(`Duplicated as "${Store.profiles[id].name}"`);
}

var confirmDeleteProfile; // implemented by workspace controller

function exportProfile(){
  const profile = getActiveProfile();
  const blob = new Blob([JSON.stringify({ name: profile.name, data: profile.data }, null, 2)], {type:"application/json"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `mudae-profile-${profile.name.replace(/[^a-z0-9]+/gi,'_')}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Profile exported');
}

var importProfile; // implemented by workspace controller

function exportAllProfiles(){
  const blob = new Blob([JSON.stringify(Store, null, 2)], {type:"application/json"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `mudae-toolkit-all-profiles-backup.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('All profiles exported');
}

var importAllProfiles; // implemented by workspace controller

/* ---------------- Toast ---------------- */
function showToast(msg, isError){
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast show' + (isError ? ' error' : '');
  clearTimeout(t._timer);
  t._timer = setTimeout(()=>{ t.className = 'toast'; }, 3200);
}

/* ---------------- Tabs / collapsibles ---------------- */

