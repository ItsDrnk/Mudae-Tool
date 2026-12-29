const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
// Minimal DOM contract harness: executes every classic script in HTML order,
// including DOMContentLoaded and real controller mutations. Not a layout test.
class Node {
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.dataset={};this.style={setProperty(){}};this.children=[];this.value='';this.textContent='';this.hidden=false;this.className='';this.classList={add(){},remove(){},toggle(){},contains(){return false;}};this.listeners={};this.labels=[];}
  addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);}
  appendChild(n){this.children.push(n);n.parentNode=this;return n;}
  append(...nodes){nodes.forEach(n=>this.appendChild(typeof n==='string'?new Node():n));}
  prepend(n){this.children.unshift(n);}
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
  const context=vm.createContext({console,document,window:{addEventListener(type,fn){(windowEvents[type]??=[]).push(fn)},scrollTo(){}},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},setTimeout:()=>0,clearTimeout(){},URL,Blob,Option:class{},navigator:{clipboard:{writeText:async()=>{}}}});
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
