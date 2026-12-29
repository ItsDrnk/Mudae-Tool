/* =========================================================================
   IMAGE / GIF CROPPER
   ========================================================================= */

const CROP_W = 225, CROP_H = 350;
let cropState = {
  type: null,       // 'image' | 'gif'
  srcCanvas: null,  // drawn source
  cropX: 0, cropY: 0,
  scale: 1,         // display scale
  srcW: 0, srcH: 0, // actual source dimensions
  displayW: 0, displayH: 0,
  dragging: false, dragStartX: 0, dragStartY: 0, cropStartX: 0, cropStartY: 0,
  gifFrames: null,  // decoded gif frames for re-encoding
  gifInfo: null,
};

function setCropperStatus(msg, isErr){ 
  const el = document.getElementById('cropperStatus');
  el.textContent = msg; 
  el.style.color = isErr ? 'var(--red)' : 'var(--text-faint)';
}

async function loadCropperUrl(){
  const url = document.getElementById('cropperUrl').value.trim();
  if(!url){ showToast('Enter a URL first', true); return; }
  setCropperStatus('Loading...');
  const isGif = url.toLowerCase().includes('.gif');
  if(isGif){
    await loadGifFromUrl(url);
  } else {
    await loadImageFromUrl(url);
  }
}

function loadCropperFile(event){
  const file = event.target.files[0];
  if(!file) return;
  if(file.size>30*1024*1024){setCropperStatus('File exceeds 30 MB. Please choose a smaller image.',true);return;}
  if(!file.type.startsWith('image/')){setCropperStatus('Choose an image file.',true);return;}
  setCropperStatus('Loading...');
  const isGif = file.type === 'image/gif';
  const reader = new FileReader();
  reader.onload = async (e) => {
    if(isGif){
      await loadGifFromArrayBuffer(e.target.result, file.name);
    } else {
      const img = new Image();
      img.onerror = () => setCropperStatus('Unable to decode this image file.',true);
      img.onload = () => initCropper(img, 'image');
      img.src = e.target.result;
    }
  };
  if(isGif) reader.readAsArrayBuffer(file);
  else reader.readAsDataURL(file);
}

async function loadImageFromUrl(url){
  const img = new Image();
  img.crossOrigin = 'anonymous';
  return new Promise(resolve => {
    img.onload = () => { initCropper(img, 'image'); resolve(); };
    img.onerror = () => {
      // try via proxy
      const img2 = new Image();
      img2.crossOrigin = 'anonymous';
      img2.onload = () => { initCropper(img2, 'image'); resolve(); };
      img2.onerror = () => { setCropperStatus('Failed to load image', true); resolve(); };
      img2.src = `http://localhost:8000/${url}`;
    };
    img.src = url;
  });
}

async function loadGifFromUrl(url){
  setCropperStatus('Fetching GIF...');
  try{
    const blobUrl = await fetchImageAsBlob(url);
    if(!blobUrl){ setCropperStatus('Failed to fetch GIF — try loading as file instead', true); return; }
    const resp = await fetch(blobUrl);
    const buf = await resp.arrayBuffer();
    URL.revokeObjectURL(blobUrl);
    await loadGifFromArrayBuffer(buf, url);
  } catch(e){ setCropperStatus('Failed to load GIF: ' + e.message, true); }
}

