/* =========================================================================
   SHARED PARSER  ($mmasi- / $mmsaty+ri-c+x+ko output)
   Produces the single character array used by both Sorter and Noter tabs.
   ========================================================================= */

function parseMudaeInput(input){
  const characters = [];
  const lines = input.split('\n');
  let currentSeries = null;
  let order = 0;

  for(let i = 0; i < lines.length; i++){
    let line = lines[i].trim();
    if(!line) continue;

    const seriesMatch = line.match(/^(.+?)\s*-\s*(\d+)\/(\d+)$/);
    if(seriesMatch){
      currentSeries = seriesMatch[1].trim();
      continue;
    }

    const charMatch = line.match(/^(.+?)\s+-\s+(https?:\/\/.+)$/);
    if(!charMatch) continue;

    // flat format ($mmsty+i-c+x+ko) has no series headers — use a placeholder
    if(!currentSeries) currentSeries = 'Uncategorized';

    let fullInfo = charMatch[1].trim();
    const imageUrl = charMatch[2].trim();

    let owner = '';
    const ownerMatch = fullInfo.match(/💞\s*=>\s+(\S+)/);
    if(ownerMatch){
      owner = ownerMatch[1].trim();
      fullInfo = fullInfo.replace(/💞\s*=>\s+\S+\s*/, '');
    }

    fullInfo = fullInfo.replace(/\(\s*\$(?:toggle(?:western|irl)|serverdisable)\s*\)\s*·?\s*/g, '');

    // strip :silverkey:, :bronzekey:, :goldkey: tokens (from flat $mmsty format)
    fullInfo = fullInfo.replace(/:\w+key:\s*/g, '');

    // handle "🚫  $wa  DISABLED" / "🚫  $ha  DISABLED" inline patterns
    const disabledInline = fullInfo.includes('🚫');
    if(disabledInline){
      fullInfo = fullInfo.replace(/🚫\s*\$\w+\s*DISABLED\s*·?\s*/g, '').trim();
    }

    let kakera = '', keys = '', color = '', note = '', cleanName = '', isDisabled = false, globalRank = '';
    if(disabledInline) isDisabled = true;

    const globalRankMatch = fullInfo.match(/^#([\d,]+)\s+-\s+/);
    if(globalRankMatch){
      globalRank = globalRankMatch[1].replace(/,/g, '');
      fullInfo = fullInfo.substring(globalRankMatch[0].length).trim();
    }

    const kakeraMatch = fullInfo.match(/([\d,]+)\s*ka\s*$/);
    if(kakeraMatch){
      kakera = kakeraMatch[1].replace(/,/g, '');
      fullInfo = fullInfo.substring(0, kakeraMatch.index).trim();
    }

    let mudaeTags = [];
    const tagsMatch = fullInfo.match(/\(\s*\$[^)]+\s*\)/);
    if(tagsMatch){
      const tagsString = tagsMatch[0];
      const rawTags = tagsString.match(/\$([a-zA-Z]{2})/g);
      if(rawTags) mudaeTags = rawTags.map(tag => tag.substring(1));
      fullInfo = fullInfo.replace(tagsString, '').trim().replace(/·\s*·/g, '·').trim();
    }

    let namePart = fullInfo;
    let metaPart = '';
    const metaSeparatorIndex = fullInfo.lastIndexOf('·');
    if(metaSeparatorIndex !== -1){
      namePart = fullInfo.substring(0, metaSeparatorIndex).trim();
      metaPart = fullInfo.substring(metaSeparatorIndex + 1).trim();
    }

    if(metaPart){
      const colorMatch = metaPart.match(/\(#([0-9a-fA-F]{6})\)/);
      if(colorMatch) color = '#' + colorMatch[1];
      const keysMatch = metaPart.match(/\((\d+)\)/);
      if(keysMatch) keys = keysMatch[1];
    }

    if(namePart.includes('🚫')){
      isDisabled = true;
      namePart = namePart.replace(/🚫/g, '').trim();
    }

    const pipeIndex = namePart.indexOf('|');
    if(pipeIndex !== -1){
      cleanName = namePart.substring(0, pipeIndex).trim();
      note = namePart.substring(pipeIndex + 1).trim();
    } else {
      cleanName = namePart;
    }

    characters.push({
      id: cryptoId(),
      name: cleanName,
      note: note,
      image: imageUrl,
      series: currentSeries,
      kakera: kakera,
      keys: keys,
      color: color,
      owner: owner,
      rank: 0,
      globalRank: globalRank,
      mudaeTags: mudaeTags,
      isDisabled: isDisabled,
      excluded: false,
      sortOrder: order++
    });
  }

  return characters;
}

var loadFromMudaeInput; // implemented by workspace controller


