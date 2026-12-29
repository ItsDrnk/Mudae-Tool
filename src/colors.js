/* =========================================================================
   COLOR PICKER
   ========================================================================= */

let colorResults = []; // { name, image, hex, cmd }
let colorJob=0;

function parseColorInput(raw){
  const lines = raw.split('\n').map(l => l.trim()).filter(Boolean);
  return lines.map(line => {
    // Format: "Name · :key: (n) - https://..."
    const urlMatch = line.match(/^(.+?)\s+-\s+(https?:\/\/\S+)\s*$/);
    if(!urlMatch) return null;
    const url = ToolkitCore.image(urlMatch[2]);
    const namePart = urlMatch[1].trim();
    // strip key tokens
    const name = namePart.replace(/·?\s*:\w+key:\s*\(\d+\)/g, '').replace(/·/g, '').trim();
    if(!name||/[$\r\n]/.test(name)||!url)return null;
    return { name, image: url };
  }).filter(Boolean);
}

function getColorMode(){
  return document.querySelector('input[name="colorMode"]:checked')?.value || 'Vibrant';
}

var fetchImageAsBlob; // implemented by workspace controller

async function sampleColor(imgUrl, mode){
  return new Promise(async resolve => {
    const blobUrl = await fetchImageAsBlob(imgUrl);
    if(!blobUrl){ resolve(null); return; }

    const img = new Image();
    img.onload = () => {
      try{
        const vibrant = new Vibrant(img, { quality: 5, colorCount: 64 });
        const swatches = vibrant.swatches();
        // Map mode name to Vibrant swatch key
        const keyMap = {
          'Vibrant': 'Vibrant',
          'Muted': 'Muted',
          'DarkVibrant': 'DarkVibrant',
          'DarkMuted': 'DarkMuted',
          'LightVibrant': 'LightVibrant',
          'LightMuted': 'LightMuted',
        };
        const key = keyMap[mode] || 'Vibrant';
        // Try requested mode, then fall back through reasonable alternatives
        const fallbacks = [key, 'Vibrant', 'DarkVibrant', 'Muted', 'LightVibrant', 'DarkMuted', 'LightMuted'];
        let hex = null;
        for(const k of fallbacks){
          if(swatches[k]){ hex = swatches[k].getHex(); break; }
        }
        URL.revokeObjectURL(blobUrl);
        resolve(hex);
      } catch(e){ URL.revokeObjectURL(blobUrl); resolve(null); }
    };
    img.onerror = () => { URL.revokeObjectURL(blobUrl); resolve(null); };
    img.crossOrigin = 'anonymous';
    img.src = blobUrl;
  });
}

async function runColorPicker(){
  const raw = document.getElementById('colorInput').value.trim();
  if(!raw){ showToast('Paste $mmysi-c- output first', true); return; }
  const chars = parseColorInput(raw);
  if(!chars.length){ showToast('Could not parse any characters', true); return; }

  const mode = getColorMode(),job=++colorJob,profile=Store.activeProfileId;
  const panel = document.getElementById('colorResultsPanel');
  const container = document.getElementById('colorResults');
  panel.style.display = 'block';
  container.innerHTML = `<div style="color:var(--text-faint)">Sampling colors... 0/${chars.length}</div>`;

  colorResults = [];
  for(let i = 0; i < chars.length; i++){
    container.innerHTML = `<div style="color:var(--text-faint)">Sampling colors... ${i+1}/${chars.length}</div>`;
    const { name, image } = chars[i];
    const hex = await sampleColor(image, mode);
    if(job!==colorJob||profile!==Store.activeProfileId)return;
    colorResults.push({ name, image, hex: hex || '#ffffff', failed: !hex, cmd: hex ? `$ec ${name} $ ${hex}` : '' });
  }

  renderColorResults();
  showToast('Palette extraction complete: '+colorResults.filter(r=>r.cmd).length+'/'+chars.length+' successful. Failed images require manual colors.');
}

function renderColorResults(){
  const container = document.getElementById('colorResults');
  container.innerHTML = '';
  colorResults.forEach((r, i) => {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex; align-items:center; gap:12px; padding:10px; border:1px solid var(--border); border-radius:8px; margin-bottom:8px; background:var(--panel2);';

    // Color bar on left
    const bar = document.createElement('div');
    bar.style.cssText = `width:6px; align-self:stretch; border-radius:3px; background:${r.hex}; flex-shrink:0;`;

    // Image
    const img = document.createElement('img');
    img.src = r.image;
    img.style.cssText = 'width:50px; height:70px; object-fit:cover; border-radius:4px; flex-shrink:0;';
    img.crossOrigin = 'anonymous';

    // Info
    const info = document.createElement('div');
    info.style.cssText = 'flex:1; min-width:0;';
    info.innerHTML = `
      <div style="font-weight:700; margin-bottom:4px;">${escapeHTML(r.name)}</div>
      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
        <span style="background:${r.hex}; color:${isLight(r.hex)?'#000':'#fff'}; padding:2px 8px; border-radius:4px; font-size:0.85em; font-family:monospace;">${r.hex}</span>
        <span style="font-family:monospace; font-size:0.82em; color:var(--text-dim);">${escapeHTML(r.cmd || 'Image could not be sampled — pick a color manually')}</span>
      </div>
    `;

    // Color override input
    const colorPick = document.createElement('input');
    colorPick.type = 'color';
    colorPick.setAttribute('aria-label','Choose color for '+r.name);
    colorPick.value = r.hex;
    colorPick.style.cssText = 'width:36px; height:36px; border:none; background:none; cursor:pointer; flex-shrink:0;';
    colorPick.onchange = () => {
      r.failed=false;
      r.hex = colorPick.value;
      r.cmd = `$ec ${r.name} $ ${r.hex}`;
      renderColorResults();
    };

    // Copy button
    const copyBtn = document.createElement('button');
    copyBtn.textContent = 'Copy';
    copyBtn.className = 'btn-sm';
    copyBtn.style.flexShrink = '0';
    copyBtn.disabled=!r.cmd; copyBtn.onclick = () => { copySafe(r.cmd).then(ok=>{if(ok)flashButton(copyBtn);}); };

    row.appendChild(bar);
    row.appendChild(img);
    row.appendChild(info);
    row.appendChild(colorPick);
    row.appendChild(copyBtn);
    container.appendChild(row);
  });
}

function isLight(hex){
  const r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);
  return (r*299 + g*587 + b*114) / 1000 > 128;
}

var copyAllColorCommands; // implemented by workspace controller

var downloadColorAhk; // implemented by workspace controller


