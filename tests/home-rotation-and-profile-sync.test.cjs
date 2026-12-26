const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const today = fs.readFileSync(path.join(root, 'ldd-ui-today.js'), 'utf8');
const todayCss = fs.readFileSync(path.join(root, 'ldd-ui-today.css'), 'utf8');
const homeUiCss = fs.readFileSync(path.join(root, 'ldd-ui-home-phonetics.css'), 'utf8');
const discoveryCss = fs.readFileSync(path.join(root, 'ldd-home-discovery-single-card.css'), 'utf8');
const mascot = fs.readFileSync(path.join(root, 'ldd-mascot-oci.js'), 'utf8');
const mascotCss = fs.readFileSync(path.join(root, 'ldd-mascot-oci.css'), 'utf8');
const profile = fs.readFileSync(path.join(root, 'scriptphonetics.js'), 'utf8');
const identitySync = fs.readFileSync(path.join(root, 'ldd-leaderboard-identity-sync.js'), 'utf8');
const homeLoader = fs.readFileSync(path.join(root, 'ldd-ui-home-phonetics.js'), 'utf8');
const upgradeLoader = fs.readFileSync(path.join(root, 'ldd-ui-upgrade.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const shop = fs.readFileSync(path.join(root, 'ldd-shop.js'), 'utf8');
const shopCss = fs.readFileSync(path.join(root, 'ldd-shop.css'), 'utf8');
const styleCss = fs.readFileSync(path.join(root, 'stylephonetics.css'), 'utf8');
const timersCss = fs.readFileSync(path.join(root, 'ldd-ui-timers.css'), 'utf8');
const shopDeleteMigration = fs.readFileSync(path.join(root, 'supabase/migrations/20261215000100_shop_preserve_purchase_ledger_on_catalog_delete.sql'), 'utf8');

test('Home discovery supports two-way swipe and a functional arrow, with no bottom dot navigation', () => {
  assert.match(today, /homeDiscoveryKinds = \['video', 'comic', 'game'\]/);
  assert.match(today, /function bindHomeDiscoverySwipe\(section, list\)/);
  assert.match(today, /addEventListener\('pointermove'/);
  assert.match(today, /addEventListener\('pointerdown'/);
  assert.match(today, /addEventListener\('pointerup'/);
  assert.match(today, /function moveHomeDiscovery\(section, direction, animate\)/);
  assert.match(today, /className = 'ldd-home-discovery-arrow'/);
  assert.match(today, /section\.addEventListener\('click',[\s\S]*?\.ldd-home-discovery-arrow/);
  assert.match(today, /pointerStart\.dragging = true/);
  assert.match(today, /moveHomeDiscovery\(section, 1\)/);
  assert.doesNotMatch(today, /ldd-home-discovery-dots/);
  assert.match(today, /homeTab\.classList\.contains\('active'\)/);
  assert.match(today, /moveHomeDiscovery\(target, 1, !reducedMotion\)/);
  assert.match(todayCss, /\.ldd-home-discovery-arrow:hover[\s\S]*?transform: translateX\(3px\)/);
});

test('The home recommendation carousel keeps actions under copy on desktop and below image plus text on mobile', () => {
  assert.ok(mascot.includes("}, 15000);"));
  assert.ok(mascot.includes("prepareOciPreviewExit(seq)"));
  assert.ok(mascot.includes("details.append(heading,headline,summary,controls)"));
  assert.ok(mascot.includes("previewContent.append(artHost,details)"));
  assert.ok(mascot.includes("wrap.append(previewContent)"));
  assert.ok(!mascot.includes("wrap.append(previewContent,controls)"));
  assert.ok(!mascot.includes("const target=compact.matches?wrap:details"));
  assert.ok(mascot.includes("function ociAnimatedParts()"));
  assert.ok(mascot.includes("return [nodes.artHost, nodes.heading, nodes.mascot, nodes.headline, nodes.summary]"));
  assert.ok(mascotCss.includes(".ldd-oci-preview-copy > .ldd-oci-controls"));
  const desktopWrapCss = mascotCss.slice(mascotCss.lastIndexOf("/* Desktop mascot participates in text flow"));
  assert.match(desktopWrapCss, /\.ldd-oci-preview-copy \{[\s\S]*?display: flow-root !important;[\s\S]*?padding-right: 0 !important;/);
  assert.match(desktopWrapCss, /\.ldd-oci-preview-copy > \.ldd-oci-theme-mascot \{[\s\S]*?position: static !important;[\s\S]*?float: right !important;[\s\S]*?shape-outside: margin-box !important;/);
  assert.match(desktopWrapCss, /margin: 12px 0 0 12px !important/);
  assert.match(desktopWrapCss, /\.ldd-oci-preview-content \{\s*align-items: start !important;/);
  assert.match(desktopWrapCss, /\.ldd-oci-preview-art \{[\s\S]*?align-self: start !important;[\s\S]*?height: 152px !important;[\s\S]*?min-height: 0 !important;/);
  assert.doesNotMatch(mascotCss, /align-items: stretch !important/);
  assert.doesNotMatch(mascotCss, /height: auto !important;\s*min-height: 152px !important/);
  assert.doesNotMatch(mascotCss, /min-height: 198px !important/);
  assert.match(mascot, /mascot\.style\.setProperty\('margin','12px 0 0 12px','important'\)/);
  assert.doesNotMatch(desktopWrapCss, /position: absolute !important/);
  assert.doesNotMatch(desktopWrapCss, /padding-right:\s*34%/);
  assert.match(mascot, /mascot\.style\.setProperty\('position','static','important'\)/);
  assert.match(mascot, /mascot\.style\.setProperty\('float','right','important'\)/);
  assert.match(mascot, /mascot\.style\.setProperty\('shape-outside','margin-box','important'\)/);
  assert.match(mascot, /details\.style\.setProperty\('display','flow-root','important'\)/);
  assert.match(upgradeLoader, /ldd-mascot-oci\.js\?v=20261213-mascot-compact-bottom8/);
  assert.match(desktopWrapCss, /\.ldd-oci-preview-copy > \.ldd-oci-controls \{[\s\S]*?width: calc\(66\.667% - 12px\) !important;/);
  const fadeCss = mascotCss.slice(mascotCss.indexOf("Keep action buttons in the right copy column"));
  assert.ok(fadeCss.includes(".ldd-oci-tip.is-oci-leaving"));
  assert.ok(!fadeCss.includes(".ldd-oci-controls.is-oci-leaving"));
  assert.ok(!fadeCss.includes(".ldd-oci-controls.is-oci-entering"));
  const mobileCss = mascotCss.slice(mascotCss.lastIndexOf("/* Mobile layout: image and text stay on the top row"));
  assert.ok(mobileCss.includes("@media (max-width: 600px)"));
  assert.ok(mobileCss.includes("display: contents !important"));
  assert.match(mascot, /\['position','display','width','padding-right','overflow'\]\.forEach/);
  assert.ok(mobileCss.includes('"art name"'));
  assert.ok(mobileCss.includes('"art headline"'));
  assert.ok(mobileCss.includes('"art summary"'));
  assert.ok(mobileCss.includes('"controls controls"'));
  assert.ok(mobileCss.includes("grid-area: controls !important"));
  assert.ok(mascot.includes("if (document.hidden || !nodes || !nodes.preview) return false"));
  assert.ok(mascot.includes("nodes.preview.matches && nodes.preview.matches(':hover')"));
  assert.ok(mascot.includes("nodes.preview.contains(document.activeElement)"));
});

test('Owl blinking uses an unconditional final animation rule without losing progress-based eye aperture', () => {
  assert.match(todayCss, /--ldd-owl-eye-radius/);
  assert.match(todayCss, /@keyframes lddOwlBlink\s*\{[\s\S]*?7\.5%\s*\{transform:scaleY\(\.04\)\}/s);
  assert.match(todayCss, /#tab-trang-chu \.ldd-study-companion \.ldd-owl-eye-opening\s*\{[^}]*animation: lddOwlBlink 7s ease-in-out infinite !important/s);
});

test('Renaming the profile mirrors the name to diligence_scores and refreshes both leaderboard views', () => {
  assert.match(profile, /sb\.auth\.updateUser\(\{ data: \{ display_name: newName \} \}\)/);
  assert.match(profile, /\.from\('diligence_scores'\)[\s\S]*?\.update\(\{ display_name: newName, updated_at:/);
  assert.match(profile, /\.eq\('user_id', currentUserId\)[\s\S]*?\.select\('user_id'\)/);
  assert.match(profile, /renderDiligenceLeaderboard\(boardEl\)/);
  assert.match(profile, /new CustomEvent\('ldd:today-refresh'\)/);
  assert.match(profile, /ensureDiligenceLeaderboardRealtime\(\)/);
  assert.match(profile, /stopDiligenceLeaderboardRealtime\(\)/);
  assert.match(profile, /sb\s*\.channel\('ldd-diligence-leaderboard-' \+ currentUserId\)/);
  assert.match(profile, /\.on\('postgres_changes', \{[\s\S]*?table: 'diligence_scores'/);
  assert.match(html, /scriptphonetics\.js\?v=/);
  const avatarSyncStart = profile.indexOf(".update({ avatar_url: publicUrl })");
  const avatarSyncEnd = profile.indexOf("applyAccountIdentityToUI()", avatarSyncStart);
  assert.ok(avatarSyncStart >= 0 && avatarSyncEnd > avatarSyncStart);
  assert.match(profile.slice(avatarSyncStart, avatarSyncEnd), /document\.dispatchEvent\(new CustomEvent\('ldd:today-refresh'\)\)/);
  assert.match(today, /addEventListener\('ldd:today-refresh'/);
});

test('Home leaderboard presents all Top 5 learners as normal rows in rank order', () => {
  assert.match(today, /function makeRankEntry\(row, rank, me\)/);
  assert.match(today, /rankRows\.forEach\(function \(row, index\)\s*\{\s*list\.appendChild\(makeRankEntry\(row, index \+ 1, me\)\)/);
  assert.match(today, /const rankRows = Array\.isArray\(rows\) \? rows\.slice\(0, 5\) : \[\]/);
  assert.match(today, /limit: '5'/);
  assert.match(today, /ldd-home-rank-row ldd-home-rank-list-row/);
  assert.doesNotMatch(today, /ldd-home-rank-podium/);
  assert.match(today, /host\._lddRankRows = rankRows/);
  assert.match(today, /applyLeaderboardCosmetics\(host, host\._lddRankRows\)/);
  assert.match(timersCss, /\.ldd-home-rank-list-row\s*\{[^}]*min-height:\s*43px/);
  assert.match(timersCss, /data-rank="1"[\s\S]*?data-rank="2"[\s\S]*?data-rank="3"/);
  assert.doesNotMatch(timersCss, /ldd-home-rank-podium/);
  assert.match(timersCss, /body\.ldd-blue-app-theme-active #tab-trang-chu \.ldd-home-leaderboard/);
  assert.match(upgradeLoader, /ldd-ui-timers\.css\?v=20261215-leaderboard-row-frame1/);
});

test('Home leaderboard shows a default LDD avatar when a learner has no uploaded or equipped avatar', () => {
  const rankStart = today.indexOf('function makeRankEntry(');
  const rankEnd = today.indexOf('function applyLeaderboardCosmetics', rankStart);
  const rankRenderer = today.slice(rankStart, rankEnd);
  assert.ok(rankRenderer.includes("const defaultAvatarUrl = 'assets/shop/avatars/avatar-study.svg'"));
  assert.ok(rankRenderer.includes("img.src = profileAvatarUrl || defaultAvatarUrl"));
  assert.ok(rankRenderer.includes("img.onerror = function ()"));
  assert.ok(rankRenderer.includes("applyLeaderboardCosmetics(host, host._lddRankRows)"));
  assert.match(homeLoader, /ldd-ui-today\.js\?v=[^'"&]+[^'"\s]*&ldd-h=[a-f0-9]{10}/);
  assert.match(upgradeLoader, /ldd-ui-home-phonetics\.js\?v=[^'"&]+[^'"\s]*&ldd-h=[a-f0-9]{10}/);
  assert.match(html, /ldd-ui-upgrade\.js\?v=/);
});

test('Current profile display name and avatar are synchronized to the learner leaderboard row on sign-in', () => {
  assert.ok(upgradeLoader.includes('ldd-leaderboard-identity-sync.js?v=20261214-rank-profile-sync2'));
  assert.ok(identitySync.includes('/auth/v1/user'));
  assert.ok(identitySync.includes('/rest/v1/diligence_scores'));
  assert.ok(identitySync.includes('user_id=eq.'));
  assert.ok(identitySync.includes('excluded=eq.false'));
  assert.ok(identitySync.includes("method: 'PATCH'"));
  assert.ok(identitySync.includes('display_name: displayName'));
  assert.ok(identitySync.includes('avatar_url: avatarUrl'));
  assert.ok(identitySync.includes("window.getComputedStyle(account).display === 'none'"));
  assert.ok(identitySync.includes("new CustomEvent('ldd:today-refresh')"));
  assert.ok(identitySync.includes("document.addEventListener('ldd:leaderboard-score-row-saved'"));
  assert.ok(identitySync.includes('syncedUserId = null;'));
});


test('Profile leaderboard always shows an image avatar and falls back to the LDD default before initials', () => {
  assert.ok(profile.includes("const avatarSource = String(r.avatar_url || '').trim() || 'assets/shop/avatars/avatar-study.svg'"));
  assert.ok(profile.includes("img.dataset.lddFallbackAttempted !== '1'"));
  assert.ok(profile.includes("document.dispatchEvent(new CustomEvent('ldd:leaderboard-score-row-saved'))"));
  assert.ok(html.includes('scriptphonetics.js?v='));
});

test('Khám phá giải trí keeps a balanced thumbnail-to-copy gap at desktop and mobile sizes', () => {
  assert.match(todayCss, /#tab-trang-chu \.ldd-home-discovery-card,[\s\S]*?column-gap: 10px !important/);
  assert.match(todayCss, /@media \(max-width: 670px\)[\s\S]*?\.ldd-home-discovery-card,[\s\S]*?column-gap: 8px !important/);
  assert.match(todayCss, /@container ldd-today \(max-width: 360px\)[\s\S]*?\.ldd-home-discovery-card,[\s\S]*?column-gap: 7px !important/);
  assert.doesNotMatch(todayCss, /column-gap: 4px !important/);
});

test('Updated Home carousel assets are cache-busted through the loader chain', () => {
  assert.match(homeLoader, /ldd-ui-today\.css\?v=20261220-study-week-restore1/);
  assert.match(homeLoader, /ldd-home-discovery-single-card\.css\?v=20261214-discovery-fixed-frame1/);
  assert.match(homeLoader, /ldd-ui-today\.js\?v=[^'"&]+[^'"\s]*&ldd-h=[a-f0-9]{10}/);
  assert.match(upgradeLoader, /ldd-ui-home-phonetics\.js\?v=[^'"&]+[^'"\s]*&ldd-h=[a-f0-9]{10}/);
  assert.match(upgradeLoader, /ldd-mascot-oci\.css\?v=20261213-mascot-compact-bottom8-dk1/);
  assert.match(upgradeLoader, /ldd-mascot-oci\.js\?v=20261213-mascot-compact-bottom8/);
  assert.match(html, /ldd-ui-upgrade\.js\?v=/);
  assert.ok(upgradeLoader.includes('ldd-mascot-oci.js?v=20261213-mascot-compact-bottom8'));
});



test('Study week restores the 19 December streak UI and original flame asset', () => {
  assert.ok(upgradeLoader.includes('ldd-ui-today.css?v=20261220-study-week-restore1'));
  assert.ok(html.includes('streak-fire=20261220-study-week-restore1'));
  assert.ok(homeLoader.includes("ensureStyle('ldd-today-style', 'ldd-ui-today.css?v=20261220-study-week-restore1')"));
  assert.ok(homeLoader.includes("ensureScript('ldd-streak-flame-loader', 'ldd-streak-flame-loader.js?v=20261204-transparent-flame1')"));
  assert.ok(today.includes('<strong class="ldd-study-streak-number"></strong>'));
  assert.ok(today.includes("section.querySelector('.ldd-study-streak-number').textContent = String(days.streakCount || 0);"));
  assert.ok(today.includes("cell.className = day.active ? 'has-activity' : '';"));
  assert.doesNotMatch(today, /renderStreakRoller|mountStudyStreakFlame|ldd-study-streak-badge|class="ldd-study-streak-flame"/);
  assert.match(todayCss, /#tab-trang-chu \.ldd-study-streak-number::after\s*\{[\s\S]*?background-image:var\(--ldd-streak-flame-url, none\)!important;/);
  assert.doesNotMatch(todayCss, /Lucian UX\/UI Prompt #379|ldd-379-digit|ldd-study-streak-badge/);
});


test('Home discovery mobile cards use the current two-child DOM structure without vertical title wrapping', () => {
  assert.match(todayCss, /#tab-trang-chu \.ldd-today-shell \.ldd-home-discovery-card,[\s\S]*?grid-template-columns: minmax\(0, 1fr\) 34px !important/);
  assert.match(todayCss, /#tab-trang-chu \.ldd-today-shell \.ldd-home-discovery-open,[\s\S]*?grid-template-columns: minmax\(76px, 34%\) minmax\(0, 1fr\) !important/);
  assert.match(todayCss, /#tab-trang-chu \.ldd-today-shell \.ldd-home-discovery-arrow,[\s\S]*?max-width: 32px !important/);
  assert.match(todayCss, /#tab-trang-chu \.ldd-today-shell \.ldd-home-discovery-title,[\s\S]*?word-break: normal !important/);
});

test('Home discovery game cards use the same four original R2 PNG thumbnails as the game grid', () => {
  const start = today.indexOf('function homeDiscoveryGameItems()');
  const end = today.indexOf('async function loadHomeDiscoveryPools()', start);
  const source = today.slice(start, end);
  assert.ok(source.includes("'loto-folder-card': 'https://r2test.lddenglish.page/L%C3%B4%20t%C3%B4.png'"));
  assert.ok(source.includes("'shooter-folder-card': 'https://r2test.lddenglish.page/B%E1%BA%AFn%20t%E1%BB%AB.png'"));
  assert.ok(source.includes("'vocab-race-folder-card': 'https://r2test.lddenglish.page/%C4%90ua%20xe.png'"));
  assert.ok(source.includes("'ldd-cloud-card': 'https://r2test.lddenglish.page/%C4%90%C3%A1m%20m%C3%A2y.png'"));
  assert.match(source, /thumbnail: thumbnails\[node\.id\] \|\| ''/);
});

test('Home discovery renders one visible card per category and advances one recommendation at a time', () => {
  assert.match(today, /function homeDiscoverySelectedItems\(kind\)/);
  assert.match(today, /return \[list\[offset\]\]/);
  assert.match(today, /card\.classList\.add\('is-visible'\)/);
  assert.doesNotMatch(today, /ldd-home-discovery-stack/);
  assert.doesNotMatch(today, /list\[\(offset \+ 1\) % list\.length\]/);
  assert.match(today, /if \(currentPool\.length > 1\)[\s\S]*?\+ 1\) % currentPool\.length/);
  assert.match(today, /function makeHomeDiscoveryArrow\(\)/);
  assert.match(today, /slide\.append\(makeHomeDiscoveryCard\(kind, homeDiscoveryLabels\[kind\], selected\), makeHomeDiscoveryArrow\(\)\)/);
  assert.match(discoveryCss, /\.ldd-home-discovery-slide[\s\S]*?grid-template-rows:\s*minmax\(0,\s*1fr\)/);
  assert.doesNotMatch(discoveryCss, /grid-template-rows:repeat\(2/);
});

test('Home discovery keeps film thumbnails landscape from first render and fills the thumbnail frame', () => {
  assert.match(today, /const isLandscapeCard = kind === 'video'/);
  assert.match(today, /open\.classList\.add\(isLandscapeCard \? 'is-landscape' : 'is-portrait'\)/);
  assert.match(today, /kind === 'video' \|\| image\.naturalWidth > image\.naturalHeight/);
  assert.match(today, /image\.naturalWidth > image\.naturalHeight/);
  assert.match(today, /open\.classList\.toggle\('is-landscape', landscape\)/);
  assert.match(discoveryCss, /\.ldd-home-discovery-open\.is-landscape[\s\S]*?grid-template-columns: minmax\(0, 1fr\) !important/);
  assert.match(discoveryCss, /object-fit: cover !important/);
  assert.match(discoveryCss, /\.ldd-home-discovery-card\.is-landscape[\s\S]*?min-height: 184px !important/);
});

test('Landscape discovery copy is centered inline after the image orientation is detected', () => {
  assert.match(today, /alignLandscapeCopy = function\s*\(naturalWidth, naturalHeight\)/);
  assert.match(today, /copy\.style\.setProperty\('text-align', 'center', 'important'\)/);
  assert.match(today, /node\.style\.setProperty\('text-align', 'center', 'important'\)/);
  assert.match(today, /if \(landscape\) alignLandscapeCopy\(image\.naturalWidth, image\.naturalHeight\)/);
  assert.match(today, /alignLandscapeCopy = function\s*\(naturalWidth, naturalHeight\)/);
});

test('Home discovery card uses its full width without a phantom arrow column', () => {
  assert.match(discoveryCss, /\.ldd-today-shell \.ldd-home-discovery-card,[\s\S]*?display: block !important;[\s\S]*?grid-template-columns: none !important/);
  assert.match(discoveryCss, /\.ldd-home-discovery-card > \.ldd-home-discovery-open,[\s\S]*?width: 100% !important/);
});

test('Landscape discovery game cards cannot reserve the arrow as an inner grid column', () => {
  assert.match(today, /card\.style\.setProperty\('grid-template-columns', 'none', 'important'\)/);
  assert.match(today, /open\.style\.setProperty\('display', 'flex', 'important'\)/);
  assert.match(discoveryCss, /\.ldd-home-discovery-card\.is-landscape > \.ldd-home-discovery-open[\s\S]*?display: flex !important/);
});

test('Landscape discovery content uses flex column so no phantom grid track remains', () => {
  assert.match(today, /open\.style\.setProperty\('display', 'flex', 'important'\)/);
  assert.match(today, /open\.style\.setProperty\('flex-direction', 'column', 'important'\)/);
  assert.match(discoveryCss, /\.ldd-home-discovery-card\.is-landscape > \.ldd-home-discovery-open[\s\S]*?display: flex !important/);
});

test('Landscape discovery image reaches the card frame while text keeps its own inset', () => {
  assert.match(discoveryCss, /\.ldd-home-discovery-card\.is-landscape,[\s\S]*?padding: 0 !important/);
  assert.match(discoveryCss, /\.ldd-home-discovery-card\.is-landscape \.ldd-home-discovery-thumb > img[\s\S]*?object-fit: cover !important/);
  assert.match(discoveryCss, /\.ldd-home-discovery-card\.is-landscape \.ldd-home-discovery-copy[\s\S]*?padding: 0 9px 9px !important/);
});

test('Landscape discovery image clears all inner insets and the arrow stays still on hover', () => {
  assert.match(today, /card\.style\.setProperty\('padding', '0', 'important'\)/);
  assert.match(today, /open\.style\.setProperty\('padding', '0', 'important'\)/);
  assert.match(today, /thumb\.style\.setProperty\('padding', '0', 'important'\)/);
  assert.match(discoveryCss, /ldd-home-discovery-slide > \.ldd-home-discovery-arrow:hover[\s\S]*?transform: none !important/);
});

test('Home discovery keeps a fixed frame and crops every image to fill its viewport', () => {
  assert.match(today, /alignLandscapeCopy\(image\.naturalWidth, image\.naturalHeight\)/);
  assert.match(today, /landscapeImage\.style\.setProperty\('height', '100%', 'important'\)/);
  assert.match(today, /landscapeImage\.style\.setProperty\('object-fit', 'cover', 'important'\)/);
  assert.doesNotMatch(today, /thumb\.style\.setProperty\('aspect-ratio', naturalWidth > 0/);
  assert.doesNotMatch(today, /card\.style\.setProperty\('height', 'auto', 'important'\)/);
  assert.doesNotMatch(today, /landscapeImage\.style\.setProperty\('height', 'auto', 'important'\)/);
  const fixedFrameCss = discoveryCss.slice(discoveryCss.lastIndexOf('/* Fixed discovery frame:'));
  assert.match(fixedFrameCss, /\.ldd-home-discovery-card,[\s\S]*?height: 218px !important;[\s\S]*?max-height: 218px !important/);
  assert.match(fixedFrameCss, /@media \(max-width: 1023px\)[\s\S]*?height: 184px !important;[\s\S]*?max-height: 184px !important/);
  assert.match(fixedFrameCss, /object-fit: cover !important/);
});

test('Shop admin can delete previously owned/purchased items without refunding spent points', () => {
  assert.match(shop, /state\.owned\.delete\(itemId\)/);
  assert.match(shop, /state\.equipped\[item\.slot_key\]/);
  assert.doesNotMatch(shop, /ITEM_IN_USE/);
  assert.match(shopDeleteMigration, /drop constraint if exists student_shop_transactions_item_id_fkey/i);
  assert.match(shopDeleteMigration, /delete from public\.student_shop_inventory/i);
  assert.match(shopDeleteMigration, /purchase_records_preserved/i);
  assert.match(shopDeleteMigration, /points_refunded', false/i);
  assert.doesNotMatch(shopDeleteMigration, /delete from public\.student_shop_transactions/i);
});

test('Admin shop edit buttons have no hover lift, transition or brightness effect', () => {
  const adminButtonRules = shopCss.slice(shopCss.indexOf('/* Admin shop buttons stay static'));
  assert.ok(adminButtonRules.length > 0);
  assert.match(adminButtonRules, /transition:none!important/);
  assert.match(adminButtonRules, /:hover:not\(:disabled\)[\s\S]*?transform:none!important/);
  assert.match(adminButtonRules, /:active[\s\S]*?filter:none!important/);
});

test('Shop avatar demo and equipped avatar use the exact same image style helper', () => {
  assert.match(shop, /function imageAdjustmentStyle\(value\)/);
  assert.match(shop, /image\.setAttribute\('style', imageAdjustmentStyle\(value\)\)/);
  assert.match(shop, /style="' \+ escapeHtml\(imageAdjustmentStyle\(item\)\) \+ '"/);
  assert.match(shop, /applyImageAdjustments\(overlay, item\)/);
  assert.match(shop, /applyImageAdjustments\(overlay, look\.avatar\)/);
  assert.match(shop, /object-fit:' \+ a\.fit \+ '!important/);
  assert.ok(upgradeLoader.includes('ldd-shop.css?v=20261221-live-sky-background-guard1&header-tabs=solid1&nameplate-transparent4'));
  assert.ok(upgradeLoader.includes('ldd-shop.js?v=20261220-effects-equipment-toggle3'));
});

test('Saving avatar adjustments reapplies equipped avatars and refreshes both leaderboard views', () => {
  const saveStart = shop.indexOf('async function saveImageAdjustments(itemId, button)');
  const saveEnd = shop.indexOf('async function saveAvatarAssetUrl(itemId, button)', saveStart);
  const save = shop.slice(saveStart, saveEnd);
  assert.ok(saveStart >= 0 && saveEnd > saveStart);
  assert.match(save, /leaderboardLooksCache = \{ key: '', fetchedAt: 0, promise: null \}/);
  assert.match(save, /applyEquipped\(\)/);
  assert.match(save, /ldd:shop-cosmetics-changed/);
  assert.match(profile, /document\.addEventListener\('ldd:shop-cosmetics-changed'/);
  assert.match(profile, /void renderDiligenceLeaderboard\(boardEl\)/);
  assert.ok(upgradeLoader.includes('ldd-shop.js?v=20261220-effects-equipment-toggle3'));
  assert.ok(html.includes('scriptphonetics.js?v='));
});



test('Account, profile and leaderboard avatars use the same centered square fit as the reward-shop demo', () => {
  assert.match(shopCss, /\.ldd-shop-avatar-art img\s*\{[\s\S]*?object-fit:contain!important/);
  assert.match(styleCss, /\.account-avatar img\s*\{[^}]*object-fit:\s*contain/);
  assert.match(styleCss, /\.profile-avatar-preview img\s*\{[^}]*object-fit:\s*contain/);
  assert.match(styleCss, /\.leaderboard-avatar-img\s*\{[^}]*object-fit:\s*contain/);
  assert.match(timersCss, /\.ldd-home-rank-avatar img\s*\{[^}]*object-fit:\s*contain/);
  assert.match(timersCss, /\.ldd-home-rank-avatar \.ldd-shop-board-avatar-overlay\s*\{[\s\S]*?object-fit:\s*contain/);
  assert.match(timersCss, /#profile-modal \.leaderboard-avatar \.ldd-shop-board-avatar-overlay\s*\{[\s\S]*?object-fit:\s*contain/);
  assert.match(shop, /applyImageAdjustments\(overlay, item\);[\s\S]*?overlay\.src/);
  assert.doesNotMatch(shop, /host\.matches\('#profile-modal \.profile-avatar-preview'\)/);
  assert.match(shopCss, /\.ldd-shop-avatar-overlay\s*\{[\s\S]*?object-fit:contain!important;[\s\S]*?object-position:center center!important;/);
  assert.doesNotMatch(shopCss, /#profile-modal \.profile-avatar-preview > \.ldd-shop-avatar-overlay/);
  assert.ok(upgradeLoader.includes('ldd-shop.css?v=20261221-live-sky-background-guard1&header-tabs=solid1&nameplate-transparent4'));
  assert.ok(html.includes('ldd-ui-upgrade.js?v='));
});


test('Shop avatar sample, editor preview and equipped avatars share one centered square image viewport', () => {
  assert.match(shop, /class="ldd-shop-avatar-image"[^>]*style="' \+ escapeHtml\(imageAdjustmentStyle\(item\)\)/);
  assert.match(shop, /className = 'ldd-shop-avatar-overlay ldd-shop-avatar-image'/);
  assert.match(shop, /className = 'ldd-shop-board-avatar-overlay ldd-shop-avatar-image'/);
  assert.match(shopCss, /\.ldd-shop-avatar-image\s*\{[\s\S]*?position:absolute!important;[\s\S]*?inset:0!important;[\s\S]*?width:100%!important;[\s\S]*?height:100%!important;[\s\S]*?object-position:center center!important;/);
  assert.match(shopCss, /#tab-cua-hang \.ldd-shop-avatar-art\s*\{[\s\S]*?position:relative/);
  assert.match(shopCss, /#tab-cua-hang \.ldd-shop-image-editor-preview\s*\{[\s\S]*?position:relative/);
  assert.ok(upgradeLoader.includes('ldd-shop.css?v=20261221-live-sky-background-guard1&header-tabs=solid1&nameplate-transparent4'));
  assert.ok(upgradeLoader.includes('ldd-shop.js?v=20261220-effects-equipment-toggle3'));
});


test('Today shell stays full-width and vertically stacked from tablet through mobile', () => {
  assert.match(homeUiCss, /@media \(max-width:760px\)[\s\S]*?\.ldd-home-side:not\(\.ldd-today-shell\)\s*\{\s*display:grid;[\s\S]*?grid-template-columns:\s*repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(homeUiCss, /@media \(max-width:440px\)[\s\S]*?\.ldd-home-side:not\(\.ldd-today-shell\)\s*\{\s*grid-template-columns:\s*1fr;/);
  assert.match(todayCss, /#tab-trang-chu \.ldd-home-side\.ldd-today-shell,\s*body\.ldd-blue-app-theme-active #tab-trang-chu \.ldd-home-side\.ldd-today-shell\s*\{[\s\S]*?display:\s*flex\s*!important;[\s\S]*?flex-direction:\s*column\s*!important;[\s\S]*?grid-template-columns:\s*none\s*!important;/);
  assert.match(homeLoader, /ldd-ui-today\.css\?v=20261220-study-week-restore1/);
  assert.match(upgradeLoader, /ldd-ui-home-phonetics\.css\?v=20261215-today-shell-responsive1/);
  assert.match(upgradeLoader, /ldd-ui-home-phonetics\.js\?v=[^'"&]+[^'"\s]*&ldd-h=[a-f0-9]{10}/);
  assert.match(html, /ldd-ui-upgrade\.js\?v=/);
});

test('Home catalog cache is token scoped, bounded and never caches failed reads', async () => {
  const vm = require('node:vm');
  let token = 'a', now = 0, calls = 0, fail = false;
  const ctx = { Date: { now: () => now }, Map, JSON, getToken: () => token,
    query: async () => { calls++; return fail ? Object.assign([], {lddFailed:true}) : [token]; },
    catalogCache: new Map(), catalogOwner: null, CATALOG_TTL_MS: 300000 };
  const start = today.indexOf('    async function catalogQuery(');
  const end = today.indexOf('    async function upsertIpaCompletion(', start);
  assert.ok(start >= 0 && end > start);
  vm.createContext(ctx);
  vm.runInContext(today.slice(start,end),ctx);
  const read = () => ctx.catalogQuery('news_articles','id',{});
  assert.deepEqual(await read(), ['a']);
  await read(); assert.equal(calls,1);
  now = 300001; await read(); assert.equal(calls,2);
  token = 'b'; assert.deepEqual(await read(), ['b']); assert.equal(calls,3);
  token = 'c'; fail = true; await read(); await read(); assert.equal(calls,5);
  token = null; assert.equal((await read()).length,0); assert.equal(calls,5);
});

test('Home reconciliation does not write after failed reads or session changes', () => {
  assert.match(today, /!state\.comments\.lddFailed && !state\.completions\.lddFailed && getToken\(\) === requestToken/);
  assert.match(today, /token !== expectedToken/);
  assert.match(today, /homeActive && !homeWasActive && token && !document\.hidden/);
});
