function switchTab(name){
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === name));
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === 'page-' + name));
  if(name === 'commands') initCommandsTab();
  if(name === 'ocsolver') initOcSolver();
}

/* ==================== MUDAE COMMAND DATABASE ==================== */
const MUDAE_COMMANDS = [
  // -------- Rolling --------
  { cat:"Rolling", cmd:"$tuto", desc:"Show the Mudae tutorial." },
  { cat:"Rolling", cmd:"$waifu", desc:"Roll a random waifu." },
  { cat:"Rolling", cmd:"$husbando", desc:"Roll a random husbando." },
  { cat:"Rolling", cmd:"$m", desc:"Roll a random waifu or husbando." },
  { cat:"Rolling", cmd:"$wg / $wa", desc:"Roll game-only (g) or animanga-only (a) characters." },
  { cat:"Rolling", cmd:"$search", desc:"Search for a command by name." },

  // -------- Collection --------
  { cat:"Collection", cmd:"$mm", desc:"View your character collection. Combine with flags (see Flags Reference) to filter/sort." },
  { cat:"Collection", cmd:"$trade", desc:"Exchange characters with the mentioned player." },
  { cat:"Collection", cmd:"$give", desc:"Gift the mentioned player a character (limited).", tag:"limited" },
  { cat:"Collection", cmd:"$fm", desc:"Change your favorite character." },
  { cat:"Collection", cmd:"$sm", desc:"Sort your characters." },
  { cat:"Collection", cmd:"$divorce", desc:"Release a character from your collection." },
  { cat:"Collection", cmd:"$profile", desc:"Display your server profile." },

  // -------- Search --------
  { cat:"Search", cmd:"$im", desc:"Search for a specific character. Example: $im Rem" },
  { cat:"Search", cmd:"$ima", desc:"Search for a series." },
  { cat:"Search", cmd:"$left", desc:"Show number of characters left for your server." },
  { cat:"Search", cmd:"$fn", desc:"Find notes in your collection from the $note command." },
  { cat:"Search", cmd:"$fnall", desc:"Find notes in all collections of the server." },
  { cat:"Search", cmd:"$top", desc:"Top 1,000 characters by claims." },
  { cat:"Search", cmd:"$topl", desc:"Top 1,000 characters by likes." },
  { cat:"Search", cmd:"$topml", desc:"Top 1,000 series by likes." },
  { cat:"Search", cmd:"$topserv", desc:"Server character ranking." },
  { cat:"Search", cmd:"$tag", desc:"Search characters by tags." },
  { cat:"Search", cmd:"$pictag", desc:"Search images by pictags." },
  { cat:"Search", cmd:"$match", desc:"Search for images matching each other." },

  // -------- Customization --------
  { cat:"Customization", cmd:"$note", desc:"Add a message next to a character in your collection." },
  { cat:"Customization", cmd:"$changeimg", desc:"Change the main image of a character." },
  { cat:"Customization", cmd:"$addimg", desc:"Add a custom image for an existing character.", tag:"moderator" },
  { cat:"Customization", cmd:"$randomimg", desc:"Randomize images during rolls, or disable gifs/custom images." },
  { cat:"Customization", cmd:"$displayimg", desc:"Prioritize or disable images depending on their pictags." },
  { cat:"Customization", cmd:"$rollsleft", desc:"Change where the '2 rolls left' message is displayed." },
  { cat:"Customization", cmd:"$alist", desc:"See available aliases for a character." },
  { cat:"Customization", cmd:"$alias", desc:"Swap the main name for an available alias." },
  { cat:"Customization", cmd:"$alias2", desc:"Change the secondary alias to anything you want." },
  { cat:"Customization", cmd:"$noteimg", desc:"Add a message for an image." },
  { cat:"Customization", cmd:"$arrangeim", desc:"Change the display layout of $im commands." },
  { cat:"Customization", cmd:"$addcustom", desc:"Add a custom character for your server.", tag:"moderator" },
  { cat:"Customization", cmd:"$like", desc:"Add a character to your likelist (or a series with $likem)." },
  { cat:"Customization", cmd:"$likelist", desc:"Your list of favorite characters (or favorite series with $ml)." },
  { cat:"Customization", cmd:"$renameclaim", desc:"Change your claim message. See also $renamedivorce." },
  { cat:"Customization", cmd:"$rh", desc:"Change the title of your collection." },
  { cat:"Customization", cmd:"$renamelikelist", desc:"Change the title of your likelist." },
  { cat:"Customization", cmd:"$profilebadge", desc:"Choose the badges displayed on your profile." },
  { cat:"Customization", cmd:"$profilearrange", desc:"Arrange or hide your profile categories." },
  { cat:"Customization", cmd:"$badge", desc:"View your list of badges." },
  { cat:"Customization", cmd:"$toggleletters", desc:"Add a letter next to kakera/spheres buttons to make them more recognizable." },
  { cat:"Customization", cmd:"$claimreact", desc:"Customize the rolls' claim emojis.", tag:"moderator" },
  { cat:"Customization", cmd:"$kakerabutton", desc:"Customize the kakera rolls emojis. Or $spherebutton.", tag:"admin" },

  // -------- Utility --------
  { cat:"Utility", cmd:"$mu", desc:"Time left before your next claim." },
  { cat:"Utility", cmd:"$rollsup", desc:"Rolls left before the next reset." },
  { cat:"Utility", cmd:"$timersup", desc:"Merge timers in one message (mu, ru, du, ku, rtu, dku, bku)." },
  { cat:"Utility", cmd:"$tuarrange", desc:"Customize the info displayed with $timersup." },
  { cat:"Utility", cmd:"$numberseparator", desc:"Change how big numbers are displayed." },
  { cat:"Utility", cmd:"$togglemovepage", desc:"Prevent other users from moving the pages of your commands." },
  { cat:"Utility", cmd:"$wish", desc:"Add a character to your wishlist (mentions you when it's rolled). Spawn rate same as any character, boostable with kakera ($k/$kt). Separate multiple names with $. Not affected by your $disablelist." },
  { cat:"Utility", cmd:"$wishlist", desc:"Your list of wishes. Or $wlt for details, plus most $mm-style flags." },
  { cat:"Utility", cmd:"$wishremove", desc:"Remove one or more characters from your wishlist (names separated by $). Alias $wr." },
  { cat:"Utility", cmd:"$wishremoveall", desc:"Remove your ENTIRE wishlist (asks for 'confirm' after). Alias $wra." },
  { cat:"Utility", cmd:"$wishi", desc:"Insert/move characters to a specific spot in your wishlist. Syntax: $wishi <position> $ <characters>, or $wishi <reference character> $ <characters to put after>." },
  { cat:"Utility", cmd:"$wishdm", desc:"Change ping options for when a wished character spawns (DM vs public ping, privacy)." },
  { cat:"Utility", cmd:"$wishpurge", desc:"Remove doubles and already-claimed characters from your wishlist. Use $wpx to purge while keeping wishes claimed by yourself." },
  { cat:"Utility", cmd:"$wishd", desc:"Same as $wish, but instantly deletes your message after." },
  { cat:"Utility", cmd:"$wish=", desc:"Same as $wish, but sorts your whole wishlist alphabetically." },
  { cat:"Utility", cmd:"$wishl", desc:"Same as $wish, but locks the wish (not affected by $wp / $wpx)." },
  { cat:"Utility", cmd:"$wishk", desc:"Same as $wish, but wishing for more kakera: +220 kakera instead of +200 with Silver IV bonus; mentions/DM disabled on spawn; doesn't count toward wishprotect. Combinable with other wish options, e.g. $wishidlk." },
  { cat:"Utility", cmd:"$sw / $starwish", desc:"Star a character on your wishlist — always shows their image on $mm/$pr, and starwish spawns can be boosted with $kt/$tuto. Use $sw none to clear." },
  { cat:"Utility", cmd:"$swr", desc:"Remove the star from a character (stays in your regular wishlist — use $wishremove to drop it entirely). Alias for removing a starwish." },
  { cat:"Utility", cmd:"$disable", desc:"Disable series or tags from YOUR rolls." },
  { cat:"Utility", cmd:"$antidisable", desc:"Prevent deactivation of the series from your rolls." },
  { cat:"Utility", cmd:"$wishseries", desc:"Get mentioned for each character of a series.", tag:"player premium" },
  { cat:"Utility", cmd:"$preset", desc:"Backup your lists." },
  { cat:"Utility", cmd:"$selfreset", desc:"List of personal full-reset commands." },
  { cat:"Utility", cmd:"$bonus", desc:"Your list of unlocked bonuses." },
  { cat:"Utility", cmd:"$overview", desc:"Your list of player settings." },
  { cat:"Utility", cmd:"$togglewestern", desc:"Disable/enable western series from your animanga rolls." },
  { cat:"Utility", cmd:"$toggleirl", desc:"Disable/enable series with IRL people for your rolls." },
  { cat:"Utility", cmd:"$setfooter", desc:"Display name/series under the image during your rolls." },
  { cat:"Utility", cmd:"$imglink", desc:"Display image links during your rolls." },
  { cat:"Utility", cmd:"$hideinfodisable", desc:"Hide the emoji indicating a character is disabled (for $im / $mmi)." },
  { cat:"Utility", cmd:"$personalrare", desc:"Change the spawn rarity of owned characters." },
  { cat:"Utility", cmd:"$tip", desc:"Display a tip." },
  { cat:"Utility", cmd:"$rolls", desc:"Vote for Mudae and get a rolls reset ($vote to check)." },
  { cat:"Utility", cmd:"$daily", desc:"Obtain a rolls reset every 20 hours." },
  { cat:"Utility", cmd:"$haremcopy", desc:"Copy your collection on another server, under conditions.", tag:"player premium 2" },
  { cat:"Utility", cmd:"$kakeracopy", desc:"Copy your kakera/kakeraloots/badges on another server, under conditions.", tag:"player premium 2" },
  { cat:"Utility", cmd:"$limroul", desc:"Disable the less popular characters.", tag:"mode 2" },

  // -------- General Utility / Embeds --------
  { cat:"General", cmd:"$lang", desc:"Change language (en, fr, pt-br or es)." },
  { cat:"General", cmd:"$channelhelp", desc:"Display the help menu on the channel." },
  { cat:"General", cmd:"$join", desc:"Link to join Mudae's own server for more info." },
  { cat:"General", cmd:"$invite", desc:"Link to invite Mudae to another server." },
  { cat:"General", cmd:"$wiki", desc:"Wikipedia search." },
  { cat:"General", cmd:"$def <word>", desc:"Definition search." },
  { cat:"General", cmd:"$prefix", desc:"Change the prefix that invokes Mudae." },
  { cat:"General", cmd:"$vote", desc:"Help Mudae and get a free rolls reset." },
  { cat:"General", cmd:"$premium", desc:"Support Mudae and unlock special advantages." },
  { cat:"General", cmd:"$myid", desc:"Get your user/server full Discord ID." },
  { cat:"General", cmd:"$date", desc:"My only weakness, time passing." },
  { cat:"General", cmd:"$star / $lol / $lmfao / $omg / $pervert / $takaché / $takawai / $nanachi / $secret", desc:"Embed reaction commands. $star can target @User." },
  { cat:"General", cmd:"$avatar <user>", desc:"Show a user's avatar." },
  { cat:"General", cmd:"$embedtxt <text>", desc:"Embed custom text." },

  // -------- Kakera / Spheres / Keys --------
  { cat:"Kakera", cmd:"$kakera", desc:"Get kakera badges to unlock bonuses." },
  { cat:"Kakera", cmd:"$kakerareward", desc:"Kakera badges detailed rewards." },
  { cat:"Kakera", cmd:"$kakeratower", desc:"Build towers with kakera for more rewards." },
  { cat:"Kakera", cmd:"$infokl", desc:"Earn even more rewards with kakera lootboxes." },
  { cat:"Kakera", cmd:"$kakeraup", desc:"Time left before you can react again to a kakera." },
  { cat:"Kakera", cmd:"$dailykakera", desc:"Earn a daily amount of kakera." },
  { cat:"Kakera", cmd:"$topservk", desc:"Kakera server ladder." },
  { cat:"Kakera", cmd:"$givekakera", desc:"Give kakera to someone." },
  { cat:"Kakera", cmd:"$kakeradm", desc:"Whether you should be notified for Silver IV/Bronze III/Emerald IV bonuses." },
  { cat:"Kakera", cmd:"$mk", desc:"Force spawn a kakera.", tag:"premium" },
  { cat:"Kakera", cmd:"$togglekakera", desc:"Enable/disable the different ways of collecting kakera.", tag:"admin" },
  { cat:"Kakera", cmd:"$togglekakerarolls", desc:"Display or not the kakera value during rolls.", tag:"admin" },
  { cat:"Kakera", cmd:"$badgevalue", desc:"Change the base value of some kakera badges.", tag:"admin" },
  { cat:"Kakera", cmd:"$setkakerabonus", desc:"Boost the kakera earned for everyone.", tag:"admin + premium 3" },
  { cat:"Kakera", cmd:"$cleankakera", desc:"List of kakera reset commands.", tag:"admin" },
  { cat:"Kakera", cmd:"$givescrap", desc:"Give kakera scraps to any user.", tag:"admin" },
  { cat:"Kakera", cmd:"$infosphere", desc:"More info about Ourospheres — collect spheres and upgrade your characters." },
  { cat:"Kakera", cmd:"$infokeys", desc:"More info about Keys — roll owned characters to unlock $embedcolor, extra kakera earnings and soulmate list." },

  // -------- Waifu Arena --------
  { cat:"Waifu Arena", cmd:"$skills", desc:"Invest skill points in a character you own." },
  { cat:"Waifu Arena", cmd:"$arena", desc:"Start the game (handled by the bot Mudae GM)." },
  { cat:"Waifu Arena", cmd:"$mmf", desc:"Your characters ready for the fight (collection option)." },
  { cat:"Waifu Arena", cmd:"$imf", desc:"See one character ready for the fight." },
  { cat:"Waifu Arena", cmd:"$ds", desc:"Add a customized sentence when the character is out." },
  { cat:"Waifu Arena", cmd:"$vs", desc:"Add a customized sentence when the character wins." },
  { cat:"Waifu Arena", cmd:"$favarena", desc:"Define your favorite choice for the waifu arena." },
  { cat:"Waifu Arena", cmd:"$skillsgm / $vsgm / $dsgm / $favarenagm", desc:"Equivalent commands usable directly with Mudae GM." },

  // -------- Moderation --------
  { cat:"Moderation", cmd:"$forcedivorce", desc:"Release a character.", tag:"admin" },
  { cat:"Moderation", cmd:"$cleanuser", desc:"Reset collection and wishes from a user.", tag:"admin" },
  { cat:"Moderation", cmd:"$userdivorce", desc:"Reset the collection of the character's owner." },
  { cat:"Moderation", cmd:"$thanos", desc:"Randomly divorce half of a user's collection.", tag:"admin" },
  { cat:"Moderation", cmd:"$thanosall", desc:"Divorce half of the collection of each player in the server.", tag:"admin" },
  { cat:"Moderation", cmd:"$bitesthedust", desc:"Reset all collections of the server.", tag:"server owner" },
  { cat:"Moderation", cmd:"$clearnotes", desc:"Clear the notes of a user.", tag:"admin" },
  { cat:"Moderation", cmd:"$clearwishes", desc:"Reset the wishes of a user.", tag:"admin" },
  { cat:"Moderation", cmd:"$resetalias2", desc:"Reset all $alias2 for a user's characters OR unclaimed characters. Or $resetalias / $resetimg for $alias / $changeimg.", tag:"admin" },
  { cat:"Moderation", cmd:"$fullreset", desc:"List of full reset commands (aliases, images, wishes, disablelists, embedcolors, keys...).", tag:"admin" },
  { cat:"Moderation", cmd:"$leftusers", desc:"List of players who left the server with characters/wishes/kakera." },
  { cat:"Moderation", cmd:"$restorelist", desc:"List of divorced characters by moderation commands." },
  { cat:"Moderation", cmd:"$restore", desc:"Restore a character from the restorelist.", tag:"admin" },
  { cat:"Moderation", cmd:"$channeldeny", desc:"Disable some commands in the current channel.", tag:"admin" },
  { cat:"Moderation", cmd:"$channelrestrict", desc:"Restrict some commands so they can only be used in the current channel.", tag:"admin" },
  { cat:"Moderation", cmd:"$setchannel", desc:"Archaic version of $channeldeny.", tag:"admin" },
  { cat:"Moderation", cmd:"$restrict", desc:"Restrict some commands to a Discord role so only that role can use them.", tag:"owner" },
  { cat:"Moderation", cmd:"$deny", desc:"Deny some commands for a Discord role.", tag:"owner" },
  { cat:"Moderation", cmd:"$setpermission", desc:"More specific permissions, such as allowing users to use $kakerarefund for themselves only.", tag:"admin" },
  { cat:"Moderation", cmd:"$togglesilent", desc:"Change how the bot answers to disabled commands.", tag:"owner" },
  { cat:"Moderation", cmd:"$givecustom", desc:"Give an unclaimed custom character.", tag:"admin" },

  // -------- Server Options --------
  { cat:"Server Options", cmd:"$settings", desc:"List of the server settings." },
  { cat:"Server Options", cmd:"$setrare", desc:"Change the spawn rarity of owned characters.", tag:"admin" },
  { cat:"Server Options", cmd:"$settimer", desc:"Change the number of seconds during which you can claim a character.", tag:"admin" },
  { cat:"Server Options", cmd:"$setrolls", desc:"Decrease or increase the number of rolls for the whole server.", tag:"admin" },
  { cat:"Server Options", cmd:"$setclaim", desc:"Change the claim interval (up to one per hour). Non-premium can use it to increase the interval.", tag:"admin + premium 1/2" },
  { cat:"Server Options", cmd:"$shifthour", desc:"Shift the exact hour of the claim reset.", tag:"admin" },
  { cat:"Server Options", cmd:"$setinterval", desc:"Change the exact minute of the claim/rolls reset.", tag:"admin + premium 2" },
  { cat:"Server Options", cmd:"$haremlimit", desc:"Change the maximum number of characters per user.", tag:"admin" },
  { cat:"Server Options", cmd:"$togglebutton", desc:"Change the automatic addition of buttons under the rolls.", tag:"admin" },
  { cat:"Server Options", cmd:"$channelinstance", desc:"Create a new instance (server) in the channel.", tag:"admin" },
  { cat:"Server Options", cmd:"$gamemode", desc:"Change the server game mode.", tag:"admin" },
  { cat:"Server Options", cmd:"$servlimroul", desc:"Disable the less popular characters server-wide.", tag:"mode 2, admin" },
  { cat:"Server Options", cmd:"$toggleclaimrolls", desc:"Display or not claim ranks during rolls.", tag:"admin" },
  { cat:"Server Options", cmd:"$togglelikerolls", desc:"Display or not like ranks during rolls.", tag:"admin" },
  { cat:"Server Options", cmd:"$togglekakerarolls", desc:"Display or not the kakera value during rolls.", tag:"admin" },
  { cat:"Server Options", cmd:"$togglensfw", desc:"Toggle NSFW series.", tag:"admin" },
  { cat:"Server Options", cmd:"$toggledisturbing", desc:"Toggle series containing horror images.", tag:"admin" },
  { cat:"Server Options", cmd:"$toggleclaimrank", desc:"Toggle character ranking by number of claims.", tag:"admin" },
  { cat:"Server Options", cmd:"$togglelikerank", desc:"Toggle character ranking by number of likes.", tag:"admin" },
  { cat:"Server Options", cmd:"$serverdisable", desc:"Rolls-disable up to 1,000 characters for the whole server.", tag:"admin" },
  { cat:"Server Options", cmd:"$togglesnipe", desc:"Change the possibility to claim on other players' rolls.", tag:"admin" },
  { cat:"Server Options", cmd:"$togglekakerasnipe", desc:"Same as $togglesnipe, but for kakera.", tag:"admin" },
];

