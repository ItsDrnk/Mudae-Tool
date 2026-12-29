const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const C=require('../src/core.js');
const source=name=>fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8');
const plain=x=>JSON.parse(JSON.stringify(x));
function sandbox(names,extra={}){
  const context=vm.createContext({console,ToolkitCore:C,cryptoId:C.id,document:{addEventListener(){},getElementById(){return {addEventListener(){}}}},...extra});
  for(const name of names)vm.runInContext(source(name),context,{filename:name+'.js'});
  return context;
}
const fixture='Dungeon Meshi - 36/40\n#819 - Marcille Donato 💞 => arczeus | ✨ · ($wa) · :chaoskey: (10) (#EAC57C) 1,304 ka - https://mudae.net/uploads/5107688/example.gif\nFrieren - https://mudae.net/uploads/123/a.png';
test('repository rich parser preserves rank, owner, note, roulette, keys, color, kakera and order',()=>{
  const s=sandbox(['parser']),result=plain(s.parseMudaeInput(fixture));
  assert.equal(result.length,2);const c=result[0];
  assert.equal(c.name,'Marcille Donato');assert.equal(c.series,'Dungeon Meshi');assert.equal(c.globalRank,'819');assert.equal(c.owner,'arczeus');assert.equal(c.note,'✨');assert.deepEqual(c.mudaeTags,['wa']);assert.equal(c.keys,'10');assert.equal(c.color,'#EAC57C');assert.equal(c.kakera,'1304');assert.equal(result[1].sortOrder,1);
});
test('flat parser defaults series and recognizes inline disabled tokens',()=>{
  const s=sandbox(['parser']);const [c]=s.parseMudaeInput('🚫 $wa DISABLED · Ada · ($wa) · (2) 20 ka - https://mudae.net/uploads/3/a.png');
  assert.equal(c.series,'Uncategorized');assert.equal(c.isDisabled,true);assert.equal(c.name,'Ada');
});
test('profile migration retains unknown fields, selected images and missing baseline',()=>{
  const data=C.normalizeData({characters:[{name:'Ada',image:'https://mudae.net/a.png',customTag:17}],wishlist:[{name:'B',star:true}],selectedImages:{Ada:4},ui:{tileSize:190},custom:{keep:true}});
  assert.equal(data.characters[0].customTag,17);assert.equal(data.selectedImages.Ada,4);assert.deepEqual(data.wishlistBaseline,[{name:'B',star:true}]);assert.equal(data.ui.tileSize,190);assert.equal(data.ui.grouping,'series');assert.equal(data.custom.keep,true);
});
test('explicit empty wishlist baseline stays empty; active profile repaired',()=>{
  const store=C.normalizeStore({profiles:{a:{name:'A',data:{wishlist:[{name:'B'}],wishlistBaseline:[]}}},activeProfileId:'missing'});
  assert.equal(store.activeProfileId,'a');assert.deepEqual(store.profiles.a.data.wishlistBaseline,[]);
});
test('legacy autosave preserves notes, order, wishlist, image indexes and unknown fields',()=>{
  const d=C.legacyData({items:[{name:'A | note | detail',image:'https://mudae.net/a.png'}],selectedImages:{A:3},wishlist:[{name:'W',star:true}],extra:42});
  assert.equal(d.characters[0].name,'A');assert.equal(d.characters[0].note,'note | detail');assert.equal(d.selectedImages.A,3);assert.equal(d.extra,42);assert.equal(d.wishlistBaseline[0].star,true);
});
test('malformed backup is rejected, not silently normalized into an empty profile',()=>{
  assert.throws(()=>C.normalizeStore({profiles:{a:{name:'A',data:{characters:'oops'}}}}));
  assert.throws(()=>C.normalizeData({characters:[{name:''}]}));
  assert.throws(()=>C.normalizeStore({profiles:{}}));
});
test('wishlist parser keeps stars and ownership and reports duplicate/invalid lines',()=>{
  const r=C.parseWishlist('⭐ Ada\nB ✅ +15%\nAda\n$wishbad');
  assert.equal(r.entries.length,2);assert.equal(r.entries[0].star,true);assert.equal(r.entries[1].owned,true);assert.equal(r.issues.length,2);
});
test('command chunking respects limit and suffix and rejects delimiters',()=>{
  assert.deepEqual(C.chunk('$wish ',['A','B','C'],'',9),['$wish A$B','$wish C']);
  assert.deepEqual(C.chunk('$n ',['A','B'],' $ note',20),['$n A$B $ note']);
  assert.throws(()=>C.chunk('$wish ',['A$B']));assert.throws(()=>C.chunk('$wish ',['x'.repeat(2000)]));
});
test('wishlist diff and generated steps implement actual repo $wishi syntax without advancing baseline',()=>{
  const data={wishlistBaseline:[{name:'A',star:true},{name:'B',star:false},{name:'C',star:false}],wishlist:[{name:'D',star:true},{name:'B',star:true},{name:'A',star:false}]};
  const context=sandbox(['wishlist'],{getData:()=>data,showToast(){},saveStore(){throw Error('generation must not save')},document:{addEventListener(){},getElementById(){return {textContent:'',innerHTML:'',appendChild(){}}}},});
  vm.runInContext('renderWishlistCommands=()=>{}; calculateWishlistSummary=()=>{};renderPendingWishlistChanges=()=>{};',context);
  const before=JSON.stringify(data.wishlistBaseline);context.generateWishlistCommands();
  const cmds=plain(vm.runInContext('wishlistCommandList',context));
  assert.deepEqual(cmds,['$wishremove C','$swr A','$wish D','$sw D','$sw B','$wishi 1 $ D','$wishi 2 $ B']);
  assert.equal(JSON.stringify(data.wishlistBaseline),before);
  context.generateWishlistClearCommands();assert.equal(JSON.stringify(data.wishlistBaseline),before);
});
test('reordering multiple items preserves their relative order',()=>{
  const items=['a','b','c','d'].map(id=>({id}));
  assert.deepEqual(C.move(items,['b','c'],'a').map(x=>x.id),['b','c','a','d']);
  assert.deepEqual(C.move(items,['b','c'],'b'),items);
});
test('AHK export is a manual clipboard queue, never sends commands',()=>{
  const script=C.ahk(['$n A $ "quoted"','line\nnext']);
  assert.match(script,/A_Clipboard/);assert.match(script,/""quoted""/);assert.doesNotMatch(script,/SendText|Send\(|WinActivate/);
});
test('OC solver starts with 24 candidates, and red reveal narrows to one',()=>{
  const s=sandbox(['solver']);assert.equal(s.ocGetCandidates().length,24);
  vm.runInContext('ocState[0]=6',s);assert.deepEqual(plain(s.ocGetCandidates()),[0]);assert.equal(s.ocClassify(0,0,0,1),5);
});
test('image URL and colors are restricted for safe interpolation',()=>{
  assert.equal(C.image('javascript:alert(1)'),'');assert.equal(C.image('https://example.com/a.png'),'https://example.com/a.png');assert.equal(C.hex('#00AABB'),'#00AABB');assert.equal(C.hex('red;display:none'),'');
});