async function loadGifFromArrayBuffer(buf, name){
  setCropperStatus('Decoding GIF frames...');
  try{
    // gifuct-js is loaded via dynamic import() into window.parseGIF / window.decompressFrames
    const parseGIF = window.parseGIF;
    const decompressFrames = window.decompressFrames;
    if(!parseGIF || !decompressFrames){
      setCropperStatus('GIF decoder not available — please reload the page and try again', true);
      return;
    }
    const gif = parseGIF(buf);
    if(gif.lsd.width*gif.lsd.height>4000000 || gif.frames.length>600)throw Error('GIF exceeds the safe browser processing limit (4 megapixels or 600 frames).');
    const frames = decompressFrames(gif, true);
    if(frames.reduce((n,f)=>n+f.dims.width*f.dims.height,0)>50000000)throw Error('Decoded GIF exceeds the memory budget.');
    if(!frames.length){ setCropperStatus('No frames found', true); return; }

    cropState.gifFrames = frames;
    cropState.gifInfo = gif;
    cropState.type = 'gif';

    // Draw first frame to source canvas for crop UI
    const f = frames[0];
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = gif.lsd.width;
    tempCanvas.height = gif.lsd.height;
    const ctx = tempCanvas.getContext('2d');
    const imageData = new ImageData(new Uint8ClampedArray(f.patch), f.dims.width, f.dims.height);
    ctx.putImageData(imageData, f.dims.left, f.dims.top);
    const img = new Image();
    img.onload = () => initCropper(img, 'gif', gif.lsd.width, gif.lsd.height);
    img.src = tempCanvas.toDataURL();
    setCropperStatus(`GIF loaded — ${frames.length} frames`);
  } catch(e){ setCropperStatus('Failed to decode GIF: ' + e.message, true); }
}

function initCropper(img, type, srcW, srcH){
  cropState.type = type;
  srcW = srcW || img.naturalWidth;
  srcH = srcH || img.naturalHeight;
  cropState.srcW = srcW;
  cropState.srcH = srcH;

  // Scale source display to max 600px wide or 500px tall
  const maxW = 600, maxH = 500;
  const scale = Math.min(1, maxW / srcW, maxH / srcH);
  cropState.scale = scale;
  cropState.displayW = Math.round(srcW * scale);
  cropState.displayH = Math.round(srcH * scale);

  const srcCanvas = document.getElementById('cropperSourceCanvas');
  srcCanvas.width = cropState.displayW;
  srcCanvas.height = cropState.displayH;
  const ctx = srcCanvas.getContext('2d');
  ctx.drawImage(img, 0, 0, cropState.displayW, cropState.displayH);
  cropState.srcCanvas = srcCanvas;
  cropState._srcImg = img;

  // Initial crop box: centered, fitting the aspect ratio
  const cropAspect = CROP_W / CROP_H;
  let boxW = cropState.displayW, boxH = Math.round(boxW / cropAspect);
  if(boxH > cropState.displayH){ boxH = cropState.displayH; boxW = Math.round(boxH * cropAspect); }
  cropState.cropX = Math.round((cropState.displayW - boxW) / 2);
  cropState.cropY = Math.round((cropState.displayH - boxH) / 2);
  cropState._boxW = boxW;
  cropState._boxH = boxH;

  updateCropBox();
  updatePreview();

  document.getElementById('cropperWorkarea').style.display = 'block';
  document.getElementById('cropperInfo').textContent = `Source: ${srcW}×${srcH}px${type==='gif' ? ` · ${cropState.gifFrames?.length||'?'} frames` : ''}`;
  setCropperStatus('');

  // Drag handlers
  const wrap = document.getElementById('cropperSourceWrap');
  wrap.onpointerdown = (e) => {
    wrap.setPointerCapture(e.pointerId);
    cropState.dragging = true;
    cropState.dragStartX = e.clientX;
    cropState.dragStartY = e.clientY;
    cropState.cropStartX = cropState.cropX;
    cropState.cropStartY = cropState.cropY;
    e.preventDefault();
  };
  wrap.onpointermove = (e) => {
    if(!cropState.dragging) return;
    const rect=srcCanvas.getBoundingClientRect();
    const dx = (e.clientX - cropState.dragStartX)*cropState.displayW/rect.width;
    const dy = (e.clientY - cropState.dragStartY)*cropState.displayH/rect.height;
    cropState.cropX = Math.max(0, Math.min(cropState.displayW - cropState._boxW, cropState.cropStartX + dx));
    cropState.cropY = Math.max(0, Math.min(cropState.displayH - cropState._boxH, cropState.cropStartY + dy));
    updateCropBox();
    updatePreview();
  };
  wrap.onpointerup = wrap.onpointercancel = () => { cropState.dragging = false; };
}

function updateCropBox(){
  const box = document.getElementById('cropBox');
  box.style.left = (100*cropState.cropX/cropState.displayW)+'%';
  box.style.top = (100*cropState.cropY/cropState.displayH)+'%';
  box.style.width = (100*cropState._boxW/cropState.displayW)+'%';
  box.style.height = (100*cropState._boxH/cropState.displayH)+'%';
}