const MUDAE_FLAGS_REFERENCE = `Add letters to some commands ($mm, $im, etc.) to display different details. Flags are combinable.
Example: $mmwr only displays your waifus (flag w) and how they are ranked (flag r)

w (waifu), h (husbando), wh (both genders), w= (waifu without both genders), h= (husbando without both genders)
g (game), g- (animanga), gg- (both), g= (game only), g-= (animanga only)
a (series list), a+ (series names), b (series bundles), p (character search if you type some text), s (DM)
r (claim ranks), r- (claim ranks not sorted), l (like ranks), l- (like ranks not sorted)
k (kakera value), k- (kakera sorted... base value), y (keys only), y= (keys sorted), y+ (with full collection), y- (without keys), y! / y!= / y!+ / y!- (soulkeys variants)
c (embedcolored), c+ (with full collection), c- (without embedcolor)
t (type of rolls), m (main names), d (img/alias details), v (hide details such as notes), n- (not noted), n+ (noted only)
u (unclaimed), o (owner names), o= (owned only), o- (not owned by you), o+ (owned by you)
x (disabled), x+ (with full collection), x- (not disabled)
i (images), == (alphabetical sort)

Available arguments (type a space after the command): <series name>, <page>, <user ID or tag/mention>, $mm serv <server ID>
Example: $mmwr Re:Zero
Slash commands: /mm /wr`;

