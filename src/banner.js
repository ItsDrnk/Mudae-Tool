/* =========================================================================
   ANIMATED BANNER ENGINE
   Scrolling strip GIF — all characters play their GIF animations while
   the strip pans left, looping seamlessly.
   ========================================================================= */

let bannerCancelled = false;

function openBannerModal(){
  const chars = getData().characters.filter(c => !c.excluded && c.image);
  if(!chars.length){ showToast('No characters with images loaded', true); return; }
  document.getElementById('bannerModal').classList.add('show');
  document.getElementById('bannerStatus').textContent = `${chars.length} characters will be included.`;
  document.getElementById('bannerPreviewWrap').style.display = 'none';
}

function cancelBanner(){
  bannerCancelled = true;
  document.getElementById('bannerCancelBtn').style.display = 'none';
  document.getElementById('bannerStatus').textContent = 'Cancelled.';
}

function setBannerStatus(msg){ document.getElementById('bannerStatus').textContent = msg; }

async function generateBanner(){
  bannerCancelled = false;
  const chars = getData().characters.filter(c => !c.excluded && c.image);
  if(!chars.length){ showToast('No characters with images', true); return; }

  const STRIP_H   = parseInt(document.getElementById('bannerHeight').value)  || 350;
  const CARD_W    = parseInt(document.getElementById('bannerCardW').value)    || 225;
  const SPEED     = parseInt(document.getElementById('bannerSpeed').value)    || 3;
  const FRAME_MS  = parseInt(document.getElementById('bannerFrameMs').value)  || 50;
  const GAP       = parseInt(document.getElementById('bannerGap').value)      || 8;
  const BG_HEX    = document.getElementById('bannerBg').value || '#0a0a0f';
  const STRIP_W   = 900; // output width — wide enough to see ~4 chars

  const bgR = parseInt(BG_HEX.slice(1,3),16);
  const bgG = parseInt(BG_HEX.slice(3,5),16);
  const bgB = parseInt(BG_HEX.slice(5,7),16);

  const genBtn = document.getElementById('bannerGenBtn');
  const cancelBtn = document.getElementById('bannerCancelBtn');
  genBtn.disabled = true;
  cancelBtn.style.display = '';

  // --- 1. Load & decode every character image ---
  setBannerStatus(`Loading images… 0 / ${chars.length}`);
  await new Promise(r => setTimeout(r, 0));

  const slots = []; // { frames:[{canvas,delay}], totalDuration, w, h }

  for(let ci = 0; ci < chars.length; ci++){
    if(bannerCancelled) break;
    setBannerStatus(`Loading images… ${ci+1} / ${chars.length}`);
    if(ci % 5 === 0) await new Promise(r => setTimeout(r, 0));

    const ch = chars[ci];
    const url = ch.image;
    const isGif = url.toLowerCase().includes('.gif');

    try {
      if(isGif){
        const blobUrl = await fetchImageAsBlob(url);
        if(!blobUrl){ slots.push(await staticSlot(url, STRIP_H, CARD_W)); continue; }
        const buf = await (await fetch(blobUrl)).arrayBuffer();
        URL.revokeObjectURL(blobUrl);
        const parseGIF = window.parseGIF;
        const decompressFrames = window.decompressFrames;
        if(!parseGIF){ slots.push(await staticSlot(url, STRIP_H, CARD_W)); continue; }
        const gifData = parseGIF(buf);
        if(gifData.lsd.width*gifData.lsd.height>4000000||gifData.frames.length>600)throw Error('GIF too large for banner');
        const rawFrames = decompressFrames(gifData, true);
        if(!rawFrames.length){ slots.push(await staticSlot(url, STRIP_H, CARD_W)); continue; }

        // Decode frames into canvases
        const srcW = gifData.lsd.width, srcH = gifData.lsd.height;
        const compCanvas = document.createElement('canvas');
        compCanvas.width = srcW; compCanvas.height = srcH;
        const compCtx = compCanvas.getContext('2d');
        const frames = [];
        let totalDuration = 0;

        let previous=null,restore=null;
        for(const rf of rawFrames){
          const fc = document.createElement('canvas');
          fc.width = rf.dims.width; fc.height = rf.dims.height;
          fc.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rf.patch), rf.dims.width, rf.dims.height), 0, 0);
          if(previous?.disposalType===2)compCtx.clearRect(previous.dims.left,previous.dims.top,previous.dims.width,previous.dims.height);
          if(previous?.disposalType===3&&restore)compCtx.putImageData(restore,0,0);
          restore=rf.disposalType===3?compCtx.getImageData(0,0,srcW,srcH):null;
          compCtx.drawImage(fc, rf.dims.left, rf.dims.top);
          previous=rf;

          // Scale to strip height
          const scale = STRIP_H / srcH;
          const dw = Math.round(srcW * scale);
          const out = document.createElement('canvas');
          out.width = dw; out.height = STRIP_H;
          out.getContext('2d').drawImage(compCanvas, 0, 0, dw, STRIP_H);

          const delay = rf.delay || 100; // gifuct returns milliseconds
          frames.push({ canvas: out, delay });
          totalDuration += delay;
        }
        slots.push({ frames, totalDuration, w: frames[0].canvas.width, h: STRIP_H });
      } else {
        slots.push(await staticSlot(url, STRIP_H, CARD_W));
      }
    } catch(e){
      // Skip broken images
      console.warn('Banner: skipped', url, e);
    }
  }

  if(bannerCancelled || !slots.length){
    setBannerStatus(bannerCancelled ? 'Cancelled.' : 'No images could be loaded.');
    genBtn.disabled = false; cancelBtn.style.display = 'none';
    return;
  }

  setBannerStatus(`Loaded ${slots.length} characters. Compositing banner…`);
  await new Promise(r => setTimeout(r, 0));

  // --- 2. Calculate total scroll distance ---
  // All slots laid out left to right with GAP between them
  const slotWidths = slots.map(s => Math.min(s.w, CARD_W)); // cap at card width
  const totalContentW = slotWidths.reduce((a,b) => a+b, 0) + GAP * (slots.length - 1);
  // Banner scrolls the full content then loops
  const totalScrollPx = totalContentW + STRIP_W; // scroll until last card exits left

  const totalBannerFrames = Math.ceil(totalScrollPx / SPEED);
  if(totalBannerFrames>2000 || STRIP_H*STRIP_W*totalBannerFrames*4>256*1024*1024){
    setBannerStatus('Banner exceeds the browser memory budget. Increase scroll speed, reduce height or exclude some characters.');
    genBtn.disabled=false;cancelBtn.style.display='none';return;
  }

  // --- 3. Show static preview frame ---
  const prevCanvas = document.getElementById('bannerPreviewCanvas');
  prevCanvas.width = STRIP_W; prevCanvas.height = STRIP_H;
  drawBannerFrame(prevCanvas.getContext('2d'), slots, slotWidths, GAP, 0, STRIP_W, STRIP_H, bgR, bgG, bgB);
  document.getElementById('bannerPreviewWrap').style.display = 'block';

  // --- 4. Encode all banner frames ---
  setBannerStatus(`Encoding… 0 / ${totalBannerFrames} frames`);
  await new Promise(r => setTimeout(r, 0));

  const bufSize = STRIP_W * STRIP_H * totalBannerFrames * 4 + 65536;
  const buf = new Uint8Array(Math.min(bufSize, 256 * 1024 * 1024));
  const encoder = new GifWriter(buf, STRIP_W, STRIP_H, { loop: 0 });

  const workCanvas = document.createElement('canvas');
  workCanvas.width = STRIP_W; workCanvas.height = STRIP_H;
  const workCtx = workCanvas.getContext('2d');

  for(let f = 0; f < totalBannerFrames; f++){
    if(bannerCancelled) break;
    if(f % 20 === 0){
      setBannerStatus(`Encoding… ${f} / ${totalBannerFrames} frames`);
      await new Promise(r => setTimeout(r, 0));
    }

    const scrollX = f * SPEED;
    drawBannerFrame(workCtx, slots, slotWidths, GAP, scrollX, STRIP_W, STRIP_H, bgR, bgG, bgB);
    const rgba = workCtx.getImageData(0, 0, STRIP_W, STRIP_H).data;
    const { indexed, palette } = quantiseFrame(rgba, STRIP_W * STRIP_H);
    encoder.addFrame(0, 0, STRIP_W, STRIP_H, indexed, {
      palette,
      delay: Math.round(FRAME_MS / 10),
      disposal: 1,
    });
  }

  if(bannerCancelled){
    setBannerStatus('Cancelled.');
    genBtn.disabled = false; cancelBtn.style.display = 'none';
    return;
  }

  const bytes = buf.slice(0, encoder.end());
  const blob = new Blob([bytes], { type: 'image/gif' });
  const profileName = getActiveProfile().name || 'collection';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${profileName}_banner.gif`;
  a.click();

  setBannerStatus(`✅ Done — ${totalBannerFrames} frames, ${(bytes.length/1024/1024).toFixed(1)} MB`);
  showToast('Downloaded banner GIF!');
  genBtn.disabled = false;
  cancelBtn.style.display = 'none';
}

// Draw one banner frame at a given scroll offset
function drawBannerFrame(ctx, slots, slotWidths, gap, scrollX, stripW, stripH, bgR, bgG, bgB){
  // Fill background
  ctx.fillStyle = `rgb(${bgR},${bgG},${bgB})`;
  ctx.fillRect(0, 0, stripW, stripH);

  // Find which time each slot's GIF animation is at based on scroll position
  // Use scrollX as a proxy for time: scrollX ms ≈ time elapsed
  let x = -scrollX;
  for(let si = 0; si < slots.length; si++){
    const slot = slots[si];
    const sw = slotWidths[si];
    // Only draw if visible
    if(x + sw > 0 && x < stripW){
      // Pick frame based on scroll position as clock
      const timeMs = scrollX * 16; // ~60fps feel
      let frame;
      if(slot.frames.length === 1){
        frame = slot.frames[0];
      } else {
        const t = timeMs % slot.totalDuration;
        let acc = 0;
        frame = slot.frames[slot.frames.length - 1];
        for(const fr of slot.frames){
          acc += fr.delay;
          if(t < acc){ frame = fr; break; }
        }
      }
      // Draw the frame canvas cropped/centred to card width
      const src = frame.canvas;
      const srcW = src.width;
      // Centre-crop if source is wider than card width
      const drawW = Math.min(srcW, sw);
      const srcX = Math.max(0, (srcW - sw) / 2);
      ctx.drawImage(src, srcX, 0, drawW, stripH, x, 0, drawW, stripH);
    }
    x += sw + gap;
    if(x > stripW) break;
  }
}

// Load a static image as a single-frame slot
async function staticSlot(url, stripH, cardW){
  return new Promise(resolve => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const finish = () => {
      const scale = stripH / (img.naturalHeight || stripH);
      const dw = Math.round((img.naturalWidth || cardW) * scale);
      const c = document.createElement('canvas');
      c.width = dw; c.height = stripH;
      c.getContext('2d').drawImage(img, 0, 0, dw, stripH);
      resolve({ frames:[{ canvas:c, delay:100 }], totalDuration:100, w:dw, h:stripH });
    };
    img.onload = finish;
    img.onerror = () => {
      // Try proxy
      const img2 = new Image();
      img2.crossOrigin = 'anonymous';
      img2.onload = () => { img.src = img2.src; };
      img2.onerror = () => {
        // Blank placeholder
        const c = document.createElement('canvas');
        c.width = cardW; c.height = stripH;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#1a1a24';
        ctx.fillRect(0,0,cardW,stripH);
        resolve({ frames:[{ canvas:c, delay:100 }], totalDuration:100, w:cardW, h:stripH });
      };
      img2.src = `http://localhost:8000/${url}`;
    };
    img.src = url;
  });
}

