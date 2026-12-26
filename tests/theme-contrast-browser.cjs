/* Offline real CSS cascade audit: representative production selectors and markup,
 * never loads the authenticated app or any remote API. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const { defaults, keyFor } = require('../ldd-theme-custom.js');
const root = path.join(__dirname, '..');
const origin = 'http://contrast.test';
const styles = ['stylephonetics.css','ldd-web-skins.css','ldd-shop.css','ldd-home-blue-preview.css',
    'ldd-ui-today.css','ldd-skin-universal.css','ldd-theme-custom.css','ldd-lucian-ui-pilot.css',
    'ldd-lucian-ui-system.css','ldd-lucian-home.css','ldd-lucian-menu.css','ldd-effects-control.css',
    'ldd-live-sky.css','ldd-ui-vocab-grammar.css','ldd-ui-roadmap-news.css','ldd-skill-roadmap.css'];
const html = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    styles.map(f=>'<link rel="stylesheet" href="/'+f+'">').join('') +
    '<body class="ldd-authenticated" data-ldd-web-skin="cyber-night">' +
    '<header id="site-header"><div id="account-area" style="display:flex"><button id="account-trigger">Account</button></div>' +
    '<button class="header-tab-btn active">Đang học</button></header>' +
    '<div id="account-menu" class="account-menu open"><button class="account-menu-item" id="logout-btn">Đăng xuất</button></div>' +
    '<main id="inside" style="display:block"><div id="tab-trang-chu" class="main-tab-content active">' +
    '<div class="ldd-home-dashboard"><div class="ldd-home-actions"><div class="ldd-home-action"><span class="ldd-home-action-title">Ngữ pháp</span><span class="ldd-home-action-sub">Tiếp tục học</span></div></div>' +
    '<section class="ldd-study-next ldd-study-next-with-companion"><div class="ldd-study-next-copy"><small>Việc hôm nay</small><h3>Từ vựng</h3><p>Hoàn thành bài tập</p><button data-ldd-control="primary">Bắt đầu luyện</button></div></section></div>' +
    '<div class="folder-card"><strong>Bài 1</strong><span class="folder-card-subtitle">Hướng dẫn</span></div>' +
    '<div class="ldd-skill-roadmap"><ul class="ldd-stage-list"><li class="ldd-stage-card is-current"><span class="ldd-stage-number">1</span><div class="ldd-stage-copy"><div class="ldd-stage-topline"><span class="ldd-stage-kicker">Giai đoạn 1</span><span class="ldd-stage-badge">Đang học</span></div><h3>Luyện nghe</h3><p>Nghe và chọn đáp án</p><div class="ldd-stage-audiences"><span>THCS</span></div></div><button class="ldd-stage-open">Tiếp tục →</button></li></ul>' +
    '<button class="ldd-listening-track-option is-active"><strong>Đã chọn</strong><small>Cơ bản</small></button>' +
    '<div data-ldd-surface="card"><label for="answer">Đáp án</label><input id="answer" placeholder="Viết ở đây"><button data-ldd-control="quiet">Kiểm tra</button><p data-ldd-status="danger">Sai — thử lại</p><p data-ldd-status="success">Đúng</p><p data-ldd-status="warning">Cảnh báo</p></div>' +
    '<video id="film" controls></video></div></div></main><script src="/ldd-theme-custom.js"></script>';
const selectors = ['.ldd-home-action-title','.ldd-home-action-sub','.folder-card-subtitle',
    '.ldd-stage-copy h3','.ldd-stage-copy p','.ldd-stage-kicker','.ldd-stage-badge','.ldd-stage-audiences span',
    '.ldd-stage-open','.ldd-listening-track-option.is-active strong','.ldd-listening-track-option.is-active small',
    '#answer','#answer::placeholder','label[for="answer"]','[data-ldd-control="quiet"]','[data-ldd-status="danger"]',
    '[data-ldd-status="success"]','[data-ldd-status="warning"]','#logout-btn','#site-header .header-tab-btn.active',
    '.ldd-theme-custom-card small','.ldd-theme-custom-signature small','.ldd-theme-custom-cta'];
async function measure(page, selectors) {
    return page.evaluate(selectors=>{
        const canvas=document.createElement('canvas'); canvas.width=canvas.height=1;
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        function rgb(str) { ctx.clearRect(0,0,1,1);ctx.fillStyle='#000';ctx.fillStyle=str;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data]; }
        function over(a,b){const t=a[3]/255;return a.slice(0,3).map((n,i)=>n*t+b[i]*(1-t)).concat(255);}
        function lum(c){return c.slice(0,3).reduce((v,n,i)=>{n/=255;return v+[.2126,.7152,.0722][i]*(n<=.04045?n/12.92:((n+.055)/1.055)**2.4);},0);}
        function ratio(a,b){const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
        return selectors.map(selector=>{
            const [base,pseudo]=selector.split('::');
            const el=document.querySelector(base);
            if(!el)throw Error('Missing '+selector);
            const style=getComputedStyle(el,pseudo?'::'+pseudo:null);
            let layers=[];
            for(let p=el;p;p=p.parentElement){
                const cs=getComputedStyle(p);
                const color=rgb(cs.backgroundColor);
                // For the tested opaque linear gradients, check both rendered
                // endpoints. Retain transparency for the intervening layers.
                const stops=[...cs.backgroundImage.matchAll(/(?:rgba?|hsla?|color)\([^()]+\)/g)].map(m=>rgb(m[0]));
                layers.push({color,stops});
                if(color[3]===255 || (stops.length && stops.every(s=>s[3]===255))) break;
            }
            let backgrounds=[[255,255,255,255]];
            for(const {color,stops} of layers.reverse()){
                backgrounds=backgrounds.map(bg=>over(color,bg));
                if(stops.length)backgrounds=backgrounds.flatMap(bg=>stops.map(stop=>over(stop,bg)));
            }
            const ink=rgb(style.color);
            const min=Math.min(...backgrounds.map(bg=>ratio(over(ink,bg),bg)));
            const border=rgb(style.borderTopColor);
            const borderMin=Math.min(...backgrounds.map(bg=>ratio(over(border,bg),bg)));
            return {selector, size:style.fontSize, weight:style.fontWeight, ink:style.color, background:backgrounds.map(c=>c.slice(0,3).map(Math.round)), ratio:min, border:borderMin, borderColor:style.borderTopColor, filter:style.filter};
        });
    },selectors);
}
async function configure(page,theme,values){
    await page.evaluate(({theme,values,key})=>{
        document.body.dataset.lddWebSkin=theme;
        localStorage.setItem(key,JSON.stringify({version:2,...values}));
        document.dispatchEvent(new CustomEvent('ldd:auth-boot-complete',{detail:{userId:'fixture'}}));
    },{theme,values,key:keyFor('fixture',theme)});
}
(async()=>{
    const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
    try{
        const context=await browser.newContext({viewport:{width:1200,height:900},reducedMotion:'reduce'});
        await context.route('**/*',route=>{
            const url=new URL(route.request().url());
            if(url.origin!==origin)return route.abort();
            if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:html});
            const file=url.pathname.slice(1);
            if(!styles.includes(file)&&file!=='ldd-theme-custom.js')return route.abort();
            return route.fulfill({path:path.join(root,file),contentType:file.endsWith('.css')?'text/css':'application/javascript'});
        });
        const page=await context.newPage(); await page.goto(origin);
        await page.evaluate(()=>localStorage.setItem('sb-ywqbaksmmtvwbojcgsdd-auth-token',JSON.stringify({access_token:'fixture',user:{id:'fixture'}})));
        const minima=new Map(),failures=new Map();
        async function audit(theme,values,targets=selectors){
            for(const row of await measure(page,targets)){
                const key=theme+' '+row.selector;
                const old=minima.get(key);
                if(!old||row.ratio<old.ratio)minima.set(key,{...row,values});
                if(row.ratio<4.5&&!failures.has(key))failures.set(key,{...row,values});
                if(['#answer','[data-ldd-control="quiet"]','.ldd-stage-open'].includes(row.selector)
                    &&row.border<3)failures.set(key+' border',{...row,values});
            }
        }
        for(const theme of ['cyber-night','galaxy-explorer']){
            for(const separation of [0,25,50,75,100])
            for(const brightness of [0,25,50,75,100])
            for(const saturation of [0,25,50,75,100]){
                const values={...defaults,separation,brightness,saturation};
                await configure(page,theme,values);
                await audit(theme,values);
            }
            // Exercise the readable-text slider at the requested boundary
            // values. Verify actual sample foregrounds follow the cards.
            for(const saturation of [0,100]){
                const values={...defaults,text:100,separation:100,brightness:100,saturation};
                await configure(page,theme,values);
                await audit(theme,values);
                const pair=await page.evaluate(()=>{
                    const color=s=>getComputedStyle(document.querySelector(s)).color;
                    return [color('.ldd-home-action-sub'),color('.ldd-theme-custom-signature small')];
                });
                assert.equal(pair[0],pair[1],theme+' preview text matches actual card');
            }
            // Real image layers (uniform black/white SVG test pixels) and
            // the actual task card markup, not a manufactured palette swatch.
            for(const width of [1200,390]){
                await page.setViewportSize({width,height:900});
                for(const fill of ['black','white']){
                    const values={...defaults,text:0,separation:100,brightness:100,saturation:100};
                    await configure(page,theme,values);
                    await page.evaluate(fill=>{
                        document.body.classList.add('ldd-background-skin-host');
                        let layer=document.getElementById('ldd-site-background-skin-layer');
                        if(!layer){
                            layer=document.createElement('div');layer.id='ldd-site-background-skin-layer';
                            layer.append(document.createElement('img'));document.body.prepend(layer);
                        }
                        layer.firstElementChild.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"><rect width="2" height="2" fill="'+fill+'"/></svg>');
                    },fill);
                    const row=(await measure(page,['.ldd-study-next-copy p']))[0];
                    // Worst possible image pixel is white. The scrim must
                    // protect text independently of the image content.
                    const scrim=await page.locator('.ldd-study-next-copy').evaluate(el=>getComputedStyle(el).backgroundColor);
                    assert.match(scrim,/rgba\(8,\s*18,\s*33,\s*0\.86\)/,theme+' image-safe scrim');
                    assert.ok(row.ratio>=4.5,JSON.stringify(row));
                    assert.equal(await page.locator('#film').evaluate(el=>getComputedStyle(el).filter),'none');
                    assert.equal(await page.locator('#ldd-site-background-skin-layer img').evaluate(el=>getComputedStyle(el).filter),'none');
                    // Actual browser focus indicator and current-state text.
                    await page.locator('#answer').focus();
                    const focus=await page.locator('#answer').evaluate(el=>getComputedStyle(el).outlineStyle);
                    assert.notEqual(focus,'none');
                    await page.locator('#answer').blur();
                }
            }
            await page.evaluate(()=>{document.body.classList.remove('ldd-background-skin-host');document.getElementById('ldd-site-background-skin-layer')?.remove();});
            await page.setViewportSize({width:1200,height:900});
            await configure(page,theme,{...defaults});
            await audit(theme,defaults);
        }
        // Concise selector-level record, with full failing pairs for diagnosis.
        for(const [selector,row] of minima)console.log(selector,row.ratio.toFixed(2)+':1',row.ink,JSON.stringify(row.background),row.size,row.weight,'min at',JSON.stringify(row.values));
        for(const [selector,row] of failures)console.error('FAIL',selector,JSON.stringify(row));
        assert.equal(failures.size,0,'Text contrast below 4.5:1');
    }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