function updatePreview(){
  const preview = document.getElementById('cropperPreview');
  const ctx = preview.getContext('2d');
  // Convert display coords back to source coords
  const sx = (cropState.cropX / cropState.scale);
  const sy = (cropState.cropY / cropState.scale);
  const sw = (cropState._boxW / cropState.scale);
  const sh = (cropState._boxH / cropState.scale);
  ctx.clearRect(0, 0, CROP_W, CROP_H);
  ctx.drawImage(cropState._srcImg, sx, sy, sw, sh, 0, 0, CROP_W, CROP_H);
}

async function downloadCropped(){
  const btn = document.getElementById('cropDownloadBtn');
  if(!cropState._srcImg)return setCropperStatus('Load an image first.',true);
  btn.textContent = 'Processing...';
  btn.disabled = true;

  const sx = cropState.cropX / cropState.scale;
  const sy = cropState.cropY / cropState.scale;
  const sw = cropState._boxW / cropState.scale;
  const sh = cropState._boxH / cropState.scale;

  try{
  if(cropState.type === 'gif' && cropState.gifFrames){
    await downloadCroppedGif(sx, sy, sw, sh);
  } else {
    // Static image
    const out = document.createElement('canvas');
    out.width = CROP_W; out.height = CROP_H;
    const ctx = out.getContext('2d');
    ctx.drawImage(cropState._srcImg, sx, sy, sw, sh, 0, 0, CROP_W, CROP_H);
    const blob=await new Promise(resolve=>out.toBlob(resolve,'image/png'));
    if(!blob)throw Error('Unable to encode PNG. Try a local image file.');
    const a = document.createElement('a'),url=URL.createObjectURL(blob);
    a.href=url;a.download='mudae_cropped.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    showToast('Downloaded cropped image');
  }
  }catch(e){setCropperStatus('Export failed: '+e.message,true);}
  finally{
  btn.textContent = '⬇️ Download Cropped';
  btn.disabled = false;
  }
}

