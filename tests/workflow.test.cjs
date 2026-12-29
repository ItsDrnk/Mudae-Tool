const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
// Minimal DOM contract harness: executes every classic script in HTML order,
// including DOMContentLoaded and real controller mutations. Not a layout test.
class Node {
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.dataset={};this.style={setProperty(){}};this.children=[];this.value='';this.textContent='';this.hidden=false;this.className='';this.classList={add(){},remove(){},toggle(){},contains(){return false;}};this.listeners={};this.labels=[];if(tag==="select")this.options=this.children;}
  addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);}
  appendChild(n){this.children.push(n);n.parentNode=this;return n;}
  append(...nodes){nodes.forEach(n=>this.appendChild(typeof n==='string'?new Node():n));}
  prepend(n){this.children.unshift(n);}
  get childNodes(){return this.children;}
  replaceChildren(...nodes){this.children.splice(0);this.append(...nodes);}
  add(option){this.append(option);}
  remove(){if(this.parentNode){this.parentNode.children=this.parentNode.children.filter(n=>n!==this);}}
  showModal(){this.open=true;}
  close(){this.open=false;for(const fn of this.listeners.close||[])fn();}
  after(...nodes){this.append(...nodes);}
  setAttribute(){}
  getAttribute(){return null;}
  querySelector(){return new Node();}
  querySelectorAll(){return [];}
  focus(){}
  select(){}
  set innerHTML(v){this._html=v;this.children=[];}
  get innerHTML(){return this._html||'';}
}
function boot(initial={}){
  const elements=new Map(),storage=new Map(Object.entries(initial)),windowEvents={},docEvents={};
  const document={getElementById(id){if(!elements.has(id))elements.set(id,new Node());return elements.get(id);},querySelectorAll(){return []},querySelector(){return new Node()},createElement(tag){return new Node(tag)},createTextNode(t){const n=new Node();n.textContent=t;return n},addEventListener(type,fn){(docEvents[type]??=[]).push(fn)},documentElement:new Node(),body:new Node()};
  const context=vm.createContext({console,document,window:{addEventListener(type,fn){(windowEvents[type]??=[]).push(fn)},scrollTo(){}},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},setTimeout:()=>0,clearTimeout(){},URL,Blob,Option:class{constructor(text,value){this.textContent=text;this.value=value;}},navigator:{clipboard:{writeText:async()=>{}}}});
  const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
  for(const m of html.matchAll(/<script src="(src\/[^"]+)"><\/script>/g))vm.runInContext(fs.readFileSync(path.join(__dirname,'..',m[1]),'utf8'),context,{filename:m[1]});
  for(const fn of windowEvents.DOMContentLoaded||[])fn();
  for(const fn of docEvents.DOMContentLoaded||[])fn();
  const run=js=>vm.runInContext(js,context);
  run('showConfirm=async()=>true');
  return {run,storage,document,context};
}
test('all browser modules initialize; import and undo/redo update persisted state',async()=>{
  const b=boot();b.document.getElementById('sorterInput').value='Series - 1/1\nA very long character name - https://mudae.net/uploads/1/a.png';
  await b.run("loadFromMudaeInput('replace')");
  assert.equal(b.run('getData().characters.length'),1);assert.equal(JSON.parse(b.storage.get('mudaeToolkit_v1')).profiles.default.data.characters.length,1);
  b.run('undoGrid()');assert.equal(b.run('getData().characters.length'),0);
  b.run('redoGrid()');assert.equal(b.run('getData().characters.length'),1);
  b.run('generateSortCommand()');assert.equal(b.document.getElementById('sortOutput').value,'$sortmarry A very long character name$');
});
test('history is scoped to profiles and data survives switching',async()=>{
  const b=boot();b.run("getData().quickNotes.push('test');saveStore();Store.profiles.alt={name:'Alt',data:freshProfileData()};switchProfile('alt')");
  b.run('undoGrid()');assert.equal(b.run('getData().quickNotes.includes("test")'),false);
  b.run("switchProfile('default')");assert.equal(b.run('getData().quickNotes.includes("test")'),true);b.run('undoGrid()');assert.equal(b.run('getData().quickNotes.includes("test")'),false);
});
test('invalid on-disk data is not overwritten by edits',()=>{
  const b=boot({mudaeToolkit_v1:'{bad JSON'});b.run("getData().quickNotes.push('test');saveStore()");
  assert.equal(b.storage.get('mudaeToolkit_v1'),'{bad JSON');assert.equal(b.run('storageBlocked'),true);
});
test('wishlist import + local edits generate pending commands until explicit sync',async()=>{
  const b=boot();b.document.getElementById('wishlistInput').value='⭐ A\nB';
  await b.run('parseWishlist()');b.run('getData().wishlist.reverse();saveStore();generateWishlistCommands()');
  assert.deepEqual(JSON.parse(b.run('JSON.stringify(wishlistCommandList)')),['$wishi 1 $ B']);
  assert.equal(b.run('getData().wishlistBaseline[0].name'),'A');
  await b.run('resyncWishlistBaseline()');assert.equal(b.run('getData().wishlistBaseline[0].name'),'B');
});
test('Studio search and series/group filters preserve the full command order',async()=>{
  const b=boot();
  b.document.getElementById('sorterInput').value='Series A - 1/1\nCharacter One - https://mudae.net/uploads/1/one.png\nSeries B - 1/1\nCharacter Two - https://mudae.net/uploads/1/two.png';
  await b.run("loadFromMudaeInput('replace')");
  b.run("getData().characters[0].note='Café';getData().groups.push({id:'blue',name:'Blue',color:'#123456'});getData().characters[0].groupId='blue';saveStore()");
  assert.equal(b.run("studioMatches(getData().characters[0],'cafe','blue','Series A')"),true);
  const before=b.run('JSON.stringify(studioOrdered().map(c=>c.name))');
  b.document.getElementById('studioSeriesFilter').value='Series B';
  b.run('applyStudioFilter();selectStudioVisible()');
  assert.equal(b.run('studioVisible().length'),1);
  assert.equal(b.run('selectedTileIds.size'),1);
  assert.equal(b.run('JSON.stringify(studioOrdered().map(c=>c.name))'),before);
  b.run('generateSortCommand()');
  assert.match(b.document.getElementById('sortOutput').value,/Character One.*Character Two/);
  b.run('selectStudioVisible();clearStudioFilters()');
  assert.equal(b.run('selectedTileIds.size'),0);assert.equal(b.run('studioVisible().length'),2);
});
test('Studio list preference is stored per profile and summaries reflect real data',async()=>{
  const b=boot();
  b.document.getElementById('sorterInput').value='Series A - 1/1\nCharacter One - https://mudae.net/uploads/1/one.png';
  await b.run("loadFromMudaeInput('replace')");
  b.run("getData().selectedImages['Character One']=4;saveStore();setStudioView('list')");
  assert.deepEqual(JSON.parse(b.run('JSON.stringify(studioSummary(getData()))')),{total:1,series:1,groups:0,images:1});
  assert.equal(JSON.parse(b.storage.get('mudaeToolkit_v1')).profiles.default.data.ui.studioView,'list');
  b.run("Store.profiles.alt={name:'Alt',data:freshProfileData()};switchProfile('alt')");
  assert.equal(b.run("getData().ui.studioView||'gallery'"),'gallery');
  b.run("switchProfile('default')");assert.equal(b.run('getData().ui.studioView'),'list');
});
test('Studio dossier drafts are gated, discarded or saved explicitly',async()=>{
  const b=boot();
  b.document.getElementById('sorterInput').value='Series A - 1/1\nCharacter One - https://mudae.net/uploads/1/one.png';
  await b.run("loadFromMudaeInput('replace')");
  b.run('openStudioDossier(getData().characters[0].id)');
  const dialog=b.run('studioDossier');
  function find(node,predicate){if(predicate(node))return node;for(const child of node.children||[]){const match=find(child,predicate);if(match)return match;}}
  let note=find(dialog,n=>n.tagName==='TEXTAREA');note.value='draft';
  find(dialog,n=>n.className==='studio-dossier-fields').listeners.input[0]();
  assert.equal(b.run('studioDossierExit()'),false);
  assert.notEqual(b.run('getData().characters[0].note'),'draft');
  find(dialog,n=>n.textContent==='Discard draft').onclick();
  assert.equal(b.run('studioDossierDirty'),false);
  note=find(dialog,n=>n.tagName==='TEXTAREA');assert.notEqual(note.value,'draft');
  note.value='saved note';find(dialog,n=>n.className==='studio-dossier-fields').listeners.input[0]();
  find(dialog,n=>n.textContent==='Save changes').onclick();
  assert.equal(b.run('getData().characters[0].note'),'saved note');
  dialog.close();b.run('undoGrid()');
  assert.notEqual(b.run('getData().characters[0].note'),'saved note');
});