function initCommandsTab(){
  if(window._cmdTabInit) { renderCommandList(); return; }
  window._cmdTabInit = true;
  const cats = [...new Set(MUDAE_COMMANDS.map(c => c.cat))];
  const sel = document.getElementById('cmdCategoryFilter');
  cats.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c; opt.textContent = c;
    sel.appendChild(opt);
  });
  renderCommandList();
}

function renderCommandList(){
  const q = (document.getElementById('cmdSearchInput').value || '').toLowerCase().trim();
  const catFilter = document.getElementById('cmdCategoryFilter').value;
  const container = document.getElementById('cmdListContainer');

  let results = MUDAE_COMMANDS.filter(c => {
    if(catFilter && c.cat !== catFilter) return false;
    if(!q) return true;
    return c.cmd.toLowerCase().includes(q) || c.desc.toLowerCase().includes(q) || (c.tag||'').toLowerCase().includes(q);
  });

  document.getElementById('cmdResultCount').textContent = `${results.length} command${results.length===1?'':'s'} found`;

  if(!q && !catFilter){
    // show Flags Reference block at top of full listing
    let html = `<div class="cmd-cat-group"><div class="cmd-cat-title">🚩 Flags Reference (for $mm / $im etc.)</div>
      <div style="white-space:pre-wrap; font-family:Consolas,monospace; font-size:0.78em; color:var(--text-dim); background:#1c1c26; border:1px solid var(--border2); border-radius:6px; padding:12px;">${MUDAE_FLAGS_REFERENCE}</div></div>`;
    container.innerHTML = html + buildGroupedCommandsHtml(results);
  } else {
    container.innerHTML = buildGroupedCommandsHtml(results);
  }
}