async function downloadCroppedGif(sx, sy, sw, sh){
  const frames = cropState.gifFrames;
  const total = frames.length;
  const btn = document.getElementById('cropDownloadBtn');

  // Composite canvas (full source size, for disposal)
  const compositeCanvas = document.createElement('canvas');
  compositeCanvas.width = cropState.srcW;
  compositeCanvas.height = cropState.srcH;
  const compCtx = compositeCanvas.getContext('2d');

  // Output canvas (cropped size)
  const outCanvas = document.createElement('canvas');
  outCanvas.width = CROP_W; outCanvas.height = CROP_H;
  const outCtx = outCanvas.getContext('2d');

  // Build RGBA pixel array for every frame
  const frameDataList = [];
  let previous=null, restore=null;
  for(let i = 0; i < total; i++){
    const frame = frames[i];

    setCropperStatus(`Compositing frame ${i+1} / ${total}...`);
    // yield to browser so the status actually renders
    if(i % 10 === 0) await new Promise(r => setTimeout(r, 0));

    // Draw this frame's patch onto the composite
    const frameCanvas = document.createElement('canvas');
    frameCanvas.width = frame.dims.width;
    frameCanvas.height = frame.dims.height;
    const fCtx = frameCanvas.getContext('2d');
    fCtx.putImageData(new ImageData(new Uint8ClampedArray(frame.patch), frame.dims.width, frame.dims.height), 0, 0);

    // Disposal belongs to the previous frame, not the one being displayed.
    if(previous?.disposalType===2)compCtx.clearRect(previous.dims.left,previous.dims.top,previous.dims.width,previous.dims.height);
    if(previous?.disposalType===3&&restore)compCtx.putImageData(restore,0,0);
    restore=frame.disposalType===3?compCtx.getImageData(0,0,cropState.srcW,cropState.srcH):null;
    compCtx.drawImage(frameCanvas, frame.dims.left, frame.dims.top);
    previous=frame;

    // Crop to output size
    outCtx.clearRect(0, 0, CROP_W, CROP_H);
    outCtx.drawImage(compositeCanvas, sx, sy, sw, sh, 0, 0, CROP_W, CROP_H);

    const rgba = outCtx.getImageData(0, 0, CROP_W, CROP_H).data;
    frameDataList.push({ rgba, delay: frame.delay || 100 });
  }

  setCropperStatus(`Encoding ${total} frames...`);
  await new Promise(r => setTimeout(r, 0));

  try {
    // --- Quantise + encode with omggif ---
    const bufSize = CROP_W * CROP_H * total * 5 + 1024;
    const buf = new Uint8Array(bufSize);
    const encoder = new GifWriter(buf, CROP_W, CROP_H, { loop: 0 });

    for(let i = 0; i < total; i++){
      if(i % 20 === 0){
        setCropperStatus(`Encoding frame ${i+1} / ${total}...`);
        await new Promise(r => setTimeout(r, 0));
      }
      const { rgba, delay } = frameDataList[i];
      const { indexed, palette } = quantiseFrame(rgba, CROP_W * CROP_H);
      encoder.addFrame(0, 0, CROP_W, CROP_H, indexed, {
        palette,
        delay: Math.round(delay / 10), // omggif uses centiseconds
        disposal: 1,
      });
    }

    const bytes = buf.slice(0, encoder.end());
    const blob = new Blob([bytes], { type: 'image/gif' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'mudae_cropped.gif';
    a.click();
    setCropperStatus(`✅ Done — ${total} frames encoded`);
    showToast('Downloaded cropped GIF');
  } catch(e) {
    setCropperStatus('Encoding failed: ' + e.message, true);
    console.error(e);
  }

  btn.textContent = '⬇️ Download Cropped';
  btn.disabled = false;
}

// Quantiser with proper median-cut palette + Floyd-Steinberg dithering
function quantiseFrame(rgba, pixelCount){
  const MAX_COLORS = 256;
  const W = CROP_W, H = CROP_H;

  // --- 1. Build palette via median-cut ---
  const palette = medianCut(rgba, pixelCount, MAX_COLORS); // returns [[r,g,b], ...]

  // --- 2. Build a fast k-d tree lookup for nearest-palette-colour ---
  const kdTree = buildKdTree(palette);

  // --- 3. Floyd-Steinberg dithering ---
  // Work on a float copy so we can accumulate error
  const fr = new Float32Array(pixelCount);
  const fg = new Float32Array(pixelCount);
  const fb = new Float32Array(pixelCount);
  for(let i = 0; i < pixelCount; i++){
    fr[i] = rgba[i*4];
    fg[i] = rgba[i*4+1];
    fb[i] = rgba[i*4+2];
  }

  const indexed = new Uint8Array(pixelCount);
  for(let y = 0; y < H; y++){
    for(let x = 0; x < W; x++){
      const i = y * W + x;
      const r = Math.max(0, Math.min(255, fr[i]));
      const g = Math.max(0, Math.min(255, fg[i]));
      const b = Math.max(0, Math.min(255, fb[i]));

      const pi = nearestColor(kdTree, r, g, b);
      indexed[i] = pi;

      const pr = palette[pi][0], pg = palette[pi][1], pb = palette[pi][2];
      const er = r - pr, eg = g - pg, eb = b - pb;

      // Distribute error to neighbours
      if(x+1 < W){
        fr[i+1]     += er * 7/16;
        fg[i+1]     += eg * 7/16;
        fb[i+1]     += eb * 7/16;
      }
      if(y+1 < H){
        if(x > 0){
          fr[i+W-1]  += er * 3/16;
          fg[i+W-1]  += eg * 3/16;
          fb[i+W-1]  += eb * 3/16;
        }
        fr[i+W]    += er * 5/16;
        fg[i+W]    += eg * 5/16;
        fb[i+W]    += eb * 5/16;
        if(x+1 < W){
          fr[i+W+1]  += er * 1/16;
          fg[i+W+1]  += eg * 1/16;
          fb[i+W+1]  += eb * 1/16;
        }
      }
    }
  }

  // Convert palette to omggif format (0xRRGGBB numbers, padded to 256)
  const palOut = new Array(MAX_COLORS).fill(0);
  palette.forEach(([r,g,b], i) => { palOut[i] = (r<<16)|(g<<8)|b; });

  return { indexed, palette: palOut };
}

// --- Median-cut colour quantiser ---
function medianCut(rgba, pixelCount, maxColors){
  // Collect unique colours as [r,g,b] with counts
  const map = new Map();
  for(let i = 0; i < pixelCount; i++){
    const r = rgba[i*4], g = rgba[i*4+1], b = rgba[i*4+2];
    const key = (r<<16)|(g<<8)|b;
    map.set(key, (map.get(key)||0) + 1);
  }
  // Initial box = all colours
  let boxes = [{ colors: [...map.keys()].map(k=>[(k>>16)&255,(k>>8)&255,k&255]) }];

  while(boxes.length < maxColors){
    // Find largest box by range
    let bestBox = -1, bestRange = -1;
    for(let b = 0; b < boxes.length; b++){
      const range = boxRange(boxes[b].colors);
      if(range > bestRange){ bestRange = range; bestBox = b; }
    }
    if(bestRange === 0) break;
    const box = boxes.splice(bestBox, 1)[0];
    const [b1, b2] = splitBox(box.colors);
    boxes.push({ colors: b1 }, { colors: b2 });
  }

  return boxes.map(box => boxAverage(box.colors));
}

function boxRange(colors){
  let minR=255,maxR=0,minG=255,maxG=0,minB=255,maxB=0;
  for(const [r,g,b] of colors){
    if(r<minR)minR=r; if(r>maxR)maxR=r;
    if(g<minG)minG=g; if(g>maxG)maxG=g;
    if(b<minB)minB=b; if(b>maxB)maxB=b;
  }
  return Math.max(maxR-minR, maxG-minG, maxB-minB);
}

function splitBox(colors){
  // Find widest channel, sort on it, split at median
  let minR=255,maxR=0,minG=255,maxG=0,minB=255,maxB=0;
  for(const [r,g,b] of colors){
    if(r<minR)minR=r; if(r>maxR)maxR=r;
    if(g<minG)minG=g; if(g>maxG)maxG=g;
    if(b<minB)minB=b; if(b>maxB)maxB=b;
  }
  const rr=maxR-minR, rg=maxG-minG, rb=maxB-minB;
  const ch = rr>=rg && rr>=rb ? 0 : rg>=rb ? 1 : 2;
  colors.sort((a,b)=>a[ch]-b[ch]);
  const mid = colors.length>>1;
  return [colors.slice(0,mid), colors.slice(mid)];
}

function boxAverage(colors){
  let r=0,g=0,b=0;
  for(const c of colors){ r+=c[0]; g+=c[1]; b+=c[2]; }
  const n=colors.length;
  return [Math.round(r/n), Math.round(g/n), Math.round(b/n)];
}

// --- Simple k-d tree for fast nearest-colour lookup ---
function buildKdTree(palette){
  const nodes = palette.map((c,i)=>({c,i}));
  return kdBuild(nodes, 0);
}
function kdBuild(nodes, depth){
  if(!nodes.length) return null;
  const ch = depth % 3;
  nodes.sort((a,b)=>a.c[ch]-b.c[ch]);
  const mid = nodes.length>>1;
  return {
    c: nodes[mid].c, i: nodes[mid].i, ch,
    left:  kdBuild(nodes.slice(0,mid),   depth+1),
    right: kdBuild(nodes.slice(mid+1),   depth+1),
  };
}
function nearestColor(node, r, g, b){
  let best = { dist: Infinity, i: 0 };
  kdSearch(node, r, g, b, best);
  return best.i;
}
function kdSearch(node, r, g, b, best){
  if(!node) return;
  const [nr,ng,nb] = node.c;
  const d = (r-nr)**2 + (g-ng)**2 + (b-nb)**2;
  if(d < best.dist){ best.dist = d; best.i = node.i; }
  const diff = [r,g,b][node.ch] - node.c[node.ch];
  const near = diff < 0 ? node.left : node.right;
  const far  = diff < 0 ? node.right : node.left;
  kdSearch(near, r, g, b, best);
  if(diff*diff < best.dist) kdSearch(far, r, g, b, best);
}


