/* Pure, dependency-free data contracts. Loaded as a classic script so file://
   and static GitHub Pages both work; CommonJS export is for node --test. */
(function(root){
  'use strict';
  const clone = value => JSON.parse(JSON.stringify(value));
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const text = value => value == null ? '' : String(value);
  const id = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2);
  const hex = value => /^#[\da-f]{3}([\da-f]{3})?$/i.test(text(value)) ? text(value) : '';
  const image = value => {
    try { const u = new URL(value); return ['https:', 'http:'].includes(u.protocol) && !u.username && !u.password ? u.href : ''; }
    catch { return ''; }
  };
  const defaults = () => ({
    characters: [], wishlist: [], wishlistBaseline: [], quickNotes: ['⭐','✨','💕','uft','#fefefe','#000000'],
    selectedImages: {}, groups: [], ui: {grouping:'series',sortMethod:'count',rankingEnabled:false,showDeselected:true,showDisabledIcon:true,preferredColumns:3,fitToScreen:false,tileSize:180}, preFilterCharacterStates:null
  });
  function normalizeData(input) {
    if (!record(input)) throw Error('Profile data must be an object.');
    const out = {...defaults(), ...clone(input)};
    if (!Array.isArray(out.characters) || !Array.isArray(out.wishlist) || !Array.isArray(out.quickNotes) ||
        !record(out.selectedImages) || !Array.isArray(out.groups)) throw Error('Invalid profile collections.');
    const ids = new Set();
    out.characters = out.characters.map((c,i) => {
      if (!record(c) || typeof c.name !== 'string' || !c.name.trim()) throw Error('Invalid character at row ' + (i+1));
      let cid = typeof c.id === 'string' && /^[\w-]+$/.test(c.id) && !ids.has(c.id) ? c.id : id();
      ids.add(cid);
      return {...c,id:cid, name:c.name, note:text(c.note), series:text(c.series)||'Imported', image:text(c.image), color:text(c.color), owner:text(c.owner), kakera:text(c.kakera), keys:text(c.keys),globalRank:text(c.globalRank),rank:Number(c.rank)||0,mudaeTags:Array.isArray(c.mudaeTags)?c.mudaeTags.filter(t=>typeof t==='string'&&t.length):[],sortOrder:Number.isFinite(Number(c.sortOrder))?Number(c.sortOrder):i,excluded:!!c.excluded,isDisabled:!!c.isDisabled};
    });
    const normalizeWish = (w,i) => {
      if (!record(w)||typeof w.name !== 'string'||!w.name.trim()) throw Error('Invalid wishlist entry at row '+(i+1));
      return {...w,star:!!w.star,owned:!!w.owned,sphereLevel:Math.max(0,Math.min(5,Number(w.sphereLevel)||0))};
    };
    out.wishlist = out.wishlist.map(normalizeWish);
    if (!Object.hasOwn(input,'wishlistBaseline')) out.wishlistBaseline = out.wishlist.map(({name,star})=>({name,star}));
    else if (Array.isArray(out.wishlistBaseline)) out.wishlistBaseline = out.wishlistBaseline.map((w,i)=>{normalizeWish(w,i);return {...w,star:!!w.star};});
    else throw Error('Invalid wishlist baseline.');
    out.ui = {...defaults().ui,...(record(input.ui)?input.ui:{})};
    if (!['series','note','color','keys','kakera','gender','roulette','owner','nogroup'].includes(out.ui.grouping)) out.ui.grouping='series';
    out.ui.preferredColumns=Math.max(1,Math.min(4,Number(out.ui.preferredColumns)||3));
    out.ui.tileSize=Math.max(80,Math.min(260,Number(out.ui.tileSize)||140));
    return out;
  }
  function normalizeStore(input) {
    if (!record(input)||!record(input.profiles)||!Object.keys(input.profiles).length) throw Error('Backup needs at least one profile.');
    const profiles = Object.create(null);
    for (const [key,p] of Object.entries(input.profiles)) {
      if (!record(p)||typeof p.name!=='string'||!record(p.data)) throw Error('Invalid profile: '+key);
      profiles[key] = {...p,data:normalizeData(p.data)};
    }
    return {...input,profiles,activeProfileId:Object.hasOwn(profiles,input.activeProfileId)?input.activeProfileId:Object.keys(profiles)[0]};
  }
  function legacyData(input) {
    if (!record(input)||!Array.isArray(input.items)) throw Error('Invalid legacy autosave.');
    return normalizeData({...input,characters:input.items.map((it,i)=>{
      const [name,...note]=text(it.name).split('|');
      return {...it,id:id(),name:name.trim(),note:note.join('|').trim(),series:'Imported',sortOrder:i};
    })});
  }
  function parseWishlist(raw) {
    const entries=[],issues=[],seen=new Set();
    for(const [i,line] of String(raw).split(/\r?\n/).entries()){
      if(!line.trim()) continue;
      const name=line.replace(/⭐|✅|❌|\+\d+%/g,'').trim();
      if(!name||/[\r\n$]/.test(name)||seen.has(name.toLowerCase())){issues.push('Line '+(i+1)+': empty, duplicate or command delimiter');continue;}
      seen.add(name.toLowerCase());
      entries.push({name,star:line.includes('⭐'),owned:line.includes('✅'),sphereLevel:0,image:null});
    }
    return {entries,issues};
  }
  function chunk(prefix,names,suffix='',limit=1900){
    const result=[];let batch=[];
    for(const name of names){
      if(!name||/[$\r\n]/.test(name)) throw Error('Invalid character name for a command: '+name);
      if(prefix.length+name.length+suffix.length>limit) throw Error('A single command exceeds '+limit+' characters.');
      if(batch.length && (prefix+batch.concat(name).join('$')+suffix).length>limit){result.push(prefix+batch.join('$')+suffix);batch=[];}
      batch.push(name);
    }
    if(batch.length) result.push(prefix+batch.join('$')+suffix);
    return result;
  }
  function move(items,ids,targetId){
    const selected=new Set(ids);if(selected.has(targetId))return items.slice();
    const moving=items.filter(x=>selected.has(x.id)), rest=items.filter(x=>!selected.has(x.id));
    const i=rest.findIndex(x=>x.id===targetId);rest.splice(i<0?rest.length:i,0,...moving);return rest;
  }
  function ahk(commands) {
    // A deliberately manual AHK queue: only Ctrl+Alt+N copies one item.
    // Does not focus Discord, type, send, or press Enter.
    const quoted=s=>'"'+String(s).replace(/\x60/g,'\x60\x60').replace(/"/g,'""').replace(/\r/g,'\x60r').replace(/\n/g,'\x60n')+'"';
    return '#Requires AutoHotkey v2.0\n#SingleInstance Force\ncommands := [\n'+commands.map(c=>'  '+quoted(c)).join(',\n')+'\n]\nindex := 1\n^!n:: {\n  global index, commands\n  if index > commands.Length {\n    ToolTip("Queue finished")\n    return\n  }\n  A_Clipboard := commands[index]\n  ToolTip("Copied " index " / " commands.Length " - paste manually")\n  index += 1\n}\n^!q::ExitApp\n';
  }
  const api={clone,record,text,id,hex,image,defaults,normalizeData,normalizeStore,legacyData,parseWishlist,chunk,move,ahk};
  root.ToolkitCore=api;
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