async function snapshotGrid(which){
  const btn = document.querySelector(`button[onclick="snapshotGrid('${which}')"]`);
  const origText = btn.textContent;
  btn.textContent = 'Rendering...';
  btn.disabled = true;

  try{
    // Make sure the right tab is visible for capture
    const targetId = which === 'sorter' ? 'sorterGrid' : 'seriesGrid';
    const el = document.getElementById(targetId);

    // Temporarily switch to the target tab so html2canvas can see it
    const wasActive = document.getElementById(which === 'sorter' ? 'page-sorter' : 'page-noter').classList.contains('active');
    if(!wasActive){
      document.querySelectorAll('.page').forEach(p => p.style.display = 'none');
      document.getElementById(which === 'sorter' ? 'page-sorter' : 'page-noter').style.display = 'block';
    }

    const profileName = getData().name || 'collection';
    const filename = `${profileName}_${which}_${new Date().toISOString().slice(0,10)}.png`;

    const canvas = await html2canvas(el, {
      backgroundColor: '#0a0a0f',
      useCORS: true,
      allowTaint: false,
      scale: 1,
      logging: false,
      scrollX: 0,
      scrollY: 0,
      windowWidth: el.scrollWidth,
      windowHeight: el.scrollHeight,
      width: el.scrollWidth,
      height: el.scrollHeight,
    });

    // Restore display if we switched tabs
    if(!wasActive){
      document.querySelectorAll('.page').forEach(p => p.style.display = '');
      document.getElementById(which === 'sorter' ? 'page-sorter' : 'page-noter').style.display = 'none';
    }

    const link = document.createElement('a');
    link.download = filename;
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast(`Saved ${filename}`);
  } catch(e){
    showToast('Snapshot failed: ' + e.message, true);
    console.error(e);
  }

  btn.textContent = origText;
  btn.disabled = false;
}