function buildGroupedCommandsHtml(list){
  const byCat = {};
  list.forEach(c => { (byCat[c.cat] = byCat[c.cat] || []).push(c); });
  let html = '';
  Object.keys(byCat).forEach(cat => {
    html += `<div class="cmd-cat-group"><div class="cmd-cat-title">${cat}</div>`;
    byCat[cat].forEach(c => {
      html += `<div class="cmd-row">
        <button type="button" class="cmd-chip" onclick="copyCmdToClipboard('${c.cmd.split(' ')[0].split('/')[0].replace(/'/g, "\\'")}')" title="Copy command">${escapeHtml(c.cmd)}</button>
        ${c.tag ? `<span class="cmd-tag">${escapeHtml(c.tag)}</span>` : ''}
        <span class="cmd-desc">${escapeHtml(c.desc)}</span>
      </div>`;
    });
    html += `</div>`;
  });
  if(!html) html = `<div style="color:var(--text-faint); font-size:0.9em; padding:20px; text-align:center;">No commands match your search.</div>`;
  return html;
}

var copyCmdToClipboard; // implemented by workspace controller

function escapeHtml(str){
  return String(str).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}

function toggleCollapsible(header){
  header.classList.toggle('expanded');
  const content = header.nextElementSibling;
  content.classList.toggle('expanded');
  content.style.display = content.classList.contains('expanded') ? 'block' : 'none';
  const span = header.querySelector('span');
  span.textContent = header.classList.contains('expanded') ? span.textContent.replace('▶','▼') : span.textContent.replace('▼','▶');
}

var copyText; // implemented by workspace controller

function flashButton(btn){
  const orig = btn.style.background;
  btn.style.background = '#2ecc71';
  setTimeout(()=>{ btn.style.background = orig; }, 200);
}


